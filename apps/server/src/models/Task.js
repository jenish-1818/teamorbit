import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    text: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: true },
);

const attachmentSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 120 },
  mimeType: { type: String, enum: ["image/png", "image/jpeg", "image/webp", "image/gif"], required: true },
  size: { type: Number, required: true, min: 1, max: 3 * 1024 * 1024 },
  data: { type: Buffer, required: true, select: false },
});

const taskSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: ["todo", "in_progress", "review", "done"], default: "todo" },
    priority: { type: String, enum: ["none", "low", "normal", "high", "urgent"], default: "none" },
    recurrence: { type: String, enum: ["none", "daily", "weekly", "monthly"], default: "none" },
    recurrenceSource: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: undefined },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    startDate: { type: Date, default: null },
    dueDate: { type: Date, default: null },
    tags: { type: [String], default: [] },
    description: { type: String, default: "", maxlength: 10000 },
    attachments: { type: [attachmentSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
    dependencies: [{ type: mongoose.Schema.Types.ObjectId, ref: "Task" }],
    parentTask: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    listName: { type: String, default: "List" },
    sprint: { type: String, default: "" },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

taskSchema.set("toJSON", {
  transform: (_document, value) => {
    for (const attachment of value.attachments || []) delete attachment.data;
    return value;
  },
});

taskSchema.index({ recurrenceSource: 1 }, { unique: true, sparse: true });

export default mongoose.model("Task", taskSchema);
