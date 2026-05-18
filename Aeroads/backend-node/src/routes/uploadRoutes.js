import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  getUploadedCampaigns,
  saveUploadedCampaign,
  deleteUploadedCampaign
} from "../services/uploadStore.js";

const router = Router();

const uploadsDir = path.resolve("uploads/images");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/\s+/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({ storage });

router.get("/campaigns", (req, res) => {
  try {
    res.json({
      success: true,
      data: getUploadedCampaigns()
    });
  } catch (error) {
    console.error("GET /api/uploads/campaigns error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch uploaded campaigns"
    });
  }
});

router.post("/campaigns", upload.single("mediaFile"), (req, res) => {
  try {
    const { campaignName, targetZone, budget, mediaType } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded"
      });
    }

    const uploaded = saveUploadedCampaign({
      campaignName,
      targetZone,
      budget: Number(budget || 0),
      mediaType,
      originalFileName: req.file.originalname,
      fileUrl: `/uploads/images/${req.file.filename}`,
      mimeType: req.file.mimetype
    });

    res.json({
      success: true,
      message: "Upload successful",
      data: uploaded
    });
  } catch (error) {
    console.error("POST /api/uploads/campaigns error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Upload failed"
    });
  }
});

router.delete("/campaigns/:uploadedCampaignId", (req, res) => {
  try {
    const uploadedCampaignId = Number(req.params.uploadedCampaignId);

    const deleted = deleteUploadedCampaign(uploadedCampaignId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Uploaded campaign not found"
      });
    }

    res.json({
      success: true,
      message: "Uploaded campaign deleted successfully"
    });
  } catch (error) {
    console.error("DELETE /api/uploads/campaigns error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Delete failed"
    });
  }
});

export default router;