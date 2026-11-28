"""Synthetic reports for a clickable demo; never presented as real campus records."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import uuid


def demo_reports() -> list[dict]:
    now = datetime.now(timezone.utc)
    rows = [
        ("Wi-Fi keeps disconnecting in AB2, second floor lab.", "Network", "AB2", "Second floor · Lab", 4, 3, "Open"),
        ("Internet speed is very slow in the AB2 laboratory.", "Network", "AB2", "Second floor · Lab", 3, 1, "Open"),
        ("The university portal will not load while I am inside AB2 on floor two.", "Network", "AB2", "Second floor · Corridor", 4, 0, "In progress"),
        ("WiFi drops again in the AB2 second-floor teaching lab.", "Network", "AB2", "Second floor · Lab", 4, 26, "Open"),
        ("Network is sluggish near the AB2 second floor labs every evening.", "Network", "AB2", "Second floor · Lab", 3, 5 * 24, "Resolved"),
        ("Water is leaking beside the library north washroom.", "Water", "Library", "Ground floor · North", 5, 2, "Open"),
        ("There is water spreading by the library ground floor washroom.", "Water", "Library", "Ground floor · North", 4, 1, "Open"),
        ("The library north wing has had seepage near the washroom again.", "Water", "Library", "Ground floor · North", 4, 19 * 24, "Resolved"),
        ("The projector in AB1 lab 204 has no display.", "Facilities", "AB1", "Lab 204", 3, 4, "In progress"),
        ("Projector flickers during lectures in AB1 laboratory.", "Facilities", "AB1", "Lab 204", 3, 4 * 24, "Open"),
        ("Lights flicker and power trips in the AB3 engineering block.", "Electrical", "AB3", "Engineering block", 4, 10 * 24, "Open"),
        ("Electrical supply keeps dipping near AB3 engineering classrooms.", "Electrical", "AB3", "Engineering block", 4, 11 * 24, "In progress"),
        ("The drinking water cooler is not working in the student centre.", "Water", "Student Centre", "East lobby", 2, 7 * 24, "Resolved"),
        ("Lift stalled for a few seconds between floors in C Block.", "Safety", "C Block", "Main lift", 5, 20 * 24, "Resolved"),
        ("WiFi was very slow in AB2 second floor again last week.", "Network", "AB2", "Second floor · Lab", 3, 28 * 24, "Resolved"),
        ("Short power interruption in the AB3 engineering block.", "Electrical", "AB3", "Engineering block", 4, 16 * 24, "Resolved"),
        ("A window latch is broken in the C Block common room.", "Facilities", "C Block", "Common room", 2, 12 * 24, "Open"),
        ("Drain is blocked outside the campus canteen.", "Water", "Canteen", "North entrance", 3, 15 * 24, "Resolved"),
    ]
    result = []
    for text, category, building, area, severity, hours, status in rows:
        result.append({
            "id": f"demo-{uuid.uuid5(uuid.NAMESPACE_URL, text).hex[:12]}", "text": text,
            "category": category, "building": building, "area": area, "severity": severity,
            "created_at": (now - timedelta(hours=hours)).isoformat(), "status": status,
            "reporter": "Anonymous", "image_data": None, "image_name": None, "is_demo": True,
        })
    return result
