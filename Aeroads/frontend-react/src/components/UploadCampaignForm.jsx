import { useMemo, useState } from "react";
import { api } from "../services/api";

const initialState = { campaignName: "", targetZone: "SECURITY", budget: 0, mediaType: "image" };

export default function UploadCampaignForm({ onUploaded }) {
  const [form, setForm] = useState(initialState);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const previewType = useMemo(() => {
    if (!selectedFile) return "";
    if (selectedFile.type.startsWith("image/")) return "image";
    if (selectedFile.type.startsWith("video/")) return "video";
    return "";
  }, [selectedFile]);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    setSelectedFile(file || null);
    setMessage("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
      if (file.type.startsWith("video/")) setForm((prev) => ({ ...prev, mediaType: "video" }));
      if (file.type.startsWith("image/")) setForm((prev) => ({ ...prev, mediaType: "image" }));
    } else {
      setPreviewUrl("");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!selectedFile) {
      setMessage("Please choose an image or video file.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      const formData = new FormData();
      formData.append("campaignName", form.campaignName);
      formData.append("targetZone", form.targetZone);
      formData.append("budget", String(form.budget));
      formData.append("mediaType", form.mediaType);
      formData.append("mediaFile", selectedFile);
      await api.uploadCampaign(formData);
      setMessage("Campaign uploaded successfully.");
      setForm(initialState);
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
      if (onUploaded) onUploaded();
    } catch (error) {
      setMessage(error.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2>Upload Ad Campaign</h2>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Campaign Name
          <input value={form.campaignName} onChange={(e) => setForm({ ...form, campaignName: e.target.value })} placeholder="Summer Deals Campaign" required />
        </label>
        <label>
          Target Zone
          <select value={form.targetZone} onChange={(e) => setForm({ ...form, targetZone: e.target.value })}>
            <option value="SECURITY">SECURITY</option>
            <option value="GATE">GATE</option>
            <option value="CHECKIN">CHECKIN</option>
            <option value="BAGGAGE">BAGGAGE</option>
          </select>
        </label>
        <label>
          Budget
          <input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
        </label>
        <label>
          Media File
          <input type="file" accept="image/*,video/*" onChange={handleFileChange} required />
        </label>

        {previewUrl ? (
          <div className="preview-box">
            <div className="preview-label">Preview</div>
            {previewType === "image" ? <img src={previewUrl} alt="preview" className="media-preview" /> : null}
            {previewType === "video" ? <video src={previewUrl} controls className="media-preview" /> : null}
          </div>
        ) : null}

        <button className="primary-button" type="submit" disabled={loading}>
          {loading ? "Uploading..." : "Upload Campaign"}
        </button>
        {message ? <div className="info-text">{message}</div> : null}
      </form>
    </div>
  );
}
