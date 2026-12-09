import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    color: { type: String, default: "#6366f1" },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    lists: { type: [String], default: ["List"] },
    sprints: { type: [String], default: [] },
  },
  { timestamps: true },
);

export default mongoose.model("Project", projectSchema);
