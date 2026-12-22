"""Module 7 — Analogy Reasoning with real pretrained GloVe vectors."""

from __future__ import annotations

from flask import Blueprint

from .common import get_payload, ok, safe_round, single_word, suggest_words
from .embeddings import MODEL_DISPLAY, MODEL_NAME, ensure_model
from .errors import NotFoundError

bp = Blueprint("analogy_api", __name__, url_prefix="/api")

TOP_K = 5


def _missing_error(model, missing):
    names = ", ".join(f"'{item['word']}'" for item in missing)
    return NotFoundError(
        f"{names} {'is' if len(missing) == 1 else 'are'} not in the pretrained GloVe vocabulary ({MODEL_NAME}). "
        "Check the spelling or try singular, common words.",
        code="WORD_NOT_FOUND",
        details={
            "missing": missing,
            "model": MODEL_NAME,
        },
    )


@bp.post("/analogy")
def analogy_api():
    payload = get_payload()
    positive1 = single_word(payload.get("positive1"), "positive1")
    positive2 = single_word(payload.get("positive2"), "positive2")
    negative = single_word(payload.get("negative"), "negative")

    model = ensure_model()
    inputs = [("positive1", positive1), ("positive2", positive2), ("negative", negative)]
    missing = []
    for field, word in inputs:
        if word not in model.key_to_index:
            missing.append(
                {
                    "field": field,
                    "word": word,
                    "suggestions": suggest_words(model.key_to_index.keys(), word, n=5, cutoff=0.7),
                }
            )
    if missing:
        raise _missing_error(model, missing)

    excluded = {positive1, positive2, negative}
    raw_neighbors = model.most_similar(positive=[positive1, positive2], negative=[negative], topn=TOP_K + len(excluded) + 4)
    filtered = [(word, float(score)) for word, score in raw_neighbors if word not in excluded][:TOP_K]

    results = [
        {
            "rank": rank,
            "word": word,
            "similarity": safe_round(score, 4),
            "similarity_percent": safe_round(max(0.0, score) * 100, 1),
        }
        for rank, (word, score) in enumerate(filtered, start=1)
    ]

    gap = None
    if len(filtered) >= 2:
        gap = safe_round(filtered[0][1] - filtered[1][1], 4)

    formula = f"{positive1} + {positive2} − {negative}"
    return ok({
        "positive1": positive1,
        "positive2": positive2,
        "negative": negative,
        "formula": formula,
        "expected_style": f"{positive1} − {negative} + {positive2} ≈ ?",
        "top_k": TOP_K,
        "results": results,
        "top_word": results[0]["word"] if results else None,
        "top_similarity": results[0]["similarity"] if results else None,
        "gap_to_runner_up": gap,
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "source": "actual_pretrained_model",
        "dimensions": int(model.vector_size),
        "vocab_size": len(model.index_to_key),
        "excluded_inputs": sorted(excluded),
        "note": (
            "Analogy results are approximate and depend on the training corpus. "
            "Gensim adds the two positive vectors, subtracts the negative vector, and ranks words by cosine "
            "similarity to the combined vector. A high score does not prove that the model understands the relationship."
        ),
    })
