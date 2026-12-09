import mongoose from "mongoose";

const memberRequestSchema = new mongoose.Schema(
  {
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, default: "", trim: true, maxlength: 80 },
    reason: { type: String, default: "", trim: true, maxlength: 300 },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    role: { type: String, enum: ["admin", "member", "viewer"], default: "member" },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    inviteRequired: { type: Boolean, default: false },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model("MemberRequest", memberRequestSchema);
