import mongoose from "mongoose";

const OrganizationSchema = new mongoose.Schema({
  githubId: { type: Number, required: true, unique: true },
  login: { type: String, required: true },
  name: { type: String },
  url: { type: String },
  description: { type: String },
  repos: [{ type: mongoose.Schema.Types.ObjectId, ref: "Repo" }],
});

export default mongoose.model("Organization", OrganizationSchema);
