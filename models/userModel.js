import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  githubId: { type: Number, required: true, unique: true },
  login: { type: String, required: true },
  name: { type: String },
  email: { type: String },
  avatarUrl: { type: String },
  url: { type: String },
  organizations: [{ type: mongoose.Schema.Types.ObjectId, ref: "Organization" }],
});

export default mongoose.model("User", UserSchema);
