import mongoose from "mongoose";

const PullSchema = new mongoose.Schema({
  githubId: { type: Number, required: true, unique: true },
  title: { type: String },
  body: { type: String },
  state: { type: String },
  merged: { type: Boolean },
  author: {
    login: String,
    githubId: Number,
  },
  createdAt: { type: Date },
  updatedAt: { type: Date },
  closedAt: { type: Date },
  mergedAt: { type: Date },
  url: { type: String },
  repo: { type: mongoose.Schema.Types.ObjectId, ref: "Repo" },
});

export default mongoose.model("Pull", PullSchema);
