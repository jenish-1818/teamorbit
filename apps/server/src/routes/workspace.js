import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import Invitation from "../models/Invitation.js";
import MemberRequest from "../models/MemberRequest.js";
import Notification from "../models/Notification.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";

const router = Router();
const validId = (id) => mongoose.Types.ObjectId.isValid(id);
const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export function requireAuth(req, res, next) {
  if (!req.isAuthenticated()) return res.status(401).json({ error: "Sign in to continue." });
  next();
}

const invitationHash = (token) => createHash("sha256").update(token).digest("hex");
const notificationMessage = (message) => message.slice(0, 300);
const roles = ["admin", "member", "viewer"];
const taskImageMimeTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const maxTaskImageBytes = 3 * 1024 * 1024;
const maxTaskImageTotalBytes = 6 * 1024 * 1024;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const memberRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

function matchesImageSignature(mimeType, data) {
  if (mimeType === "image/png") return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === "image/jpeg") return data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
  if (mimeType === "image/gif") return ["GIF87a", "GIF89a"].includes(data.toString("ascii", 0, 6));
  if (mimeType === "image/webp") return data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  return false;
}

function parseTaskAttachments(value) {
  if (value === undefined) return { attachments: [], error: null };
  if (!Array.isArray(value) || value.length > 5) {
    return { attachments: [], error: "Add no more than 5 images to a task." };
  }

  let totalBytes = 0;
  const attachments = [];
  for (const item of value) {
    if (!item || typeof item.name !== "string" || typeof item.dataUrl !== "string") {
      return { attachments: [], error: "Each attachment must be a named image." };
    }
    const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(item.dataUrl);
    if (!match || !taskImageMimeTypes.includes(match[1])) {
      return { attachments: [], error: "Attachments must be PNG, JPEG, WebP, or GIF images." };
    }
    const data = Buffer.from(match[2], "base64");
    if (!data.length || data.length > maxTaskImageBytes || data.toString("base64") !== match[2]) {
      return { attachments: [], error: "Each image must be smaller than 3 MB." };
    }
    totalBytes += data.length;
    if (totalBytes > maxTaskImageTotalBytes) {
      return { attachments: [], error: "Task images must total no more than 6 MB." };
    }
    if (!matchesImageSignature(match[1], data)) {
      return { attachments: [], error: "An attachment's contents do not match its image type." };
    }
    const name = item.name.replace(/[\u0000-\u001f\u007f]/g, "").split(/[\\/]/).pop().trim().slice(0, 120) || "task-image";
    attachments.push({ name, mimeType: match[1], size: data.length, data });
  }
  return { attachments, error: null };
}

async function findAccessibleWorkspace(workspaceId, userId) {
  if (!validId(workspaceId)) return null;
  return Workspace.findOne({
    _id: workspaceId,
    $or: [{ owner: userId }, { members: userId }],
  });
}

async function workspaceRole(workspace, userId) {
  if (String(workspace.owner) === String(userId)) return "admin";
  if (!workspace.members.some((memberId) => String(memberId) === String(userId))) return null;
  const membership = await WorkspaceMember.findOneAndUpdate(
    { workspace: workspace.id, user: userId },
    { $setOnInsert: { role: "member" } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  return membership.role;
}

async function ensureWorkspaceRoles(workspace) {
  const members = [...new Set([String(workspace.owner), ...workspace.members.map(String)])];
  await WorkspaceMember.bulkWrite(members.map((userId) => ({
    updateOne: {
      filter: { workspace: workspace.id, user: userId },
      update: { $setOnInsert: { role: String(workspace.owner) === userId ? "admin" : "member" } },
      upsert: true,
    },
  })));
  await WorkspaceMember.updateOne(
    { workspace: workspace.id, user: workspace.owner },
    { $set: { role: "admin" } },
    { upsert: true },
  );
}

async function createInviteUrl(req, workspace, { email = null, role = "member", createdBy, memberRequest = null }) {
  if (memberRequest) await Invitation.deleteMany({ memberRequest, acceptedAt: null });
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await Invitation.create({
    tokenHash: invitationHash(token),
    workspace: workspace.id,
    createdBy,
    email,
    role,
    memberRequest,
    expiresAt,
  });
  const inviteUrl = new URL("/", req.app.locals.frontendUrl);
  inviteUrl.searchParams.set("invite", token);
  return { url: inviteUrl.toString(), expiresAt };
}

async function notifyWorkspaceAdmins(workspace, notification) {
  const admins = await WorkspaceMember.find({ workspace: workspace.id, role: "admin" }).select("user");
  const recipients = [...new Set([String(workspace.owner), ...admins.map((admin) => String(admin.user))])]
    .filter((recipient) => recipient !== String(notification.actor));
  if (!recipients.length) return;
  await Notification.insertMany(recipients.map((recipient) => ({ ...notification, recipient })));
}

async function findAccessibleProject(projectId, userId) {
  if (!validId(projectId)) return null;
  const project = await Project.findById(projectId);
  if (!project || !(await findAccessibleWorkspace(project.workspace, userId))) return null;
  return project;
}

async function findAccessibleTask(taskId, userId) {
  if (!validId(taskId)) return null;
  const task = await Task.findById(taskId);
  if (!task || !(await findAccessibleWorkspace(task.workspace, userId))) return null;
  return task;
}

function nextRecurrenceDate(value, recurrence) {
  if (!value) return null;
  const date = new Date(value);
  if (recurrence === "daily") date.setUTCDate(date.getUTCDate() + 1);
  if (recurrence === "weekly") date.setUTCDate(date.getUTCDate() + 7);
  if (recurrence === "monthly") {
    const originalDay = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(originalDay, lastDay));
  }
  return date;
}

async function createNextOccurrence(task) {
  if (await Task.exists({ recurrenceSource: task.id })) return;
  try {
    await Task.create({
      name: task.name,
      status: "todo",
      priority: task.priority,
      recurrence: task.recurrence,
      recurrenceSource: task.id,
      assignee: task.assignee,
      startDate: nextRecurrenceDate(task.startDate, task.recurrence),
      dueDate: nextRecurrenceDate(task.dueDate, task.recurrence),
      tags: task.tags,
      description: task.description,
      project: task.project,
      workspace: task.workspace,
      owner: task.owner,
      listName: task.listName,
      sprint: task.sprint,
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
}

router.use(requireAuth);

router.get(
  "/notifications",
  asyncRoute(async (req, res) => {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user.id })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate("actor", "name")
        .populate("task", "name project")
        .populate({
          path: "memberRequest",
          select: "email name reason status role requestedBy memberId inviteRequired",
          populate: { path: "requestedBy", select: "name" },
        })
        .lean(),
      Notification.countDocuments({ recipient: req.user.id, readAt: null }),
    ]);
    const workspaceIds = [...new Set(notifications.map((item) => String(item.workspace)))];
    const [workspaceOwners, adminMemberships] = await Promise.all([
      Workspace.find({ _id: { $in: workspaceIds } }).select("_id owner"),
      WorkspaceMember.find({ workspace: { $in: workspaceIds }, user: req.user.id, role: "admin" }).select("workspace"),
    ]);
    const manageableWorkspaces = new Set([
      ...workspaceOwners.filter((item) => String(item.owner) === req.user.id).map((item) => String(item.id)),
      ...adminMemberships.map((item) => String(item.workspace)),
    ]);
    res.json({
      notifications: notifications.map((item) => ({
        ...item,
        canReview: item.type === "member_request" && manageableWorkspaces.has(String(item.workspace)),
      })),
      unreadCount,
    });
  }),
);

router.patch(
  "/notifications/:notificationId/read",
  asyncRoute(async (req, res) => {
    if (!validId(req.params.notificationId)) return res.status(404).json({ error: "Notification not found." });
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, recipient: req.user.id },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!notification) return res.status(404).json({ error: "Notification not found." });
    res.json(notification);
  }),
);

router.post(
  "/notifications/read-all",
  asyncRoute(async (req, res) => {
    await Notification.updateMany(
      { recipient: req.user.id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.status(204).end();
  }),
);

router.get(
  "/workspaces/:workspaceId/members",
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    await ensureWorkspaceRoles(workspace);
    const ids = [...new Set([String(workspace.owner), ...workspace.members.map(String)])];
    const [users, memberships] = await Promise.all([
      User.find({ _id: { $in: ids } }).select("name email picture").sort({ name: 1 }),
      WorkspaceMember.find({ workspace: workspace.id, user: { $in: ids } }).select("user role"),
    ]);
    const roleByUser = new Map(memberships.map((membership) => [String(membership.user), membership.role]));
    res.json(users.map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
      picture: member.picture || "",
      role: roleByUser.get(member.id) || "member",
    })));
  }),
);

router.put(
  "/workspaces/:workspaceId/members/:memberId/role",
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    const actorRole = await workspaceRole(workspace, req.user.id);
    if (!["admin", "member"].includes(actorRole)) {
      return res.status(403).json({ error: "Only admins and members can assign roles." });
    }
    if (!validId(req.params.memberId)) return res.status(404).json({ error: "Workspace member not found." });
    if (String(req.params.memberId) === req.user.id) {
      return res.status(400).json({ error: "You can only assign roles to other users." });
    }
    if (String(req.params.memberId) === String(workspace.owner)) {
      return res.status(400).json({ error: "The workspace owner must remain an admin." });
    }
    if (!workspace.members.some((memberId) => String(memberId) === req.params.memberId)) {
      return res.status(404).json({ error: "Workspace member not found." });
    }
    const role = req.body?.role;
    if (!roles.includes(role)) return res.status(400).json({ error: "Choose Admin, Member, or Viewer." });
    const member = await WorkspaceMember.findOneAndUpdate(
      { workspace: workspace.id, user: req.params.memberId },
      { $set: { role } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).populate("user", "name");
    await Notification.create({
      recipient: req.params.memberId,
      workspace: workspace.id,
      actor: req.user.id,
      type: "role_updated",
      message: `Your workspace role was changed to ${role}.`,
    });
    res.json({
      id: member.user.id,
      name: member.user.name,
      role: member.role,
    });
  }),
);

router.delete(
  "/workspaces/:workspaceId/members/:memberId",
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can remove members." });
    }
    if (!validId(req.params.memberId) || String(req.params.memberId) === String(workspace.owner)) {
      return res.status(400).json({ error: "The workspace owner cannot be removed." });
    }
    if (!workspace.members.some((memberId) => String(memberId) === req.params.memberId)) {
      return res.status(404).json({ error: "Workspace member not found." });
    }
    await Promise.all([
      Workspace.updateOne({ _id: workspace.id }, { $pull: { members: req.params.memberId } }),
      WorkspaceMember.deleteOne({ workspace: workspace.id, user: req.params.memberId }),
      Task.updateMany({ workspace: workspace.id, assignee: req.params.memberId }, { $set: { assignee: null } }),
      Notification.deleteMany({ workspace: workspace.id, recipient: req.params.memberId }),
      MemberRequest.updateMany(
        { workspace: workspace.id, requestedBy: req.params.memberId, status: "pending" },
        { $set: { status: "rejected", reviewedBy: req.user.id, reviewedAt: new Date() } },
      ),
    ]);
    res.status(204).end();
  }),
);

router.post(
  "/workspaces/:workspaceId/invitations",
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can create invite links." });
    }
    const body = req.body || {};
    const role = body.role || "member";
    const email = typeof body.email === "string" && body.email.trim() ? body.email.trim().toLowerCase() : null;
    if (!roles.includes(role) || (email && (!emailPattern.test(email) || email.length > 254))) {
      return res.status(400).json({ error: "Choose a valid role and email address." });
    }
    if (email) {
      const existing = await User.findOne({ email }).select("_id");
      if (existing && [String(workspace.owner), ...workspace.members.map(String)].includes(String(existing.id))) {
        return res.status(409).json({ error: "That person is already a workspace member." });
      }
    }
    res.status(201).json(await createInviteUrl(req, workspace, { email, role, createdBy: req.user.id }));
  }),
);

router.post(
  "/invitations/accept",
  asyncRoute(async (req, res) => {
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    if (!/^[\w-]{43}$/.test(token)) return res.status(400).json({ error: "This invite link is invalid or expired." });
    const tokenHash = invitationHash(token);
    const invitation = await Invitation.findOne({ tokenHash, expiresAt: { $gt: new Date() } });
    if (!invitation) return res.status(400).json({ error: "This invite link is invalid or expired." });
    const workspace = await Workspace.findById(invitation.workspace);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    if (invitation.email && invitation.email !== req.user.email.toLowerCase()) {
      return res.status(403).json({ error: "This invite was issued to a different email address." });
    }

    if (invitation.acceptedAt) {
      if (String(invitation.acceptedBy) !== req.user.id) {
        return res.status(410).json({ error: "This invite link has already been used." });
      }
    } else {
      const accepted = await Invitation.findOneAndUpdate(
        { _id: invitation.id, acceptedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { acceptedAt: new Date(), acceptedBy: req.user.id } },
        { new: true },
      );
      if (!accepted && String(invitation.acceptedBy) !== req.user.id) {
        return res.status(410).json({ error: "This invite link has already been used." });
      }
      if (accepted) {
        const joinedWorkspace = await Workspace.findByIdAndUpdate(
          accepted.workspace,
          { $addToSet: { members: req.user.id } },
          { new: true },
        );
        if (!joinedWorkspace) return res.status(404).json({ error: "Workspace not found." });
        await WorkspaceMember.findOneAndUpdate(
          { workspace: joinedWorkspace.id, user: req.user.id },
          { $setOnInsert: { role: invitation.role } },
          { new: true, upsert: true, setDefaultsOnInsert: true },
        );
        if (accepted.memberRequest) {
          await MemberRequest.updateOne(
            { _id: accepted.memberRequest },
            { $set: { memberId: req.user.id, inviteRequired: false } },
          );
        }
        await Notification.create({
          recipient: req.user.id,
          workspace: joinedWorkspace.id,
          actor: accepted.createdBy,
          type: "joined",
          message: `You joined ${joinedWorkspace.name}.`,
        });
        if (String(joinedWorkspace.owner) !== req.user.id) {
          await notifyWorkspaceAdmins(joinedWorkspace, {
            workspace: joinedWorkspace.id,
            actor: req.user.id,
            type: "joined",
            message: notificationMessage(`${req.user.name} joined ${joinedWorkspace.name}.`),
          });
        }
        return res.json({ workspace: joinedWorkspace });
      }
    }

    res.json({ workspace });
  }),
);

router.post(
  "/workspaces/:workspaceId/member-requests",
  memberRequestLimiter,
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    const role = await workspaceRole(workspace, req.user.id);
    if (!["member", "viewer"].includes(role)) {
      return res.status(403).json({ error: "Only members and viewers can request an addition." });
    }
    const body = req.body || {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!emailPattern.test(email) || email.length > 254 || email === req.user.email.toLowerCase()) {
      return res.status(400).json({ error: "Enter a valid email address for someone else." });
    }
    if (name.length > 80 || reason.length > 300) {
      return res.status(400).json({ error: "Name must be at most 80 characters and the reason at most 300." });
    }
    const existing = await User.findOne({ email }).select("_id");
    if (existing && [String(workspace.owner), ...workspace.members.map(String)].includes(String(existing.id))) {
      return res.status(409).json({ error: "That person is already a workspace member." });
    }
    if (await MemberRequest.exists({ workspace: workspace.id, email, status: "pending" })) {
      return res.status(409).json({ error: "There is already a pending request for that email." });
    }

    const memberRequest = await MemberRequest.create({
      workspace: workspace.id,
      requestedBy: req.user.id,
      email,
      name,
      reason,
    });
    await notifyWorkspaceAdmins(workspace, {
      workspace: workspace.id,
      actor: req.user.id,
      memberRequest: memberRequest.id,
      type: "member_request",
      message: `${req.user.name} requested to add ${name || email}.`,
    });
    res.status(201).json({ request: memberRequest });
  }),
);

router.patch(
  "/member-requests/:requestId",
  asyncRoute(async (req, res) => {
    if (!validId(req.params.requestId)) return res.status(404).json({ error: "Member request not found." });
    const memberRequest = await MemberRequest.findById(req.params.requestId);
    if (!memberRequest) return res.status(404).json({ error: "Member request not found." });
    const workspace = await findAccessibleWorkspace(memberRequest.workspace, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Member request not found." });
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can review member requests." });
    }
    if (memberRequest.status !== "pending") {
      return res.status(409).json({ error: "This member request has already been reviewed." });
    }
    const body = req.body || {};
    if (body.action === "reject") {
      const rejected = await MemberRequest.findOneAndUpdate(
        { _id: memberRequest.id, status: "pending" },
        { $set: { status: "rejected", reviewedBy: req.user.id, reviewedAt: new Date() } },
        { new: true },
      );
      if (!rejected) return res.status(409).json({ error: "This member request has already been reviewed." });
      await Notification.updateMany({ memberRequest: rejected.id, type: "member_request" }, { $set: { readAt: new Date() } });
      await Notification.create({
        recipient: rejected.requestedBy,
        workspace: workspace.id,
        actor: req.user.id,
        memberRequest: rejected.id,
        type: "request_rejected",
        message: `Your request to add ${rejected.name || rejected.email} was declined.`,
      });
      return res.json({ request: rejected, memberAdded: false });
    }
    if (body.action !== "accept" || !roles.includes(body.role)) {
      return res.status(400).json({ error: "Choose Accept with a valid role, or Reject the request." });
    }

    const existingUser = await User.findOne({ email: memberRequest.email }).select("_id name");
    if (existingUser && [String(workspace.owner), ...workspace.members.map(String)].includes(String(existingUser.id))) {
      return res.status(409).json({ error: "That person is already a workspace member." });
    }
    const approved = await MemberRequest.findOneAndUpdate(
      { _id: memberRequest.id, status: "pending" },
      { $set: {
        status: "approved",
        role: body.role,
        memberId: existingUser?.id || null,
        inviteRequired: !existingUser,
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
      } },
      { new: true },
    );
    if (!approved) return res.status(409).json({ error: "This member request has already been reviewed." });
    const invite = existingUser
      ? null
      : await createInviteUrl(req, workspace, {
          email: memberRequest.email,
          role: body.role,
          createdBy: req.user.id,
          memberRequest: memberRequest.id,
        });
    await Notification.updateMany({ memberRequest: approved.id, type: "member_request" }, { $set: { readAt: new Date() } });

    if (existingUser) {
      await Workspace.updateOne({ _id: workspace.id }, { $addToSet: { members: existingUser.id } });
      await WorkspaceMember.findOneAndUpdate(
        { workspace: workspace.id, user: existingUser.id },
        { $set: { role: body.role } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      await Notification.create({
        recipient: existingUser.id,
        workspace: workspace.id,
        actor: req.user.id,
        memberRequest: approved.id,
        type: "joined",
        message: `You were added to ${workspace.name} as ${body.role}.`,
      });
    }
    await Notification.create({
      recipient: approved.requestedBy,
      workspace: workspace.id,
      actor: req.user.id,
      memberRequest: approved.id,
      type: "request_approved",
      message: existingUser
        ? `Your request was approved and ${memberRequest.email} joined as ${body.role}.`
        : `Your request was approved. An Admin has an invite link to share with ${memberRequest.email}.`,
    });
    return res.json({ request: approved, memberAdded: Boolean(existingUser), inviteUrl: invite?.url || null });
  }),
);

router.post(
  "/member-requests/:requestId/invitation",
  asyncRoute(async (req, res) => {
    if (!validId(req.params.requestId)) return res.status(404).json({ error: "Member request not found." });
    const memberRequest = await MemberRequest.findById(req.params.requestId);
    if (!memberRequest) return res.status(404).json({ error: "Member request not found." });
    const workspace = await findAccessibleWorkspace(memberRequest.workspace, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Member request not found." });
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can create invite links." });
    }
    if (memberRequest.status !== "approved") {
      return res.status(409).json({ error: "Approve this request before generating an invite link." });
    }
    const existingUser = await User.findOne({ email: memberRequest.email }).select("_id");
    if (existingUser && [String(workspace.owner), ...workspace.members.map(String)].includes(String(existingUser.id))) {
      return res.status(409).json({ error: "That person is already a workspace member." });
    }
    res.status(201).json(await createInviteUrl(req, workspace, {
      email: memberRequest.email,
      role: memberRequest.role,
      createdBy: req.user.id,
      memberRequest: memberRequest.id,
    }));
  }),
);

router.get(
  "/workspaces",
  asyncRoute(async (req, res) => {
    res.json(await Workspace.find({
      $or: [{ owner: req.user.id }, { members: req.user.id }],
    }).sort({ createdAt: 1 }));
  }),
);

router.post(
  "/workspaces",
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const logo = typeof body.logo === "string" ? body.logo : "🚀";
    if (!name || name.length > 80 || logo.length > 8) {
      return res.status(400).json({ error: "Enter a workspace name and choose a valid logo." });
    }
    const workspace = await Workspace.create({ name, logo, owner: req.user.id });
    res.status(201).json(workspace);
  }),
);

router.get(
  "/workspaces/:workspaceId/projects",
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    res.json(await Project.find({ workspace: workspace.id }).sort({ createdAt: 1 }));
  }),
);

router.post(
  "/workspaces/:workspaceId/projects",
  asyncRoute(async (req, res) => {
    const workspace = await findAccessibleWorkspace(req.params.workspaceId, req.user.id);
    if (!workspace) return res.status(404).json({ error: "Workspace not found." });
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can create projects." });
    }
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const color = typeof body.color === "string" ? body.color : "#6366f1";
    if (!name || name.length > 80 || !/^#[\da-fA-F]{6}$/.test(color)) {
      return res.status(400).json({ error: "Enter a project name and choose a valid color." });
    }
    const isFirstProject = !(await Project.exists({ workspace: workspace.id }));
    const project = await Project.create({
      name,
      color,
      workspace: workspace.id,
      owner: req.user.id,
    });
    if (isFirstProject) {
      await Task.create({
        name: "👋 Welcome to TeamOrbit — click to see how a task works",
        description: "Tasks keep your team’s work organized. Set a status, assign it, add dates and tags, break it into subtasks, and leave comments here.",
        tags: ["demo"],
        project: project.id,
        workspace: workspace.id,
        owner: req.user.id,
        assignee: req.user.id,
      });
    }
    res.status(201).json(project);
  }),
);

router.get(
  "/projects/:projectId/tasks",
  asyncRoute(async (req, res) => {
    const project = await findAccessibleProject(req.params.projectId, req.user.id);
    if (!project) return res.status(404).json({ error: "Project not found." });
    res.json(await Task.find({ project: project.id }).sort({ createdAt: 1 }));
  }),
);

router.post(
  "/projects/:projectId/tasks",
  asyncRoute(async (req, res) => {
    const project = await findAccessibleProject(req.params.projectId, req.user.id);
    if (!project) return res.status(404).json({ error: "Project not found." });
    const workspace = await findAccessibleWorkspace(project.workspace, req.user.id);
    if (!["admin", "member"].includes(await workspaceRole(workspace, req.user.id))) {
      return res.status(403).json({ error: "Your workspace role cannot create tasks." });
    }
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const listName = typeof body.listName === "string" ? body.listName : "List";
    const sprint = typeof body.sprint === "string" ? body.sprint.slice(0, 80) : "";
    const status = body.status ?? "todo";
    const priority = body.priority ?? "none";
    const assignee = body.assignee === undefined ? req.user.id : body.assignee;
    const validStatuses = ["todo", "in_progress", "review", "done"];
    const validPriorities = ["none", "low", "normal", "high", "urgent"];
    if (
      !name ||
      name.length > 200 ||
      !project.lists.includes(listName) ||
      (sprint && !project.sprints.includes(sprint)) ||
      !validStatuses.includes(status) ||
      !validPriorities.includes(priority)
    ) {
      return res.status(400).json({ error: "Enter a task name and choose a valid list." });
    }
    if (assignee !== null) {
      const memberIds = new Set([String(workspace.owner), ...workspace.members.map(String)]);
      if (!validId(assignee) || !memberIds.has(String(assignee))) {
        return res.status(400).json({ error: "Assign this task to a member of the workspace." });
      }
    }
    for (const field of ["startDate", "dueDate"]) {
      const value = body[field];
      if (value !== undefined && value !== null && (typeof value !== "string" || Number.isNaN(Date.parse(value)))) {
        return res.status(400).json({ error: "Enter a valid task date." });
      }
    }
    const tags = body.tags ?? [];
    if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string" || tag.trim().length > 40)) {
      return res.status(400).json({ error: "Tags must be text values up to 40 characters." });
    }
    const description = body.description ?? "";
    if (typeof description !== "string" || description.length > 10000) {
      return res.status(400).json({ error: "Description must be text up to 10,000 characters." });
    }
    const { attachments, error: attachmentError } = parseTaskAttachments(body.attachments);
    if (attachmentError) return res.status(400).json({ error: attachmentError });
    const task = await Task.create({
      name,
      status,
      priority,
      project: project.id,
      workspace: project.workspace,
      owner: req.user.id,
      assignee,
      listName,
      sprint,
      startDate: body.startDate || null,
      dueDate: body.dueDate || null,
      tags: tags.map((tag) => tag.trim()),
      description,
      attachments,
    });
    const recipients = [...new Set([String(workspace.owner), ...workspace.members.map(String)])]
      .filter((recipient) => recipient !== req.user.id);
    if (recipients.length) {
      await Notification.insertMany(recipients.map((recipient) => {
        const isAssignee = String(task.assignee || "") === recipient;
        return {
          recipient,
          workspace: task.workspace,
          actor: req.user.id,
          task: task.id,
          project: task.project,
          type: isAssignee ? "assigned" : "task_created",
          message: notificationMessage(isAssignee
            ? `${req.user.name} created "${task.name}" and handed it to you.`
            : `${req.user.name} created "${task.name}".`),
        };
      }));
    }
    res.status(201).json(task);
  }),
);

router.get(
  "/tasks/:taskId/attachments/:attachmentId",
  asyncRoute(async (req, res) => {
    if (!validId(req.params.attachmentId)) return res.status(404).json({ error: "Image not found." });
    const task = await findAccessibleTask(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: "Task not found." });
    const storedTask = await Task.findOne({
      _id: task.id,
      "attachments._id": req.params.attachmentId,
    }).select("+attachments.data");
    const attachment = storedTask?.attachments.id(req.params.attachmentId);
    if (!attachment) return res.status(404).json({ error: "Image not found." });
    const safeName = attachment.name.replace(/[^A-Za-z0-9._ -]/g, "_");
    res
      .set("Content-Type", attachment.mimeType)
      .set("Content-Length", String(attachment.size))
      .set("Content-Disposition", `inline; filename="${safeName}"`)
      .set("X-Content-Type-Options", "nosniff")
      .set("Cache-Control", "private, max-age=3600")
      .send(attachment.data);
  }),
);

router.patch(
  "/tasks/:taskId",
  asyncRoute(async (req, res) => {
    const task = await findAccessibleTask(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: "Task not found." });

    const body = req.body || {};
    const workspace = await findAccessibleWorkspace(task.workspace, req.user.id);
    const role = await workspaceRole(workspace, req.user.id);
    if (!["admin", "member"].includes(role)) {
      return res.status(403).json({ error: "Your workspace role cannot edit tasks." });
    }
    if (role === "member" && Object.keys(body).some((field) => !["status", "listName", "sprint"].includes(field))) {
      return res.status(403).json({ error: "Members can only move tasks between statuses, lists, and sprints." });
    }
    const validStatuses = ["todo", "in_progress", "review", "done"];
    const validPriorities = ["none", "low", "normal", "high", "urgent"];
    const validRecurrences = ["none", "daily", "weekly", "monthly"];
    if (body.name !== undefined && (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 200)) {
      return res.status(400).json({ error: "Task name must contain 1 to 200 characters." });
    }
    if (body.status !== undefined && !validStatuses.includes(body.status)) {
      return res.status(400).json({ error: "Choose a valid task status." });
    }
    if (body.priority !== undefined && !validPriorities.includes(body.priority)) {
      return res.status(400).json({ error: "Choose a valid task priority." });
    }
    if (body.recurrence !== undefined && !validRecurrences.includes(body.recurrence)) {
      return res.status(400).json({ error: "Choose a valid recurrence." });
    }
    if (body.assignee !== undefined && body.assignee !== null) {
      const workspace = await findAccessibleWorkspace(task.workspace, req.user.id);
      const memberIds = new Set([String(workspace.owner), ...workspace.members.map(String)]);
      if (!validId(body.assignee) || !memberIds.has(String(body.assignee))) {
        return res.status(400).json({ error: "Assign this task to a member of the workspace." });
      }
    }
    for (const field of ["startDate", "dueDate"]) {
      const value = body[field];
      if (value !== undefined && value !== null && (typeof value !== "string" || Number.isNaN(Date.parse(value)))) {
        return res.status(400).json({ error: "Enter a valid task date." });
      }
    }
    if (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.some((tag) => typeof tag !== "string" || tag.trim().length > 40))) {
      return res.status(400).json({ error: "Tags must be text values up to 40 characters." });
    }
    if (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 10000)) {
      return res.status(400).json({ error: "Description must be text up to 10,000 characters." });
    }
    if (body.archived !== undefined && typeof body.archived !== "boolean") {
      return res.status(400).json({ error: "Archived must be true or false." });
    }
    if (body.listName !== undefined || body.sprint !== undefined) {
      const project = await findAccessibleProject(task.project, req.user.id);
      if (!project) return res.status(404).json({ error: "Project not found." });
      if (body.listName !== undefined && !project.lists.includes(body.listName)) {
        return res.status(400).json({ error: "Choose a list in this project." });
      }
      if (body.sprint !== undefined && body.sprint && !project.sprints.includes(body.sprint)) {
        return res.status(400).json({ error: "Choose a sprint in this project." });
      }
    }

    const previousAssignee = task.assignee ? String(task.assignee) : null;
    const fields = ["name", "status", "priority", "recurrence", "assignee", "startDate", "dueDate", "tags", "description", "listName", "sprint", "archived"];
    for (const field of fields) {
      if (body[field] !== undefined) task[field] = field === "name" ? body[field].trim() : body[field];
    }

    if (
      !validStatuses.includes(task.status) ||
      !validPriorities.includes(task.priority)
    ) {
      return res.status(400).json({ error: "One or more task fields are invalid." });
    }

    await task.save();
    if (task.assignee && String(task.assignee) !== previousAssignee && String(task.assignee) !== req.user.id) {
      await Notification.create({
        recipient: task.assignee,
        workspace: task.workspace,
        actor: req.user.id,
        task: task.id,
        project: task.project,
        type: "assigned",
        message: notificationMessage(`${req.user.name} assigned you "${task.name}".`),
      });
    }
    if (task.status === "done" && task.recurrence !== "none") {
      await createNextOccurrence(task);
    }
    res.json(task);
  }),
);

router.delete(
  "/tasks/:taskId",
  asyncRoute(async (req, res) => {
    const task = await findAccessibleTask(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: "Task not found." });
    const workspace = await findAccessibleWorkspace(task.workspace, req.user.id);
    if (!["admin", "member"].includes(await workspaceRole(workspace, req.user.id))) {
      return res.status(403).json({ error: "Your workspace role cannot delete tasks." });
    }
    await Task.deleteMany({ parentTask: task.id, workspace: task.workspace });
    await task.deleteOne();
    res.status(204).end();
  }),
);

router.post(
  "/tasks/:taskId/comments",
  asyncRoute(async (req, res) => {
    const task = await findAccessibleTask(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: "Task not found." });
    const workspace = await findAccessibleWorkspace(task.workspace, req.user.id);
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can add comments." });
    }
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text || text.length > 2000) return res.status(400).json({ error: "Enter a comment up to 2,000 characters." });
    task.comments.push({ user: req.user.id, name: req.user.name, text });
    await task.save();
    const memberIds = [...new Set([String(workspace.owner), ...workspace.members.map(String)])]
      .filter((memberId) => memberId !== req.user.id);
    if (memberIds.length) {
      await Notification.insertMany(memberIds.map((recipient) => ({
        recipient,
        workspace: task.workspace,
        actor: req.user.id,
        task: task.id,
        project: task.project,
        type: "comment",
        message: notificationMessage(`${req.user.name} commented on "${task.name}".`),
      })));
    }
    res.status(201).json(task);
  }),
);

router.post(
  "/tasks/:taskId/subtasks",
  asyncRoute(async (req, res) => {
    const parent = await findAccessibleTask(req.params.taskId, req.user.id);
    if (!parent) return res.status(404).json({ error: "Task not found." });
    const workspace = await findAccessibleWorkspace(parent.workspace, req.user.id);
    if (!["admin", "member"].includes(await workspaceRole(workspace, req.user.id))) {
      return res.status(403).json({ error: "Your workspace role cannot create tasks." });
    }
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 200) return res.status(400).json({ error: "Enter a subtask name." });
    const task = await Task.create({
      name,
      project: parent.project,
      workspace: parent.workspace,
      owner: req.user.id,
      assignee: req.user.id,
      listName: parent.listName,
      parentTask: parent.id,
    });
    res.status(201).json(task);
  }),
);

router.put(
  "/tasks/:taskId/dependencies",
  asyncRoute(async (req, res) => {
    const task = await findAccessibleTask(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: "Task not found." });
    const workspace = await findAccessibleWorkspace(task.workspace, req.user.id);
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can edit task dependencies." });
    }
    const ids = req.body?.dependencies;
    if (!Array.isArray(ids) || ids.some((id) => !validId(id) || id === task.id)) {
      return res.status(400).json({ error: "Choose valid task dependencies." });
    }
    const dependencies = await Task.find({
      _id: { $in: ids },
      project: task.project,
    }).select("_id");
    if (dependencies.length !== new Set(ids).size) {
      return res.status(400).json({ error: "Dependencies must be tasks in this project." });
    }
    task.dependencies = dependencies.map((dependency) => dependency.id);
    await task.save();
    res.json(task);
  }),
);

router.post(
  "/projects/:projectId/lists",
  asyncRoute(async (req, res) => {
    const project = await findAccessibleProject(req.params.projectId, req.user.id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!project) return res.status(404).json({ error: "Project not found." });
    const workspace = await findAccessibleWorkspace(project.workspace, req.user.id);
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can create lists." });
    }
    if (!name || name.length > 50) return res.status(400).json({ error: "Enter a list name up to 50 characters." });
    if (project.lists.includes(name)) return res.status(409).json({ error: "That list already exists." });
    project.lists.push(name);
    await project.save();
    res.status(201).json(project);
  }),
);

router.post(
  "/projects/:projectId/sprints",
  asyncRoute(async (req, res) => {
    const project = await findAccessibleProject(req.params.projectId, req.user.id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!project) return res.status(404).json({ error: "Project not found." });
    const workspace = await findAccessibleWorkspace(project.workspace, req.user.id);
    if (await workspaceRole(workspace, req.user.id) !== "admin") {
      return res.status(403).json({ error: "Only workspace admins can create sprints." });
    }
    if (!name || name.length > 50) return res.status(400).json({ error: "Enter a sprint name up to 50 characters." });
    if (project.sprints.includes(name)) return res.status(409).json({ error: "That sprint already exists." });
    project.sprints.push(name);
    await project.save();
    res.status(201).json(project);
  }),
);

export default router;
