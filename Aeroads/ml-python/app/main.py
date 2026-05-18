from fastapi import FastAPI
from pydantic import BaseModel, Field
from typing import List
from pathlib import Path
from datetime import datetime
import json

app = FastAPI(title="FIDS AdSlot ML Service", version="1.0.0")
DATA_PATH = Path(__file__).resolve().parent / "mock_data.json"

def load_data():
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

class RecommendationRequest(BaseModel):
    campaign_name: str = Field(..., min_length=2)
    target_zone: str
    budget: float = 0
    media_type: str = "image"
    preferred_hours: List[int] = []

def extract_hour(iso_value: str) -> int:
    return datetime.fromisoformat(iso_value).hour

def build_reason(slot: dict, request: RecommendationRequest, flow_lookup: dict) -> str:
    parts = []
    hour = extract_hour(slot["startTime"])
    throughput = flow_lookup.get((slot["zoneCode"], hour), 0)

    if slot["zoneCode"].upper() == request.target_zone.upper():
        parts.append("matches target zone")
    if request.preferred_hours and hour in request.preferred_hours:
        parts.append("matches preferred hour")
    if throughput >= 300:
        parts.append("very high passenger traffic")
    elif throughput >= 200:
        parts.append("good passenger traffic")
    else:
        parts.append("normal passenger traffic")
    if request.media_type.lower() == "video" and slot["availableMinutes"] >= 15:
        parts.append("enough duration for video")
    return ", ".join(parts)

def compute_slot_score(slot: dict, request: RecommendationRequest, flow_lookup: dict) -> float:
    score = float(slot.get("baseScore", 0.5)) * 100
    slot_hour = extract_hour(slot["startTime"])
    zone_code = slot["zoneCode"]
    flow_value = flow_lookup.get((zone_code, slot_hour), 100)

    if zone_code.upper() == request.target_zone.upper():
        score += 25
    if request.preferred_hours and slot_hour in request.preferred_hours:
        score += 12
    if flow_value >= 300:
        score += 18
    elif flow_value >= 220:
        score += 10
    elif flow_value >= 150:
        score += 5
    if request.media_type.lower() == "video" and slot["availableMinutes"] >= 15:
        score += 8
    if request.budget >= 4000:
        score += 6
    elif request.budget >= 2500:
        score += 3
    if slot["status"] != "available":
        score -= 100
    return round(score, 2)

@app.get("/health")
def health():
    return {"success": True, "service": "ml-python", "message": "ML service is running"}

@app.get("/peak-slots")
def peak_slots():
    data = load_data()
    flow_lookup = {(item["zoneCode"], item["hour"]): item["throughput"] for item in data["passengerFlow"]}

    enriched = []
    for slot in data["slots"]:
        slot_hour = extract_hour(slot["startTime"])
        throughput = flow_lookup.get((slot["zoneCode"], slot_hour), 0)
        enriched.append({**slot, "slotHour": slot_hour, "throughput": throughput})

    enriched.sort(key=lambda x: x["throughput"], reverse=True)
    return {"message": "Peak slots identified from passenger flow data", "data": enriched[:5]}

@app.post("/recommend-slots")
def recommend_slots(request: RecommendationRequest):
    data = load_data()
    flow_lookup = {(item["zoneCode"], item["hour"]): item["throughput"] for item in data["passengerFlow"]}

    ranked = []
    for slot in data["slots"]:
        ranked.append({
            **slot,
            "finalScore": compute_slot_score(slot, request, flow_lookup),
            "reason": build_reason(slot, request, flow_lookup)
        })

    ranked.sort(key=lambda x: x["finalScore"], reverse=True)
    return {
        "message": f"Top recommendations for {request.campaign_name}",
        "campaign": request.model_dump(),
        "data": ranked[:5]
    }
