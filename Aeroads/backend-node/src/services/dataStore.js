import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataPath = path.join(__dirname, "..", "data", "mockData.json");
const uploadedCampaignsPath = path.join(
  __dirname,
  "..",
  "data",
  "uploadedCampaigns.json"
);

function readJsonFile(filePath, fallback = {}) {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }

    const raw = fs.readFileSync(filePath, "utf-8");
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.error(`Failed to read JSON file: ${filePath}`, error);
    return fallback;
  }
}

function readData() {
  return readJsonFile(dataPath, {
    zones: [],
    screens: [],
    campaigns: [],
    slots: [],
    passengerFlow: [],
    proofOfPlay: []
  });
}

function readUploadedCampaigns() {
  return readJsonFile(uploadedCampaignsPath, []);
}

function mapUploadedCampaignToCampaign(uploadedItem) {
  return {
    campaignId: uploadedItem.uploadedCampaignId,
    campaignName: uploadedItem.campaignName || "Untitled Campaign",
    targetZone: uploadedItem.targetZone || "GENERAL",
    mediaType: uploadedItem.mediaType || "image",
    budget: Number(uploadedItem.budget || 0),
    status: "Uploaded",
    fileUrl: uploadedItem.fileUrl || "",
    originalFileName: uploadedItem.originalFileName || "",
    uploadedAt: uploadedItem.uploadedAt || null,
    source: "uploaded"
  };
}

export function getCampaigns() {
  const baseData = readData();
  const mockCampaigns = Array.isArray(baseData.campaigns) ? baseData.campaigns : [];
  const uploadedCampaigns = readUploadedCampaigns().map(mapUploadedCampaignToCampaign);

  return [...mockCampaigns, ...uploadedCampaigns];
}

export function getAllData() {
  const baseData = readData();

  return {
    ...baseData,
    campaigns: getCampaigns()
  };
}

export function getZones() {
  return readData().zones || [];
}

export function getScreens() {
  return readData().screens || [];
}

export function getSlots() {
  return readData().slots || [];
}

export function getPassengerFlow() {
  return readData().passengerFlow || [];
}

export function getProofOfPlay() {
  return readData().proofOfPlay || [];
}