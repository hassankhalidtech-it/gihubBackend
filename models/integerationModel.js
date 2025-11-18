import mongoose from "mongoose";

const integrationSchema = new mongoose.Schema({
    githubId: { type: String, required: true, unique: true },
    username: { type: String, required: true },
    accessToken: { type: String, required: true },
    connectedAt: { type: Date, default: Date.now },
    lastSyncDate: { type: Date }, // Add lastSyncDate for incremental sync
}) 

export default mongoose.model("github-integration",integrationSchema)
