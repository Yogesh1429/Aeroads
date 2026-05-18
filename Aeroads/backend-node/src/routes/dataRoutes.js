import { Router } from "express";
import {
  getAllData,
  getCampaigns,
  getPassengerFlow,
  getScreens,
  getSlots,
  getZones
} from "../services/dataStore.js";
import { getProofLogs } from "../services/proofOfPlayStore.js";

const router = Router();

router.get("/all", (req, res) => {
  res.json({ success: true, data: getAllData() });
});

router.get("/zones", (req, res) => {
  res.json({ success: true, data: getZones() });
});

router.get("/screens", (req, res) => {
  res.json({ success: true, data: getScreens() });
});

router.get("/campaigns", (req, res) => {
  res.json({ success: true, data: getCampaigns() });
});

router.get("/slots", (req, res) => {
  const zoneCode = req.query.zoneCode;
  let data = getSlots();

  if (zoneCode) {
    data = data.filter((slot) => slot.zoneCode === zoneCode.toUpperCase());
  }

  res.json({ success: true, count: data.length, data });
});

router.get("/passenger-flow", (req, res) => {
  res.json({ success: true, data: getPassengerFlow() });
});

router.get("/proof-of-play", (req, res) => {
  res.json({
    success: true,
    data: getProofLogs()
  });
});

export default router;