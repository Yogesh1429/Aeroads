import { Router } from "express";
import { fetchPeakSlots, getRecommendations } from "../services/mlService.js";

const router = Router();

router.get("/peak-slots", async (req, res, next) => {
  try {
    const result = await fetchPeakSlots();
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

router.post("/top-slots", async (req, res, next) => {
  try {
    const { campaignName, targetZone, budget, mediaType, preferredHours } = req.body;
    const result = await getRecommendations({
      campaign_name: campaignName,
      target_zone: targetZone,
      budget: Number(budget) || 0,
      media_type: mediaType || "image",
      preferred_hours: preferredHours || []
    });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
