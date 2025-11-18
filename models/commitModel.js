import mongoose from "mongoose";

const CommitSchema = new mongoose.Schema({
  sha: { type: String, required: true, unique: true },
  message: { type: String },
  author: {
    name: String,
    email: String,
    date: Date,
    githubId: Number,
  },
  committer: {
    name: String,
    email: String,
    date: Date,
    githubId: Number,
  },
  url: { type: String },
  repo: { type: mongoose.Schema.Types.ObjectId, ref: "Repo" },
});

export default mongoose.model("Commit", CommitSchema);
