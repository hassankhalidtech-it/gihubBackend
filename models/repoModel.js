import mongoose from "mongoose";

const RepoSchema = new mongoose.Schema({
  githubId: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  fullName: { type: String },
  description: { type: String },
  htmlUrl: { type: String },
  private: { type: Boolean, default: false },
  defaultBranch: { type: String },
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
  commits: [{ type: mongoose.Schema.Types.ObjectId, ref: "Commit" }],
  pulls: [{ type: mongoose.Schema.Types.ObjectId, ref: "Pull" }],
  issues: [{ type: mongoose.Schema.Types.ObjectId, ref: "Issue" }],
});

export default mongoose.model("Repo", RepoSchema);
