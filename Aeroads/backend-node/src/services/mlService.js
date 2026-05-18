import axios from "axios";
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";

export async function fetchPeakSlots() {
  const response = await axios.get(`${ML_SERVICE_URL}/peak-slots`);
  return response.data;
}

export async function getRecommendations(payload) {
  const response = await axios.post(`${ML_SERVICE_URL}/recommend-slots`, payload);
  return response.data;
}
