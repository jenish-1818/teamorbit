/**
 * Two-level permission engine.
 * Level 1: Workspace Role (Owner | Admin | Member | Guest)
 * Level 2: Space Permission (Full Access | Edit | View)
 *
 * Rules (per SYSTEM_WORKFLOWS_AND_MONGODB_SPEC.md §3):
 *  1. Owner/Admin → implicit Full Access everywhere
 *  2. Private space + no SpaceMember record → 404 Not Found (security by obscurity)
 *  3. Public space + Member role → default View access
 *  4. Otherwise, evaluate SpaceMember.permission against requiredLevel hierarchy
 */

import { workspacesCol, spacesCol } from "./db/collections";
import { NextResponse } from "next/server";

export type SpacePermissionLevel = "full_access" | "edit" | "view";
export type WorkspaceRole = "owner" | "admin" | "member" | "guest";

/** Permission hierarchy — higher index = more permissive */
const PERMISSION_HIERARCHY: SpacePermissionLevel[] = [
  "view",
  "edit",
  "full_access",
];

function hasPermission(
  userLevel: SpacePermissionLevel,
  requiredLevel: SpacePermissionLevel
): boolean {
  return (
    PERMISSION_HIERARCHY.indexOf(userLevel) >=
    PERMISSION_HIERARCHY.indexOf(requiredLevel)
  );
}

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface PermissionResult {
  allowed: boolean;
  workspaceRole: WorkspaceRole;
  spacePermission?: SpacePermissionLevel;
  /** If defined, return this response immediately. */
  errorResponse?: NextResponse;
}

// ─── Core Permission Resolver ─────────────────────────────────────────────────

/**
 * Verify that `userId` has at least `requiredLevel` on the given space.
 * Returns a structured result so callers can also read the role.
 */
export async function requireSpaceMembershipAndPermission(
  userId: string,
  workspaceId: string,
  spaceId: string,
  requiredLevel: SpacePermissionLevel
): Promise<PermissionResult> {
  const workspaces = await workspacesCol();

  // 1. Verify workspace membership
  const workspace = await workspaces.findOne(
    { _id: workspaceId, "members.userId": userId },
    { projection: { "members.$": 1 } }
  );

  if (!workspace || !workspace.members?.[0]) {
    return {
      allowed: false,
      workspaceRole: "guest",
      errorResponse: NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 }
      ),
    };
  }

  const member = workspace.members[0];
  const workspaceRole = member.role as WorkspaceRole;

  // 2. Owner/Admin → implicit Full Access everywhere
  if (workspaceRole === "owner" || workspaceRole === "admin") {
    return { allowed: true, workspaceRole, spacePermission: "full_access" };
  }

  // 3. Fetch space
  const spaces = await spacesCol();
  const space = await spaces.findOne({ _id: spaceId, workspaceId });

  if (!space) {
    return {
      allowed: false,
      workspaceRole,
      errorResponse: NextResponse.json(
        { error: "Space not found" },
        { status: 404 }
      ),
    };
  }

  // 4. Find SpaceMember record
  const spaceMember = space.members.find((m) => m.userId === userId);

  if (!spaceMember) {
    if (space.isPrivate) {
      // Private space + not a member → 404 to not reveal existence
      return {
        allowed: false,
        workspaceRole,
        errorResponse: NextResponse.json(
          { error: "Space not found" },
          { status: 404 }
        ),
      };
    }

    // Public space → default Edit access for Members
    if (workspaceRole === "member") {
      const allowed = hasPermission("edit", requiredLevel);
      return {
        allowed,
        workspaceRole,
        spacePermission: "edit",
        ...(!allowed && {
          errorResponse: NextResponse.json(
            { error: "Insufficient permissions" },
            { status: 403 }
          ),
        }),
      };
    }

    // Guests must be explicitly invited
    return {
      allowed: false,
      workspaceRole,
      errorResponse: NextResponse.json(
        { error: "Space not found" },
        { status: 404 }
      ),
    };
  }

  // 5. Evaluate space permission
  const spacePermission = spaceMember.permission;

  // Guest escalation prevention
  if (workspaceRole === "guest" && spacePermission === "full_access") {
    return {
      allowed: false,
      workspaceRole,
      spacePermission,
      errorResponse: NextResponse.json(
        { error: "Guests cannot have Full Access" },
        { status: 403 }
      ),
    };
  }

  const allowed = hasPermission(spacePermission, requiredLevel);
  return {
    allowed,
    workspaceRole,
    spacePermission,
    ...(!allowed && {
      errorResponse: NextResponse.json(
        { error: "Insufficient permissions" },
        { status: 403 }
      ),
    }),
  };
}

// ─── Workspace-level permission helpers ───────────────────────────────────────

/** Returns the user's workspace role, or null if not a member. */
export async function getWorkspaceRole(
  userId: string,
  workspaceId: string
): Promise<WorkspaceRole | null> {
  const workspaces = await workspacesCol();
  const workspace = await workspaces.findOne(
    { _id: workspaceId, "members.userId": userId },
    { projection: { "members.$": 1 } }
  );
  if (!workspace?.members?.[0]) return null;
  return workspace.members[0].role as WorkspaceRole;
}

/** Require Owner or Admin workspace role. */
export async function requireOwnerOrAdmin(
  userId: string,
  workspaceId: string
): Promise<NextResponse | null> {
  const role = await getWorkspaceRole(userId, workspaceId);
  if (!role)
    return NextResponse.json({ error: "Not a workspace member" }, { status: 403 });
  if (role !== "owner" && role !== "admin")
    return NextResponse.json({ error: "Owner or Admin required" }, { status: 403 });
  return null;
}

/** Require Owner workspace role only. */
export async function requireOwner(
  userId: string,
  workspaceId: string
): Promise<NextResponse | null> {
  const role = await getWorkspaceRole(userId, workspaceId);
  if (!role)
    return NextResponse.json({ error: "Not a workspace member" }, { status: 403 });
  if (role !== "owner")
    return NextResponse.json({ error: "Workspace Owner required" }, { status: 403 });
  return null;
}
