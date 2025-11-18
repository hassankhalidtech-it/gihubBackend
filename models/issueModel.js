import mongoose from "mongoose";

const IssueSchema = new mongoose.Schema({
  githubId: { type: Number, required: true, unique: true },
  title: { type: String },
  body: { type: String },
  state: { type: String },
  author: {
    login: String,
    githubId: Number,
  },
  assignees: [
    {
      login: String,
      githubId: Number,
    },
  ],
  createdAt: { type: Date },
  updatedAt: { type: Date },
  closedAt: { type: Date },
  url: { type: String },
  repo: { type: mongoose.Schema.Types.ObjectId, ref: "Repo" },
  changelogs: [{ type: mongoose.Schema.Types.ObjectId, ref: "IssueChangelog" }],
});

export default mongoose.model("Issue", IssueSchema);
