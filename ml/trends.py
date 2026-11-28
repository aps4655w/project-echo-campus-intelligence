"""Simple historical trend signals with explicit minimum-data guardrails."""
from __future__ import annotations

from datetime import datetime, timezone, timedelta
from collections import Counter


def trend_summary(reports: list[dict]) -> dict:
    now = datetime.now(timezone.utc)
    parsed = []
    for item in reports:
        try:
            at = datetime.fromisoformat(item["created_at"].replace("Z", "+00:00"))
            if at.tzinfo is None: at = at.replace(tzinfo=timezone.utc)
            if at >= now - timedelta(days=30): parsed.append((at, item))
        except Exception:
            continue
    buckets = [0] * 6
    for at, _ in parsed:
        age = max(0, (now - at).total_seconds() / 86400)
        buckets[min(5, int((30 - min(30, age)) / 5))] += 1
    categories = Counter(item.get("category", "Other") for _, item in parsed)
    floor = now - timedelta(days=15)
    recent = sum(1 for at, _ in parsed if at >= floor)
    previous = sum(1 for at, _ in parsed if at < floor)
    enough = len(parsed) >= 8 and (max((at for at, _ in parsed), default=now) - min((at for at, _ in parsed), default=now)).days >= 14
    delta = round(((recent - previous) / max(1, previous)) * 100) if enough else None
    signal = "Rising" if delta is not None and delta >= 20 else "Easing" if delta is not None and delta <= -20 else "Stable" if delta is not None else "Insufficient history"
    return {"buckets": buckets, "bucket_labels": ["26–30d", "21–25d", "16–20d", "11–15d", "6–10d", "0–5d"],
            "categories": dict(categories), "recent_count": recent, "previous_count": previous,
            "change_pct": delta, "signal": signal, "enough_history": enough,
            "message": (f"Report volume is {abs(delta)}% {'higher' if delta and delta > 0 else 'lower'} in the last 15 days than the prior 15." if delta is not None else "Add at least 8 reports spanning 14 days before ECHO flags a trend.")}
