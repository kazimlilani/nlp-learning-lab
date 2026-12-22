"""Session progress tracking (signed-cookie Flask session, no login or database)."""

from __future__ import annotations

from flask import Blueprint, session

from .catalog import LAB_TASK_BY_ID, LAB_TASKS, MODULE_BY_ID, MODULES, TOTAL_LAB_TASKS, TOTAL_MODULES
from .common import get_payload, ok, safe_round
from .errors import ValidationError

bp = Blueprint("progress_api", __name__, url_prefix="/api")

SESSION_MODULES_KEY = "completed_modules"
SESSION_LAB_KEY = "lab_tasks_completed"
SESSION_QUIZ_BEST_KEY = "quiz_best"
SESSION_QUIZ_ATTEMPTS_KEY = "quiz_attempts"


def _clean_order(values, catalog_order):
    present = set(values or [])
    return [item for item in catalog_order if item in present]


def progress_snapshot():
    completed_modules = _clean_order(session.get(SESSION_MODULES_KEY, []), [m["id"] for m in MODULES])
    lab_completed = _clean_order(session.get(SESSION_LAB_KEY, []), [t["id"] for t in LAB_TASKS])
    quiz_best = session.get(SESSION_QUIZ_BEST_KEY)
    quiz_attempts = int(session.get(SESSION_QUIZ_ATTEMPTS_KEY, 0))

    module_count = len(completed_modules)
    lab_count = len(lab_completed)
    module_percent = safe_round((module_count / TOTAL_MODULES) * 100, 1)
    lab_percent = safe_round((lab_count / TOTAL_LAB_TASKS) * 100, 1)
    quiz_percent = float(quiz_best.get("percentage", 0.0)) if quiz_best else 0.0
    overall = module_percent * 0.6 + lab_percent * 0.25 + quiz_percent * 0.15

    return {
        "session_only": True,
        "completed_modules": completed_modules,
        "completed_count": module_count,
        "total_modules": TOTAL_MODULES,
        "module_percent": module_percent,
        "modules": [
            {
                "id": module["id"],
                "number": module["number"],
                "title": module["title"],
                "route": module["route"],
                "completed": module["id"] in completed_modules,
            }
            for module in MODULES
        ],
        "lab_tasks_completed": lab_completed,
        "lab_count": lab_count,
        "total_lab_tasks": TOTAL_LAB_TASKS,
        "lab_percent": lab_percent,
        "lab_tasks": [
            {
                "id": task["id"],
                "title": task["title"],
                "completed": task["id"] in lab_completed,
            }
            for task in LAB_TASKS
        ],
        "quiz_best": quiz_best,
        "quiz_attempts": quiz_attempts,
        "quiz_percent": safe_round(quiz_percent, 1),
        "overall_percent": safe_round(overall, 1),
        "next_module": next((m for m in MODULES if m["id"] not in completed_modules), None),
    }


@bp.get("/progress")
def get_progress_api():
    return ok(progress_snapshot())


@bp.post("/progress")
def update_progress_api():
    payload = get_payload()
    action = str(payload.get("action", "")).strip().lower()

    if action == "complete_module":
        module_id = payload.get("module")
        if module_id not in MODULE_BY_ID:
            raise ValidationError("Unknown module id. Use one of the ten Week 11 learning modules.")
        current = list(session.get(SESSION_MODULES_KEY, []))
        newly_completed = module_id not in current
        if newly_completed:
            current.append(module_id)
            session[SESSION_MODULES_KEY] = current
        snapshot = progress_snapshot()
        return ok({**snapshot, "newly_completed": newly_completed, "module": module_id})

    if action == "lab_task":
        task_id = payload.get("task")
        if task_id not in LAB_TASK_BY_ID:
            raise ValidationError("Unknown lab task id.")
        current = list(session.get(SESSION_LAB_KEY, []))
        newly_completed = task_id not in current
        if newly_completed:
            current.append(task_id)
            session[SESSION_LAB_KEY] = current
        snapshot = progress_snapshot()
        return ok({**snapshot, "newly_completed": newly_completed, "task": task_id})

    if action == "reset":
        for key in (SESSION_MODULES_KEY, SESSION_LAB_KEY, SESSION_QUIZ_BEST_KEY, SESSION_QUIZ_ATTEMPTS_KEY):
            session.pop(key, None)
        return ok({**progress_snapshot(), "reset": True})

    raise ValidationError("Unknown progress action. Use 'complete_module', 'lab_task' or 'reset'.")
