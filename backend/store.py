"""Report storage: SQLite for local demos and Firestore for shared deployments."""
from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Protocol


class ReportStore(Protocol):
    def list_reports(self) -> list[dict]: ...
    def put_report(self, report: dict) -> None: ...
    def update_status(self, report_id: str, status: str) -> dict | None: ...
    def ensure_demo(self, rows: list[dict]) -> None: ...


class SQLiteStore:
    def __init__(self, path: str):
        self.path = path
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, payload TEXT NOT NULL)")

    def _connect(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA busy_timeout=15000")
        return db

    def list_reports(self) -> list[dict]:
        with self._connect() as db:
            return [json.loads(row["payload"]) for row in db.execute("SELECT payload FROM reports ORDER BY json_extract(payload, '$.created_at') DESC")]

    def put_report(self, report: dict) -> None:
        with self._connect() as db:
            db.execute("INSERT OR REPLACE INTO reports(id, payload) VALUES (?, ?)", (report["id"], json.dumps(report)))

    def update_status(self, report_id: str, status: str) -> dict | None:
        with self._connect() as db:
            row = db.execute("SELECT payload FROM reports WHERE id = ?", (report_id,)).fetchone()
            if row is None: return None
            item = json.loads(row["payload"])
            item["status"] = status
            item["updated_at"] = __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat()
            db.execute("UPDATE reports SET payload = ? WHERE id = ?", (json.dumps(item), report_id))
            return item

    def ensure_demo(self, rows: list[dict]) -> None:
        with self._connect() as db:
            count = db.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
        if not count:
            for row in rows: self.put_report(row)


def _parse_service_account(service_account_json: str, project_id: str | None) -> tuple[dict, str]:
    """Parse a service-account JSON value without exposing its credential contents."""
    raw = service_account_json.strip().lstrip("\ufeff")
    try:
        info = json.loads(raw)
        # Dashboard copy/paste can add one or more JSON-string wrappers.
        for _ in range(2):
            if not isinstance(info, str):
                break
            info = json.loads(info)
    except (json.JSONDecodeError, TypeError) as exc:
        raise RuntimeError(
            "FIREBASE_SERVICE_ACCOUNT_JSON must contain the complete Firebase service-account JSON object."
        ) from exc

    if not isinstance(info, dict):
        raise RuntimeError(
            "FIREBASE_SERVICE_ACCOUNT_JSON must decode to a JSON object, not a file path or JSON fragment."
        )
    if info.get("type") != "service_account":
        raise RuntimeError(
            'FIREBASE_SERVICE_ACCOUNT_JSON is not a Firebase service-account key: its top-level "type" must be "service_account".'
        )

    required = ("project_id", "client_email", "private_key")
    missing = [key for key in required if not isinstance(info.get(key), str) or not info[key].strip()]
    if missing:
        raise RuntimeError(
            "FIREBASE_SERVICE_ACCOUNT_JSON is incomplete; required fields are project_id, client_email, and private_key."
        )

    key_project_id = info["project_id"].strip()
    configured_project_id = project_id.strip() if project_id else ""
    if configured_project_id and configured_project_id != key_project_id:
        raise RuntimeError(
            "FIREBASE_PROJECT_ID must match the project_id inside FIREBASE_SERVICE_ACCOUNT_JSON."
        )
    info["project_id"] = key_project_id
    return info, configured_project_id or key_project_id


class FirestoreStore:
    def __init__(self, service_account_json: str, project_id: str | None):
        import firebase_admin
        from firebase_admin import credentials, firestore
        info, resolved_project_id = _parse_service_account(service_account_json, project_id)
        try:
            app = firebase_admin.get_app("echo")
        except ValueError:
            app = firebase_admin.initialize_app(credentials.Certificate(info), {"projectId": resolved_project_id}, name="echo")
        self.db = firestore.client(app=app)
        self.reports = self.db.collection("echo_reports")
        self.meta = self.db.collection("echo_meta")

    def list_reports(self) -> list[dict]:
        return [doc.to_dict() for doc in self.reports.stream()]

    def put_report(self, report: dict) -> None:
        self.reports.document(report["id"]).set(report)

    def update_status(self, report_id: str, status: str) -> dict | None:
        ref = self.reports.document(report_id)
        snap = ref.get()
        if not snap.exists: return None
        from datetime import datetime, timezone
        patch = {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}
        ref.update(patch)
        return {**snap.to_dict(), **patch}

    def ensure_demo(self, rows: list[dict]) -> None:
        marker = self.meta.document("sample_data_v1")
        if marker.get().exists: return
        if not next(self.reports.limit(1).stream(), None):
            batch = self.db.batch()
            for row in rows: batch.set(self.reports.document(row["id"]), row)
            batch.commit()
        marker.set({"seeded_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat()})


def create_store() -> ReportStore:
    service_json = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON")
    if service_json:
        return FirestoreStore(service_json, os.getenv("FIREBASE_PROJECT_ID"))
    if os.getenv("VERCEL"):
        raise RuntimeError("Firestore is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON and FIREBASE_PROJECT_ID in Vercel.")
    return SQLiteStore(os.getenv("ECHO_SQLITE_PATH", "data/echo.db"))
