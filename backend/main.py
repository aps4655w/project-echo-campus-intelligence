from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from functools import lru_cache
import hashlib
import hmac
import os
from pathlib import Path
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from backend.schemas import ReportCreate, StatusUpdate
from backend.seed import demo_reports
from backend.store import create_store
from llm.insights import explain_incident
from ml.clustering import cluster_reports
from ml.priority import score_priority
from ml.trends import trend_summary
from nlp.classification import classify_category
from nlp.similarity import pair_similarity

app = FastAPI(title="ECHO Campus Intelligence API", version="1.0.0")


@lru_cache(maxsize=1)
def _store():
    try:
        store = create_store()
        store.ensure_demo(demo_reports())
        return store
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _all_reports() -> list[dict]:
    try:
        rows = _store().list_reports()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"The report database is unavailable: {exc}") from exc
    return sorted(rows, key=lambda r: r.get("created_at", ""), reverse=True)


def _public_report(row: dict) -> dict:
    result = {k: v for k, v in row.items() if k != "image_data"}
    result["has_image"] = bool(row.get("image_data"))
    return result


def _similarity(reports: list[dict]) -> int | None:
    if len(reports) < 2: return None
    scores = []
    for i, left in enumerate(reports):
        for right in reports[i + 1:]:
            text = pair_similarity(left.get("text", ""), right.get("text", ""))
            same_building = left.get("building", "").casefold() == right.get("building", "").casefold()
            same_area = left.get("area", "").casefold() == right.get("area", "").casefold()
            scores.append(0.76 * text + 0.16 * (1 if same_area else 0.45 if same_building else 0))
    # This is the mean pairwise text/location score, not a probability of shared cause.
    return round(100 * sum(scores) / len(scores)) if scores else None


def _incident_title(rows: list[dict]) -> str:
    category = Counter(r.get("category", "Other") for r in rows).most_common(1)[0][0]
    building = Counter(r.get("building", "Campus") for r in rows).most_common(1)[0][0]
    names = {"Network": "connectivity", "Electrical": "power", "Water": "water", "Facilities": "facilities", "Safety": "safety", "Other": "campus"}
    return f"{building} {names.get(category, 'campus')} issue"


def _build_incidents(reports: list[dict]) -> list[dict]:
    groups = cluster_reports(reports)
    result = []
    for rows in groups:
        row_ids = {r["id"] for r in rows}
        category = Counter(r.get("category", "Other") for r in rows).most_common(1)[0][0]
        building = Counter(r.get("building", "Campus") for r in rows).most_common(1)[0][0]
        def report_day(report):
            try:
                value = datetime.fromisoformat(report.get("created_at", "").replace("Z", "+00:00"))
                return value.date()
            except ValueError:
                return None
        days_in_group = {report_day(r) for r in rows} - {None}
        first_day = min(days_in_group) if days_in_group else None
        earlier_days = {
            report_day(r) for r in reports
            if r["id"] not in row_ids and r.get("category") == category
            and r.get("building", "").casefold() == building.casefold()
            and report_day(r) is not None and first_day is not None and report_day(r) < first_day
        } - {None}
        # Count distinct earlier reporting dates so same-day volume is not counted twice.
        history_count = max(0, len(days_in_group) - 1) + len(earlier_days)
        scored = score_priority(rows, history_count)
        statuses = [r.get("status", "Open") for r in rows]
        status = "Open" if "Open" in statuses else "In progress" if "In progress" in statuses else "Resolved"
        first_seen = min(r.get("created_at", "") for r in rows)
        last_seen = max(r.get("created_at", "") for r in rows)
        stable = hashlib.sha1("|".join(sorted(row_ids)).encode()).hexdigest()[:12]
        result.append({
            "id": stable, "title": _incident_title(rows), "category": category,
            "building": building, "area": Counter(r.get("area", "") for r in rows).most_common(1)[0][0],
            "priority": scored["priority"], "score": scored["score"], "factors": scored["factors"],
            "reasons": scored["reasons"], "report_count": len(rows), "history_count": history_count,
            "status": status, "first_seen": first_seen, "last_seen": last_seen,
            "relationship_score": _similarity(rows), "report_ids": list(row_ids),
            "is_demo": all(r.get("is_demo", False) for r in rows),
            "suspected_correlation": len(rows) > 1,
        })
    return sorted(result, key=lambda i: (i["status"] == "Resolved", -i["score"], i["title"]))


def _require_admin(request: Request) -> None:
    expected = os.getenv("ECHO_ADMIN_KEY")
    supplied = request.headers.get("X-Admin-Key", "")
    if expected:
        if not hmac.compare_digest(supplied, expected): raise HTTPException(401, "Enter the campus admin access code to update report status.")
    elif os.getenv("VERCEL"):
        raise HTTPException(503, "Status updates are locked until ECHO_ADMIN_KEY is configured in Vercel.")


@app.get("/api/health")
def health():
    rows = _all_reports()
    mode = "firestore" if os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON") else "sqlite"
    return {"ok": True, "storage": mode, "report_count": len(rows), "refresh_seconds": 10,
            "llm_enabled": bool(os.getenv("LLM_API_KEY")), "demo_data": any(r.get("is_demo") for r in rows)}


@app.get("/api/dashboard")
def dashboard():
    rows = _all_reports()
    incidents = _build_incidents(rows)
    open_incidents = [i for i in incidents if i["status"] != "Resolved"]
    high = sum(1 for i in open_incidents if i["priority"] in {"High", "Critical"})
    return {
        "incidents": incidents,
        "reports": [_public_report(r) for r in rows],
        "metrics": {"reports": len(rows), "active_incidents": len(open_incidents), "high_priority": high,
                    "locations": len({r.get("building", "") for r in rows}),
                    "related_reports": sum(i["report_count"] for i in incidents if i["report_count"] > 1)},
        "trend": trend_summary(rows), "refresh_seconds": 10,
        "demo_data": any(r.get("is_demo") for r in rows),
        "storage": "firestore" if os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON") else "sqlite",
    }


@app.post("/api/reports", status_code=201)
def create_report(payload: ReportCreate):
    row = payload.model_dump()
    if row["category"] == "Auto": row["category"] = classify_category(row["text"])
    row.update({"id": f"r-{uuid.uuid4().hex[:14]}", "created_at": datetime.now(timezone.utc).isoformat(),
                "status": "Open", "reporter": "Anonymous", "is_demo": False})
    try:
        _store().put_report(row)
    except HTTPException: raise
    except Exception as exc: raise HTTPException(503, f"Report could not be saved: {exc}") from exc
    return _public_report(row)


@app.get("/api/reports/{report_id}/image")
def report_image(report_id: str):
    row = next((r for r in _all_reports() if r["id"] == report_id), None)
    if not row or not row.get("image_data"): raise HTTPException(404, "No image attached to this report.")
    try:
        header, encoded = row["image_data"].split(",", 1)
        import base64
        data = base64.b64decode(encoded, validate=True)
        media_type = header.split(":", 1)[1].split(";", 1)[0]
        return Response(data, media_type=media_type, headers={"Cache-Control": "private, max-age=600"})
    except Exception as exc: raise HTTPException(400, "Stored image could not be read.") from exc


@app.patch("/api/reports/{report_id}/status")
def update_status(report_id: str, payload: StatusUpdate, request: Request):
    _require_admin(request)
    try:
        row = _store().update_status(report_id, payload.status)
    except HTTPException: raise
    except Exception as exc: raise HTTPException(503, f"Report could not be updated: {exc}") from exc
    if not row: raise HTTPException(404, "Report not found.")
    return _public_report(row)


@app.patch("/api/incidents/{incident_id}/status")
def update_incident_status(incident_id: str, payload: StatusUpdate, request: Request):
    _require_admin(request)
    store = _store()
    rows = store.list_reports()
    incident = next((item for item in _build_incidents(rows) if item["id"] == incident_id), None)
    if not incident: raise HTTPException(404, "Incident not found.")
    updated = 0
    for report_id in incident["report_ids"]:
        if store.update_status(report_id, payload.status): updated += 1
    return {"incident_id": incident_id, "status": payload.status, "updated_reports": updated}


@app.post("/api/incidents/{incident_id}/insight")
async def incident_insight(incident_id: str):
    incidents = _build_incidents(_all_reports())
    item = next((i for i in incidents if i["id"] == incident_id), None)
    if not item: raise HTTPException(404, "Incident not found.")
    latest = trend_summary(_all_reports())
    item["trend"] = latest["message"]
    return await explain_incident(item)


@app.get("/api")
def api_root():
    return {"name": "ECHO", "message": "Campus reports API", "docs": "/docs"}


# Vercel's FastAPI builder promotes this static directory to its CDN. Locally,
# Vite serves the frontend and proxies /api requests to this process.
_frontend_dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if _frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True), name="frontend")
