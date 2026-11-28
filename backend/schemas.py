from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator


class ReportCreate(BaseModel):
    text: str = Field(min_length=8, max_length=1200)
    category: Literal["Auto", "Network", "Electrical", "Water", "Facilities", "Safety", "Other"] = "Auto"
    building: str = Field(min_length=2, max_length=80)
    area: str = Field(default="", max_length=100)
    severity: int = Field(default=3, ge=1, le=5)
    image_data: str | None = None
    image_name: str | None = Field(default=None, max_length=120)

    @field_validator("text", "building", "area")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("image_data")
    @classmethod
    def bound_image(cls, value: str | None) -> str | None:
        if value and (len(value) > 480_000 or not value.startswith("data:image/")):
            raise ValueError("Image evidence must be a compressed image under 350 KB.")
        return value


class StatusUpdate(BaseModel):
    status: Literal["Open", "In progress", "Resolved"]
