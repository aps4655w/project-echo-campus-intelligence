"""Explainable priority scoring; starting weights are demo assumptions, not validated."""
from __future__ import annotations

from datetime import datetime, timezone

CORE_CATEGORIES = {"Network", "Electrical", "Water", "Safety"}


def score_priority(reports: list[dict], history_count: int = 0) -> dict:
    """Score an incident from evidence visible to campus staff.

    Weighted factors: severity 35%, report volume 25%, earlier reporting dates 20%,
    open duration 10%, and core-system category 10%. Report count is only a proxy
    for reach; it is not a count of affected students.
    """
    now = datetime.now(timezone.utc)
    count = max(1, len(reports))
    severities = [int(r.get("severity", 3)) for r in reports]
    severity = sum(severities) / len(severities) / 5
    volume = min(count / 8, 1)
    recurrence = min(history_count / 5, 1)
    oldest = min((_dt(r.get("created_at")) for r in reports), default=now)
    age_hours = max(0, (now - oldest).total_seconds() / 3600)
    duration = min(age_hours / 48, 1)
    categories = [r.get("category", "Other") for r in reports]
    infrastructure = 1.0 if any(c in CORE_CATEGORIES for c in categories) else 0.35
    raw = 100 * (0.35 * severity + 0.25 * volume + 0.20 * recurrence + 0.10 * duration + 0.10 * infrastructure)
    score = round(raw)
    label = "Critical" if score >= 78 else "High" if score >= 58 else "Medium" if score >= 35 else "Low"
    reasons = [
        f"Average reported severity: {sum(severities) / len(severities):.1f}/5",
        f"{count} related report{'s' if count != 1 else ''} in this cluster",
        f"Reports appear across {history_count + 1} distinct dates in this location history",
        f"Oldest report has been open for about {round(age_hours)} hours",
    ]
    return {"score": score, "priority": label, "reasons": reasons,
            "factors": {"severity": round(severity * 100), "report_volume": round(volume * 100),
                        "recurrence": round(recurrence * 100), "duration": round(duration * 100),
                        "core_system": round(infrastructure * 100)}}


def _dt(value: str | None) -> datetime:
    if not value:
        return datetime.now(timezone.utc)
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except ValueError:
        return datetime.now(timezone.utc)
