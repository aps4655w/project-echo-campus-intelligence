"""Optional LLM explanations over small, aggregated incident facts only."""
from __future__ import annotations

import os
import httpx


async def explain_incident(incident: dict) -> dict:
    """Call an OpenAI-compatible API when configured; otherwise return a clear local explanation."""
    key = os.getenv("LLM_API_KEY")
    if not key:
        return {"source": "local", "text": _fallback(incident)}
    base = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.getenv("LLM_MODEL", "gpt-4o-mini")
    facts = {
        "title": incident.get("title"), "category": incident.get("category"),
        "location": incident.get("building"), "report_count": incident.get("report_count"),
        "priority": incident.get("priority"), "score_reasons": incident.get("reasons", []),
        "trend": incident.get("trend", "Not enough history to estimate a trend."),
    }
    system = "Explain this campus infrastructure incident in two concise sentences and give one safe next step. Use only the provided aggregate facts. Never claim a confirmed root cause. Do not mention or guess personal data."
    try:
        async with httpx.AsyncClient(timeout=18) as client:
            response = await client.post(f"{base}/chat/completions", headers={"Authorization": f"Bearer {key}"},
                json={"model": model, "temperature": 0.2, "messages": [{"role": "system", "content": system}, {"role": "user", "content": str(facts)}]})
            response.raise_for_status()
            text = response.json()["choices"][0]["message"]["content"].strip()
            return {"source": "llm", "text": text}
    except Exception:
        return {"source": "local", "text": _fallback(incident)}


def _fallback(incident: dict) -> str:
    count = incident.get("report_count", 1)
    location = incident.get("building", "the reported area")
    priority = incident.get("priority", "Medium").lower()
    return (f"ECHO grouped {count} related report{'s' if count != 1 else ''} near {location} and assigned {priority} priority from the visible severity, repeat reports, and age signals. "
            "Treat this as a suspected shared incident; ask the campus team to verify the location and infrastructure before taking preventive action.")
