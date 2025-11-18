import mongoose from "mongoose";

const IssueChangelogSchema = new mongoose.Schema({
  issue: { type: mongoose.Schema.Types.ObjectId, ref: "Issue" },
  field: { type: String },        // e.g., "state", "assignee", "title"
  from: { type: String },
  to: { type: String },
  createdAt: { type: Date },
});

export default mongoose.model("IssueChangelog", IssueChangelogSchema);
