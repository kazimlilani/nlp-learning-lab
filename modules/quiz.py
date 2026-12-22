"""Interactive Week 11 quiz: randomised attempts, immediate feedback and final review."""

from __future__ import annotations

import json
import random
import secrets
import threading
import time
from collections import OrderedDict, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from flask import Blueprint, session

from .catalog import DATA_DIR
from .common import get_payload, ok, safe_round
from .errors import APIError, NotFoundError, ValidationError
from .progress import SESSION_QUIZ_ATTEMPTS_KEY, SESSION_QUIZ_BEST_KEY

bp = Blueprint("quiz_api", __name__, url_prefix="/api")

QUIZ_SIZE = 20
MAX_ATTEMPTS = 300
ATTEMPT_TTL_SECONDS = 3 * 60 * 60

TOPIC_LABELS = {
    "one-hot": "One-Hot Encoding",
    "bag-of-words": "Bag of Words / Count Vectors",
    "sparsity": "Sparsity",
    "distributional": "Distributional Hypothesis",
    "word-embeddings": "Word Embeddings",
    "cbow": "Word2Vec · CBOW",
    "skip-gram": "Word2Vec · Skip-Gram",
    "glove": "GloVe",
    "analogy": "Analogy Reasoning",
    "bias": "Bias in Embeddings",
    "wordnet": "WordNet",
    "similarity": "Cosine Similarity",
    "knn": "k-Nearest Neighbours",
    "comparison": "Choosing a Representation",
}

TYPE_LABELS = {
    "multiple_choice": "Multiple choice",
    "true_false": "True / False",
    "scenario": "Scenario",
    "concept": "Concept check",
    "practical": "Practical reasoning",
}

_bank = None
_bank_by_id = {}
_attempts = OrderedDict()
_lock = threading.Lock()


def load_bank():
    """Load and sanity-check the question bank once."""
    global _bank, _bank_by_id
    if _bank is not None:
        return _bank
    path = Path(DATA_DIR) / "quiz_questions.json"
    with open(path, "r", encoding="utf-8") as handle:
        questions = json.load(handle)
    if not isinstance(questions, list) or len(questions) < QUIZ_SIZE:
        raise RuntimeError("quiz_questions.json must contain at least 20 questions.")
    by_id = {}
    for index, question in enumerate(questions):
        for key in ("id", "topic", "type", "prompt", "options", "answer", "explanation"):
            if key not in question:
                raise RuntimeError(f"Quiz question #{index + 1} is missing '{key}'.")
        if question["id"] in by_id:
            raise RuntimeError(f"Duplicate quiz question id: {question['id']}")
        if question["topic"] not in TOPIC_LABELS:
            raise RuntimeError(f"Unknown quiz topic: {question['topic']}")
        if not isinstance(question["options"], list) or len(question["options"]) < 2:
            raise RuntimeError(f"Question {question['id']} needs at least two options.")
        if not isinstance(question["answer"], int) or not 0 <= question["answer"] < len(question["options"]):
            raise RuntimeError(f"Question {question['id']} has an invalid answer index.")
        by_id[question["id"]] = question
    _bank = questions
    _bank_by_id = by_id
    return _bank


def _topic_list(bank):
    seen = []
    for question in bank:
        if question["topic"] not in seen:
            seen.append(question["topic"])
    return seen


def select_questions(bank, count=QUIZ_SIZE, rng=None):
    """Pick a randomised quiz that covers every topic at least once."""
    rng = rng or random.Random()
    count = min(count, len(bank))
    by_topic = defaultdict(list)
    for question in bank:
        by_topic[question["topic"]].append(question)

    topics = _topic_list(bank)
    rng.shuffle(topics)
    if count >= len(topics):
        chosen_topics = topics
    else:
        chosen_topics = topics[:count]

    selected = []
    selected_ids = set()
    for topic in chosen_topics:
        pool = by_topic[topic]
        pick = rng.choice(pool)
        selected.append(pick)
        selected_ids.add(pick["id"])

    remaining = [question for question in bank if question["id"] not in selected_ids]
    rng.shuffle(remaining)
    while len(selected) < count and remaining:
        selected.append(remaining.pop())

    rng.shuffle(selected)
    return selected


def _public_question(question, number):
    return {
        "id": question["id"],
        "number": number,
        "topic": question["topic"],
        "topic_label": TOPIC_LABELS.get(question["topic"], question["topic"]),
        "type": question["type"],
        "type_label": TYPE_LABELS.get(question["type"], question["type"]),
        "prompt": question["prompt"],
        "options": list(question["options"]),
    }


def _cleanup_attempts(now=None):
    now = now or time.time()
    stale = [attempt_id for attempt_id, attempt in _attempts.items()
             if now - attempt["created_at"] > ATTEMPT_TTL_SECONDS]
    for attempt_id in stale:
        _attempts.pop(attempt_id, None)
    while len(_attempts) > MAX_ATTEMPTS:
        _attempts.popitem(last=False)


def _get_attempt(attempt_id):
    if not isinstance(attempt_id, str) or not attempt_id:
        raise ValidationError("Provide the 'attempt_id' returned when the quiz started.")
    _cleanup_attempts()
    attempt = _attempts.get(attempt_id)
    if attempt is None:
        raise NotFoundError(
            "This quiz attempt was not found or has expired. Start a new quiz to continue.",
            code="ATTEMPT_NOT_FOUND",
        )
    return attempt


def start_quiz(payload=None):
    payload = payload or {}
    bank = load_bank()
    count = payload.get("count", QUIZ_SIZE)
    if isinstance(count, bool) or not isinstance(count, int) or not (QUIZ_SIZE <= count <= len(bank)):
        count = QUIZ_SIZE
    rng = random.Random()
    selected = select_questions(bank, count, rng)
    attempt_id = secrets.token_urlsafe(12)
    attempt = {
        "id": attempt_id,
        "question_ids": [question["id"] for question in selected],
        "index": 0,
        "answers": {},
        "correct_flags": {},
        "running_correct": 0,
        "created_at": time.time(),
        "submitted": False,
        "result": None,
    }
    with _lock:
        _cleanup_attempts()
        _attempts[attempt_id] = attempt
        while len(_attempts) > MAX_ATTEMPTS:
            _attempts.popitem(last=False)
    first = selected[0]
    return {
        "attempt_id": attempt_id,
        "total": len(selected),
        "number": 1,
        "question": _public_question(first, 1),
        "bank_size": len(bank),
        "topics_covered": len({question["topic"] for question in selected}),
        "topics_in_bank": len(_topic_list(bank)),
        "rules": {
            "randomised": True,
            "one_question_at_a_time": True,
            "immediate_feedback": True,
            "pass_mark_percent": 60,
        },
    }


def answer_question(payload):
    attempt_id = payload.get("attempt_id")
    question_id = payload.get("question_id")
    selected = payload.get("selected")
    bank = load_bank()

    with _lock:
        attempt = _get_attempt(attempt_id)
        if attempt["submitted"]:
            raise APIError(
                "This quiz attempt has already been submitted. Start a new quiz to try again.",
                status_code=409,
                code="ATTEMPT_COMPLETE",
            )
        index = attempt["index"]
        if index >= len(attempt["question_ids"]):
            raise APIError("All questions have already been answered. Submit the quiz to see your score.",
                           status_code=409, code="ATTEMPT_COMPLETE")
        expected_id = attempt["question_ids"][index]
        if question_id != expected_id:
            raise APIError(
                "That is not the current question for this attempt. Reload the quiz and try again.",
                status_code=409,
                code="QUESTION_MISMATCH",
            )
        if isinstance(selected, bool) or not isinstance(selected, int):
            raise ValidationError("Choose an answer option before submitting.")
        question = _bank_by_id[expected_id]
        if selected < 0 or selected >= len(question["options"]):
            raise ValidationError("The selected answer is not a valid option for this question.")

        correct_index = int(question["answer"])
        is_correct = selected == correct_index
        attempt["answers"][expected_id] = selected
        attempt["correct_flags"][expected_id] = is_correct
        if is_correct:
            attempt["running_correct"] += 1
        attempt["index"] += 1
        answered_count = attempt["index"]
        is_last = answered_count >= len(attempt["question_ids"])
        next_question = None
        if not is_last:
            next_id = attempt["question_ids"][answered_count]
            next_question = _public_question(_bank_by_id[next_id], answered_count + 1)

        return {
            "attempt_id": attempt_id,
            "question_id": expected_id,
            "selected": selected,
            "selected_answer": question["options"][selected],
            "correct": is_correct,
            "correct_index": correct_index,
            "correct_answer": question["options"][correct_index],
            "explanation": question["explanation"],
            "topic": question["topic"],
            "topic_label": TOPIC_LABELS.get(question["topic"], question["topic"]),
            "answered_count": answered_count,
            "total": len(attempt["question_ids"]),
            "is_last": is_last,
            "running_correct": attempt["running_correct"],
            "next_question": next_question,
        }


def _grade(percent):
    if percent >= 90:
        return "Outstanding", "You have a strong grasp of Week 11 — try explaining one concept to a classmate."
    if percent >= 80:
        return "Excellent", "Great work. Review any missed ideas and you are ready for the practical lab."
    if percent >= 70:
        return "Good", "Solid understanding. Revisit the explanations for the questions you missed."
    if percent >= 60:
        return "Pass", "You have the core ideas. Revisit the modules linked to your incorrect answers."
    return "Keep practising", "Return to the modules, run the demos again, and retake the quiz — every attempt is reshuffled."


def submit_quiz(payload):
    attempt_id = payload.get("attempt_id")
    bank = load_bank()

    with _lock:
        attempt = _get_attempt(attempt_id)
        if attempt["submitted"] and attempt["result"] is not None:
            return attempt["result"]
        total = len(attempt["question_ids"])
        if len(attempt["answers"]) < total:
            remaining = total - len(attempt["answers"])
            raise APIError(
                f"You still have {remaining} unanswered question{'s' if remaining != 1 else ''}. "
                "Answer every question before submitting.",
                status_code=409,
                code="ATTEMPT_INCOMPLETE",
                details={"remaining": remaining, "answered": len(attempt["answers"]), "total": total},
            )

        review = []
        topic_stats = OrderedDict()
        correct_count = 0
        for question_id in attempt["question_ids"]:
            question = _bank_by_id[question_id]
            selected = int(attempt["answers"][question_id])
            is_correct = bool(attempt["correct_flags"][question_id])
            correct_index = int(question["answer"])
            if is_correct:
                correct_count += 1
            topic = question["topic"]
            stats = topic_stats.setdefault(
                topic, {"topic": topic, "label": TOPIC_LABELS.get(topic, topic), "correct": 0, "total": 0}
            )
            stats["total"] += 1
            stats["correct"] += int(is_correct)
            review.append(
                {
                    "id": question_id,
                    "topic": topic,
                    "topic_label": TOPIC_LABELS.get(topic, topic),
                    "type": question["type"],
                    "type_label": TYPE_LABELS.get(question["type"], question["type"]),
                    "prompt": question["prompt"],
                    "options": list(question["options"]),
                    "selected": selected,
                    "selected_answer": question["options"][selected],
                    "correct_index": correct_index,
                    "correct_answer": question["options"][correct_index],
                    "is_correct": is_correct,
                    "explanation": question["explanation"],
                }
            )

        percentage = safe_round((correct_count / total) * 100, 1)
        grade, grade_message = _grade(percentage)
        incorrect_count = total - correct_count

        previous_best = session.get(SESSION_QUIZ_BEST_KEY)
        is_new_best = (
            previous_best is None
            or percentage > float(previous_best.get("percentage", 0.0))
            or (percentage == float(previous_best.get("percentage", 0.0)) and correct_count > int(previous_best.get("score", 0)))
        )
        timestamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
        best_record = (
            {"score": correct_count, "total": total, "percentage": percentage, "grade": grade, "at": timestamp}
            if is_new_best
            else previous_best
        )
        session[SESSION_QUIZ_BEST_KEY] = best_record
        attempts_count = int(session.get(SESSION_QUIZ_ATTEMPTS_KEY, 0)) + 1
        session[SESSION_QUIZ_ATTEMPTS_KEY] = attempts_count

        result = {
            "attempt_id": attempt_id,
            "score": correct_count,
            "total": total,
            "percentage": percentage,
            "correct_count": correct_count,
            "incorrect_count": incorrect_count,
            "grade": grade,
            "grade_message": grade_message,
            "passed": percentage >= 60,
            "is_new_best": bool(is_new_best),
            "best": best_record,
            "attempts": attempts_count,
            "topic_breakdown": list(topic_stats.values()),
            "review": review,
            "completed_at": timestamp,
            "message": (
                f"You scored {correct_count} out of {total} ({percentage}%). {grade_message}"
            ),
        }
        attempt["submitted"] = True
        attempt["result"] = result
        return result


@bp.get("/quiz")
def quiz_meta_api():
    bank = load_bank()
    topics = _topic_list(bank)
    return ok(
        {
            "quiz_size": QUIZ_SIZE,
            "bank_size": len(bank),
            "topics": [{"id": topic, "label": TOPIC_LABELS[topic]} for topic in topics],
            "type_labels": TYPE_LABELS,
            "randomised": True,
        }
    )


@bp.post("/quiz")
def quiz_api():
    payload = get_payload()
    action = str(payload.get("action", "start")).strip().lower()
    if action == "start":
        return ok(start_quiz(payload))
    if action == "answer":
        return ok(answer_question(payload))
    if action == "submit":
        return ok(submit_quiz(payload))
    raise ValidationError("Unknown action for /api/quiz. Use 'start', 'answer' or 'submit'.")
