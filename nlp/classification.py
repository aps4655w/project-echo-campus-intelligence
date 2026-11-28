"""Small transparent keyword classifier used only when a reporter selects Auto."""
import re

RULES = {
    "Network": ("wifi", "internet", "network", "portal", "disconnect", "bandwidth", "router", "connectivity"),
    "Electrical": ("power", "electric", "outage", "bulb", "light", "socket", "voltage", "trip"),
    "Water": ("water", "leak", "pipe", "tap", "drain", "flood", "cooler"),
    "Safety": ("unsafe", "hazard", "smoke", "fire", "exposed wire", "slippery", "injury"),
    "Facilities": ("projector", "classroom", "elevator", "lift", "door", "window", "furniture", "laboratory"),
}


def classify_category(text: str) -> str:
    words = set(re.findall(r"[a-z]+", text.lower().replace("wi-fi", "wifi")))
    for category, hints in RULES.items():
        if any(hint in text.lower() for hint in hints) or words.intersection(hints):
            return category
    return "Other"
