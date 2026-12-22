"""Teacher Mode content and Presentation Mode slide deck APIs."""

from __future__ import annotations

import json
from pathlib import Path

from flask import Blueprint

from .catalog import DATA_DIR, LEARNING_OBJECTIVES, MODULE_BY_ID, MODULES
from .common import ok
from .errors import NotFoundError

bp = Blueprint("teacher_api", __name__, url_prefix="/api")

_teacher_data = None
_slides = None


def load_teacher_data():
    global _teacher_data
    if _teacher_data is None:
        with open(Path(DATA_DIR) / "teacher_notes.json", "r", encoding="utf-8") as handle:
            raw = json.load(handle)
        modules = raw.get("modules", [])
        by_id = {module["id"]: module for module in modules}
        if len(modules) != len(MODULES) or any(module["id"] not in by_id for module in MODULES):
            raise RuntimeError("teacher_notes.json must contain teaching notes for all 10 modules.")
        # Attach catalogue metadata so icons, accents and ordering stay consistent with the sidebar.
        enriched = []
        for catalog_module in MODULES:
            notes = dict(by_id[catalog_module["id"]])
            notes["route"] = catalog_module["route"]
            notes["accent"] = catalog_module["accent"]
            notes["tag"] = catalog_module["tag"]
            notes["icon"] = catalog_module["icon"]
            notes["number"] = catalog_module["number"]
            enriched.append(notes)
        _teacher_data = {
            "overview": raw["overview"],
            "learning_objectives": LEARNING_OBJECTIVES,
            "modules": enriched,
        }
    return _teacher_data


def load_slides():
    global _slides
    if _slides is None:
        with open(Path(DATA_DIR) / "presentation.json", "r", encoding="utf-8") as handle:
            slides = json.load(handle)
        if not isinstance(slides, list) or len(slides) < 10:
            raise RuntimeError("presentation.json must contain the presentation slide deck.")
        _slides = slides
    return _slides


@bp.get("/teacher")
def teacher_overview_api():
    data = load_teacher_data()
    return ok(
        {
            "overview": data["overview"],
            "learning_objectives": data["learning_objectives"],
            "modules": [
                {
                    "id": module["id"],
                    "number": module["number"],
                    "title": module["title"],
                    "icon": module["icon"],
                    "accent": module["accent"],
                    "duration": module["duration"],
                    "big_idea": module["big_idea"],
                    "objective": module["objective"],
                    "route": module["route"],
                }
                for module in data["modules"]
            ],
            "presentation_slide_count": len(load_slides()),
        }
    )


@bp.get("/teacher/<module_id>")
def teacher_module_api(module_id):
    data = load_teacher_data()
    for module in data["modules"]:
        if module["id"] == module_id:
            return ok(module)
    valid = ", ".join(MODULE_BY_ID.keys())
    raise NotFoundError(f"Teaching notes for '{module_id}' were not found. Valid modules: {valid}.")


@bp.get("/presentation")
def presentation_api():
    slides = load_slides()
    return ok(
        {
            "title": "NLP Learning Lab — Words Have Meaning",
            "slide_count": len(slides),
            "slides": slides,
        }
    )
