"""DBSCAN clustering with text, building, and timestamp context."""
from __future__ import annotations

from datetime import datetime, timezone
import math

import numpy as np
from sklearn.cluster import DBSCAN

from nlp.similarity import text_similarity_matrix


def _parse(value: str) -> datetime:
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return datetime.now(timezone.utc)


def cluster_reports(reports: list[dict], eps: float = 0.54) -> list[list[dict]]:
    if not reports:
        return []
    if len(reports) == 1:
        return [reports]
    similarities = text_similarity_matrix([r.get("text", "") for r in reports])
    distances = np.zeros((len(reports), len(reports)), dtype=float)
    for i, left in enumerate(reports):
        for j in range(i + 1, len(reports)):
            right = reports[j]
            text_score = similarities[i][j]
            left_loc = f"{left.get('building', '').strip().lower()}|{left.get('area', '').strip().lower()}"
            right_loc = f"{right.get('building', '').strip().lower()}|{right.get('area', '').strip().lower()}"
            location = 1.0 if left_loc == right_loc else 0.45 if left_loc.split("|")[0] == right_loc.split("|")[0] else 0.0
            hours = abs((_parse(left["created_at"]) - _parse(right["created_at"])).total_seconds()) / 3600
            time_score = math.exp(-hours / (24 * 14))
            category = 1.0 if left.get("category") == right.get("category") else 0.0
            context = 0.50 * float(text_score) + 0.20 * category + 0.20 * location + 0.10 * time_score
            distances[i, j] = distances[j, i] = 1 - context
    labels = DBSCAN(eps=eps, min_samples=2, metric="precomputed").fit_predict(distances)
    groups: dict[int, list[dict]] = {}
    for idx, label in enumerate(labels):
        # DBSCAN noise points remain visible as individual issues.
        groups.setdefault(int(label) if label >= 0 else -(idx + 1), []).append(reports[idx])
    return list(groups.values())
