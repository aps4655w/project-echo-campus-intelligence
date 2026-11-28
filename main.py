"""Vercel FastAPI entry point. Local backend command: uvicorn main:app --reload."""
from backend.main import app

__all__ = ["app"]
