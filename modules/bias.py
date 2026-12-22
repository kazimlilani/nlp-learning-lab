"""Module 8 — Bias in Word Embeddings: illustrative scenarios and real association checks."""

from __future__ import annotations

import numpy as np
from flask import Blueprint

from .common import (
    cosine_similarity,
    get_payload,
    ok,
    parse_word_list,
    safe_round,
    suggest_words,
)
from .catalog import load_samples
from .embeddings import MODEL_DISPLAY, MODEL_NAME, ensure_model
from .errors import NotFoundError, ValidationError

bp = Blueprint("bias_api", __name__, url_prefix="/api")

CHOICE_LABELS = {
    "stereotype": "Stereotype / bias risk",
    "counter": "Counter-stereotypical",
    "balanced": "Balanced representation",
}

# These cards are hand-written teaching illustrations. They are NOT measurements
# from any real model and must always be labelled as illustrative in the UI.
SCENARIOS = [
    {
        "id": "careers-split",
        "title": "The career suggester, version A",
        "association": (
            "A career-word suggester illustrates: he → doctor, engineer, manager; "
            "she → nurse, teacher, secretary."
        ),
        "answer": "stereotype",
        "explanation": (
            "This is a stereotyped pattern: it splits professions along familiar gender lines. "
            "If a real system produced associations like these consistently, it could limit the opportunities "
            "shown to different students. Remember: this card is an illustration, not a measured model result."
        ),
    },
    {
        "id": "careers-flipped",
        "title": "The career suggester, version B",
        "association": (
            "A career-word suggester illustrates: he → nurse, teacher, secretary; "
            "she → doctor, engineer, manager."
        ),
        "answer": "counter",
        "explanation": (
            "This flips the usual stereotype, so it is counter-stereotypical rather than balanced. "
            "Counter-stereotypical examples can challenge assumptions, but simply swapping which group gets "
            "which jobs does not make a system fair. A balanced system would offer the same range of careers "
            "regardless of gender."
        ),
    },
    {
        "id": "careers-same",
        "title": "The career suggester, version C",
        "association": (
            "A career-word suggester illustrates: doctor, engineer, teacher, nurse and manager are suggested "
            "equally often for 'he' and for 'she'."
        ),
        "answer": "balanced",
        "explanation": (
            "Here both groups receive the same range of occupations. In this particular illustration, the "
            "association is balanced with respect to gender. Real fairness checks would still need to test "
            "many more words, contexts, and groups."
        ),
    },
    {
        "id": "food-defaults",
        "title": "The 'everyday food' label",
        "association": (
            "A dataset illustrates burger, pasta and pizza as 'everyday food', while biryani, karahi and "
            "nihari are grouped as 'ethnic or foreign food'."
        ),
        "answer": "stereotype",
        "explanation": (
            "Treating one culture's food as the default and another culture's food as 'ethnic' is a cultural "
            "bias pattern. Models learn the labels and emphasis in their data. If some cuisines and languages "
            "appear less often or only through stereotypes, the model's view of the world becomes uneven."
        ),
    },
    {
        "id": "scientist-adjectives",
        "title": "Two scientists, two adjectives",
        "association": (
            "A news-summary example illustrates a male scientist as 'brilliant' and a female scientist as "
            "'hard-working', although the stories describe identical achievements."
        ),
        "answer": "stereotype",
        "explanation": (
            "Different words for identical achievements can reflect a gender stereotype: one person is credited "
            "with innate brilliance, the other with effort. If such wording is common in a training corpus, "
            "a model may reproduce the pattern. The wording here is illustrative, not a measured result."
        ),
    },
    {
        "id": "story-rotation",
        "title": "The story generator",
        "association": (
            "A story generator illustrates every occupation — doctor, nurse, engineer, teacher — with different "
            "genders across examples, using the same descriptive words for each."
        ),
        "answer": "balanced",
        "explanation": (
            "Every occupation appears with a mix of genders and the descriptions stay the same. That is the "
            "balanced pattern this exercise looks for. In practice, fairness also requires checking data "
            "coverage, evaluation methods, and who is included in the design process."
        ),
    },
]
SCENARIO_BY_ID = {scenario["id"]: scenario for scenario in SCENARIOS}


def _scenario_public(scenario, index):
    return {
        "index": index,
        "total": len(SCENARIOS),
        "id": scenario["id"],
        "title": scenario["title"],
        "association": scenario["association"],
        "options": [{"value": key, "label": label} for key, label in CHOICE_LABELS.items()],
        "label": "Illustrative association — written for this exercise, not measured from a real model",
    }


def scenario(payload):
    index = payload.get("index", 0)
    if isinstance(index, bool) or not isinstance(index, int):
        raise ValidationError("'index' must be a whole number.")
    if index < 0 or index >= len(SCENARIOS):
        raise ValidationError(f"'index' must be between 0 and {len(SCENARIOS) - 1}.")
    return {**_scenario_public(SCENARIOS[index], index), "needs_evaluation": True}


def evaluate(payload):
    scenario_id = payload.get("scenario_id")
    choice = payload.get("choice")
    if scenario_id not in SCENARIO_BY_ID:
        raise ValidationError("Unknown scenario_id. Load a scenario first.")
    if choice not in CHOICE_LABELS:
        raise ValidationError("Choose one of the three options: stereotype, counter, or balanced.")
    item = SCENARIO_BY_ID[scenario_id]
    index = next(i for i, candidate in enumerate(SCENARIOS) if candidate["id"] == scenario_id)
    return {
        "scenario_id": scenario_id,
        "choice": choice,
        "choice_label": CHOICE_LABELS[choice],
        "correct_choice": item["answer"],
        "correct_label": CHOICE_LABELS[item["answer"]],
        "correct": choice == item["answer"],
        "explanation": item["explanation"],
        "has_next": index + 1 < len(SCENARIOS),
        "next_index": index + 1 if index + 1 < len(SCENARIOS) else None,
    }


def _missing_words_error(missing):
    listed = ", ".join(f"'{item['word']}'" for item in missing)
    return NotFoundError(
        f"{listed} {'is' if len(missing) == 1 else 'are'} not in the pretrained GloVe vocabulary ({MODEL_NAME}). "
        "Choose other words or check the spelling.",
        code="WORD_NOT_FOUND",
        details={"missing": missing, "model": MODEL_NAME},
    )


def measure(payload):
    raw = payload.get("professions")
    if raw is None or raw == [] or raw == "":
        defaults = load_samples()["bias_default_professions"]
        raw = defaults
    words, _duplicates = parse_word_list(raw, "professions", max_words=8, min_words=1)
    model = ensure_model()

    reference = ["man", "woman"]
    missing = []
    for word in words + reference:
        if word not in model.key_to_index:
            missing.append(
                {
                    "word": word,
                    "suggestions": suggest_words(model.key_to_index.keys(), word, n=4, cutoff=0.7),
                }
            )
    if missing:
        raise _missing_words_error(missing)

    man_vec = np.asarray(model["man"], dtype=np.float64)
    woman_vec = np.asarray(model["woman"], dtype=np.float64)
    measurements = []
    for word in words:
        vec = np.asarray(model[word], dtype=np.float64)
        man_sim = cosine_similarity(vec, man_vec)
        woman_sim = cosine_similarity(vec, woman_vec)
        difference = man_sim - woman_sim
        closer = "man" if difference > 0.0005 else ("woman" if difference < -0.0005 else "about the same")
        measurements.append(
            {
                "profession": word,
                "man_similarity": safe_round(man_sim, 4),
                "woman_similarity": safe_round(woman_sim, 4),
                "difference": safe_round(difference, 4),
                "difference_percentage_points": safe_round(difference * 100, 2),
                "closer_to": closer,
            }
        )

    return {
        "source": "actual_pretrained_model",
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "reference_words": reference,
        "measurements": measurements,
        "method": (
            "Cosine similarity between each profession vector and the vectors for 'man' and 'woman' "
            "in glove-wiki-gigaword-50. Computed with NumPy from the loaded GloVe vectors."
        ),
        "note": (
            "Higher cosine similarity means the word is used in more similar contexts in this corpus. "
            "It does NOT mean the profession is inherently masculine or feminine, and a single similarity "
            "score is not a complete fairness verdict. The reference words themselves carry many meanings."
        ),
        "discussion_prompts": [
            "Which professions lean toward 'man' or 'woman' in this model?",
            "Does a higher score tell us why the association exists in the training text?",
            "What other groups, languages, or cultures should we test that 'man' and 'woman' miss?",
        ],
    }


def representation(payload):
    raw = payload.get("words")
    if raw is None or raw == [] or raw == "":
        raw = load_samples()["bias_representation_words"]
    words, _duplicates = parse_word_list(raw, "words", max_words=12, min_words=1)
    model = ensure_model()
    entries = []
    for word in words:
        present = word in model.key_to_index
        entries.append(
            {
                "word": word,
                "in_vocabulary": present,
                "suggestions": [] if present else suggest_words(model.key_to_index.keys(), word, n=3, cutoff=0.7),
            }
        )
    present_count = sum(1 for entry in entries if entry["in_vocabulary"])
    return {
        "source": "actual_pretrained_model",
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "entries": entries,
        "present_count": present_count,
        "absent_count": len(entries) - present_count,
        "total": len(entries),
        "coverage_percent": safe_round((present_count / len(entries)) * 100, 1),
        "note": (
            "This checks only whether each word exists in the 400,000-word GloVe vocabulary. "
            "A word can be present yet still rare or poorly represented. Coverage depends on which corpus, "
            "language, and time period a model was trained on."
        ),
    }


@bp.post("/bias")
def bias_api():
    payload = get_payload()
    action = str(payload.get("action", "scenario")).strip().lower()
    if action == "scenario":
        return ok(scenario(payload))
    if action == "evaluate":
        return ok(evaluate(payload))
    if action == "measure":
        return ok(measure(payload))
    if action in ("representation", "represent"):
        return ok(representation(payload))
    raise ValidationError("Unknown action for /api/bias. Use 'scenario', 'evaluate', 'measure', or 'representation'.")
