import express from "express";
import {
  exchangeCode,
  getIntegrationStatus,
  removeIntegration,
  syncGithub
} from "../controllers/githubController.js";

const router = express.Router();

router.post("/exchange", exchangeCode);
router.get("/status", getIntegrationStatus);
router.get("/sync", syncGithub);
router.post("/remove", removeIntegration);

export default router;

