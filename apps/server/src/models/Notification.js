import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    memberRequest: { type: mongoose.Schema.Types.ObjectId, ref: "MemberRequest", default: null },
    type: { type: String, enum: ["assigned", "task_created", "comment", "joined", "member_request", "request_approved", "request_rejected", "role_updated"], required: true },
    message: { type: String, required: true, maxlength: 300 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
