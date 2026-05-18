import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDataPath = path.join(__dirname, "..", "data", "uploadedCampaigns.json");
const projectRoot = path.join(__dirname, "..", "..");

function ensureFile() {
  if (!fs.existsSync(uploadsDataPath)) {
    fs.writeFileSync(uploadsDataPath, "[]", "utf-8");
  }
}

function readUploads() {
  ensureFile();
  return JSON.parse(fs.readFileSync(uploadsDataPath, "utf-8"));
}

function writeUploads(data) {
  fs.writeFileSync(uploadsDataPath, JSON.stringify(data, null, 2), "utf-8");
}

export function getUploadedCampaigns() {
  return readUploads().sort(
    (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
}

export function saveUploadedCampaign(item) {
  const uploads = readUploads();

  const newItem = {
    uploadedCampaignId:
      uploads.length > 0
        ? Math.max(...uploads.map((x) => x.uploadedCampaignId || 0)) + 1
        : 1,
    campaignName: item.campaignName || "Untitled Campaign",
    targetZone: item.targetZone || "GENERAL",
    budget: item.budget || 0,
    mediaType: item.mediaType || "image",
    originalFileName: item.originalFileName,
    fileUrl: item.fileUrl,
    mimeType: item.mimeType,
    uploadedAt: new Date().toISOString()
  };

  uploads.push(newItem);
  writeUploads(uploads);

  return newItem;
}

export function deleteUploadedCampaign(uploadedCampaignId) {
  const uploads = readUploads();
  const index = uploads.findIndex(
    (item) => Number(item.uploadedCampaignId) === Number(uploadedCampaignId)
  );

  if (index === -1) {
    return false;
  }

  const [removed] = uploads.splice(index, 1);
  writeUploads(uploads);

  if (removed.fileUrl) {
    const relativePath = removed.fileUrl.startsWith("/")
      ? removed.fileUrl.slice(1)
      : removed.fileUrl;

    const absoluteFilePath = path.join(projectRoot, relativePath);

    if (fs.existsSync(absoluteFilePath)) {
      fs.unlinkSync(absoluteFilePath);
    }
  }

  return true;
}