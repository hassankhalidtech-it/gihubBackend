import express from "express";
import { queryCollection } from "../controllers/queryController.js";

const router = express.Router();

router.post("/:collection", queryCollection);

export default router;
