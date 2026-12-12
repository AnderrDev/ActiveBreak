import express, { Router } from "express";
import { BreakVideoController } from "../controller/BreakVideoController.js";
import { BreakVideoApplication } from "../../application/BreakVideoApplication.js";
import { BreakVideoAdapter } from "../adapter/BreakVideoAdapter.js";
import { S3VideoStorageAdapter } from "../adapter/S3VideoStorageAdapter.js";
import { ActiveBreakAdapter } from "../adapter/ActiveBreakAdapter.js";
import { authenticateToken, authorizeRoles } from "../web/authMiddleware.js";
import { MAX_VIDEO_BYTES } from "../../domain/BreakVideo.js";

const router = Router();

const controller = new BreakVideoController(
    new BreakVideoApplication(new BreakVideoAdapter(), new S3VideoStorageAdapter(), new ActiveBreakAdapter())
);

// The file is sent as the raw body (not multipart). The real type is checked from the content
// in the domain; bodies over 50 MB are rejected by the parser (400 in errorMiddleware)
const videoBody = express.raw({ type: () => true, limit: MAX_VIDEO_BYTES });

router.put("/active-breaks/:breakId/video", authenticateToken, authorizeRoles("admin"), videoBody, async (req, res) => { await controller.uploadVideo(req, res); });
router.get("/active-breaks/:breakId/video", authenticateToken, async (req, res) => { await controller.getVideo(req, res); });
router.delete("/active-breaks/:breakId/video", authenticateToken, authorizeRoles("admin"), async (req, res) => { await controller.retireVideo(req, res); });

export default router;
