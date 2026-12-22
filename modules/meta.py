"""Small read-only metadata endpoints: samples, catalogue and health."""

from __future__ import annotations

from flask import Blueprint

from .catalog import (
    APP_NAME,
    APP_TAGLINE,
    COURSE_PART,
    JOURNEY,
    LAB_TASKS,
    LEARNING_OBJECTIVES,
    MODULES,
    TOTAL_LAB_TASKS,
    TOTAL_MODULES,
    WEEK_LABEL,
    load_samples,
)
from .common import ok

bp = Blueprint("meta_api", __name__, url_prefix="/api")


@bp.get("/samples")
def samples_api():
    return ok(load_samples())


@bp.get("/catalog")
def catalog_api():
    return ok(
        {
            "app": {"name": APP_NAME, "tagline": APP_TAGLINE, "week": WEEK_LABEL, "part": COURSE_PART},
            "journey": JOURNEY,
            "modules": MODULES,
            "total_modules": TOTAL_MODULES,
            "learning_objectives": LEARNING_OBJECTIVES,
            "lab_tasks": LAB_TASKS,
            "total_lab_tasks": TOTAL_LAB_TASKS,
        }
    )


@bp.get("/health")
def health_api():
    return ok({"status": "ok", "app": APP_NAME, "week": WEEK_LABEL})
