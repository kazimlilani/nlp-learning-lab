"""Pretrained GloVe embeddings: thread-safe lazy loading, caching and word lookup."""

from __future__ import annotations

import os
import threading
import time
from datetime import datetime, timezone

import numpy as np
from flask import Blueprint

from .catalog import BASE_DIR
from .common import get_payload, ok, single_word, suggest_words, rounded
from .errors import ModelUnavailableError, NotFoundError, ValidationError

MODEL_NAME = "glove-wiki-gigaword-50"
MODEL_DISPLAY = "GloVe · glove-wiki-gigaword-50"
MODEL_VECTOR_SIZE = 50
MODEL_VOCAB_SIZE = 400_000
MODEL_CORPUS = "Wikipedia (2014) + Gigaword 5"
CACHE_DIR = BASE_DIR / "instance" / "model_cache"
CACHE_FILE = CACHE_DIR / f"{MODEL_NAME}.kv"
VECTORS_FILE = CACHE_DIR / f"{MODEL_NAME}.kv.vectors.npy"

_lock = threading.RLock()
_model = None
_state = "not_loaded"  # not_loaded | loading | loaded | error
_error = None
_error_details = {}
_loaded_at = None
_load_seconds = None
_source = None
_load_started_at = None


def cache_ready():
    return CACHE_FILE.exists() and VECTORS_FILE.exists()


def model_status():
    """Return a snapshot of the model loader without blocking on a load."""
    return {
        "model": MODEL_NAME,
        "display_name": MODEL_DISPLAY,
        "state": _state,
        "loaded": _model is not None,
        "loading": _state == "loading",
        "vector_size": MODEL_VECTOR_SIZE,
        "vocab_size": MODEL_VOCAB_SIZE,
        "corpus": MODEL_CORPUS,
        "cache_ready": cache_ready(),
        "cache_location": f"instance/model_cache/{MODEL_NAME}.kv",
        "source": _source,
        "loaded_at": _loaded_at,
        "load_seconds": round(_load_seconds, 2) if _load_seconds is not None else None,
        "error": _error,
        "load_started_at": _load_started_at,
    }


def _utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _load_from_disk_or_download():
    """Prefer a fast local KeyedVectors cache; otherwise load via gensim.downloader."""
    from gensim.models import KeyedVectors

    if cache_ready():
        try:
            loaded = KeyedVectors.load(str(CACHE_FILE), mmap="r")
            return loaded, "local cache (mmap)"
        except Exception as exc:
            # A half-written cache should never block the lab: fall back to Gensim data.
            print(f"[nlp-lab] Local model cache could not be read ({type(exc).__name__}); loading from Gensim data instead.")

    try:
        import gensim.downloader as api
    except Exception as exc:  # pragma: no cover - import failure is environment specific
        raise RuntimeError(f"gensim.downloader is unavailable: {exc}") from exc

    loaded = api.load(MODEL_NAME)
    source = "gensim.downloader (downloaded)"
    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        loaded.save(str(CACHE_FILE))
        source = "gensim.downloader + saved local cache"
    except Exception as exc:  # Saving the cache is an optimisation, not a requirement.
        print(f"[nlp-lab] Could not save local model cache: {exc}")
    return loaded, source


def ensure_model():
    """Load the pretrained GloVe model once and reuse it for every request."""
    global _model, _state, _error, _error_details, _loaded_at, _load_seconds, _source, _load_started_at

    if _model is not None:
        return _model

    with _lock:
        if _model is not None:
            return _model
        _state = "loading"
        _error = None
        _error_details = {}
        _load_started_at = _utc_now()
        started = time.perf_counter()
        try:
            loaded, source = _load_from_disk_or_download()
            if not hasattr(loaded, "most_similar") or not hasattr(loaded, "key_to_index"):
                raise RuntimeError("The loaded object is not a usable KeyedVectors model.")
            _model = loaded
            _source = source
            _load_seconds = time.perf_counter() - started
            _loaded_at = _utc_now()
            _state = "loaded"
            print(
                f"[nlp-lab] Loaded {MODEL_NAME} ({len(loaded.index_to_key):,} words, "
                f"{loaded.vector_size} dimensions) from {source} in {_load_seconds:.1f}s"
            )
            return _model
        except Exception as exc:
            _state = "error"
            _error = f"{type(exc).__name__}: {str(exc)[:220]}"
            _load_seconds = time.perf_counter() - started
            _error_details = {
                "model": MODEL_NAME,
                "hint": (
                    "The first use needs the 66 MB model in the local gensim-data cache, or a working "
                    "internet connection. Run `python download_assets.py` in the project folder, then try again."
                ),
                "original_error": _error,
            }
            message = (
                f"Could not load the pretrained embedding model ({MODEL_NAME}). "
                "If this is the first run, check your internet connection or run `python download_assets.py`. "
                f"Technical detail: {_error}"
            )
            raise ModelUnavailableError(message, details=_error_details) from exc


def start_background_warmup():
    """Kick off a one-time background load so early modules feel instant later."""
    if _model is not None or _state == "loading":
        return None
    if os.environ.get("NLP_LAB_PRELOAD", "1") == "0":
        return None

    def _warm():
        try:
            ensure_model()
        except Exception as exc:  # pragma: no cover - background best effort
            print(f"[nlp-lab] Background model warm-up skipped: {exc}")

    thread = threading.Thread(target=_warm, name="glove-warmup", daemon=True)
    thread.start()
    return thread


def is_model_loading():
    return _state == "loading"


def require_word(model, word, field_name="word"):
    """Validate that a word exists in the loaded vocabulary."""
    if word not in model.key_to_index:
        suggestions = suggest_words(model.key_to_index.keys(), word, n=5, cutoff=0.7)
        message = (
            f"'{word}' is not in the pretrained GloVe vocabulary ({MODEL_NAME}). "
            "Check the spelling, try the singular form, or pick another word."
        )
        raise NotFoundError(
            message,
            code="WORD_NOT_FOUND",
            details={"word": word, "field": field_name, "suggestions": suggestions, "model": MODEL_NAME},
        )


# ---------------------------------------------------------------------------
# Educational, hand-crafted 2D vectors (explicitly NOT trained embeddings)
# ---------------------------------------------------------------------------
ILLUSTRATIVE_VECTORS = [
    {"word": "man", "x": 1.0, "y": 2.0, "group": "royalty"},
    {"word": "woman", "x": 3.0, "y": 2.0, "group": "royalty"},
    {"word": "king", "x": 1.0, "y": 4.5, "group": "royalty"},
    {"word": "queen", "x": 3.0, "y": 4.5, "group": "royalty"},
    {"word": "prince", "x": 1.4, "y": 3.6, "group": "royalty"},
    {"word": "princess", "x": 2.6, "y": 3.6, "group": "royalty"},
]

ILLUSTRATIVE_NOTE = (
    "These six 2D coordinates were chosen by a teacher to make the geometry visible. "
    "They were NOT trained on a corpus and they are NOT GloVe vectors. Real embeddings "
    "are learned from data and live in many more dimensions."
)


def illustrative_payload():
    by_word = {item["word"]: (item["x"], item["y"]) for item in ILLUSTRATIVE_VECTORS}
    king, woman, man = by_word["king"], by_word["woman"], by_word["man"]
    computed = (
        round(king[0] - man[0] + woman[0], 4),
        round(king[1] - man[1] + woman[1], 4),
    )
    return {
        "mode": "illustrative",
        "source": "educational_example",
        "label": "Hand-crafted 2D educational example",
        "note": ILLUSTRATIVE_NOTE,
        "axes": {
            "x": "Dimension 1 (hand-chosen)",
            "y": "Dimension 2 (hand-chosen)",
        },
        "vectors": ILLUSTRATIVE_VECTORS,
        "relation": {
            "label": "king − man + woman = queen",
            "positive": ["king", "woman"],
            "negative": ["man"],
            "computed": list(computed),
            "matched_word": "queen",
            "matches": computed == by_word["queen"],
        },
    }


def lookup_word(model, word):
    """Return an inspectable summary of a real pretrained embedding."""
    require_word(model, word)
    vector = np.asarray(model[word], dtype=np.float64)
    neighbors = model.most_similar(word, topn=8)
    return {
        "mode": "pretrained",
        "source": "actual_pretrained_model",
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "corpus": MODEL_CORPUS,
        "word": word,
        "dimensions": int(model.vector_size),
        "norm": round(float(np.linalg.norm(vector)), 4),
        "preview_dimensions": 10,
        "preview": rounded(vector[:10], 4),
        "vector": rounded(vector, 4),
        "neighbors": [
            {"word": neighbor, "similarity": round(float(score), 4)}
            for neighbor, score in neighbors
        ],
        "vocab_size": len(model.index_to_key),
        "note": (
            "Measured from the real pretrained GloVe model. Each number is one learned dimension; "
            "the dimensions do not have fixed human-readable names."
        ),
    }


bp = Blueprint("embeddings_api", __name__, url_prefix="/api")


@bp.post("/embeddings")
def embeddings_api():
    payload = get_payload()
    action = payload.get("action", "illustrative")
    if action == "illustrative":
        return ok(illustrative_payload())
    if action == "lookup":
        word = single_word(payload.get("word"), "word")
        model = ensure_model()
        return ok(lookup_word(model, word))
    raise ValidationError("Unknown action for /api/embeddings. Use 'illustrative' or 'lookup'.")


@bp.get("/model/status")
def model_status_api():
    return ok(model_status())


@bp.post("/model/load")
def model_load_api():
    started = time.perf_counter()
    model = ensure_model()
    status = model_status()
    return ok(
        {
            **status,
            "message": (
                f"Loaded {MODEL_NAME} with {len(model.index_to_key):,} words and "
                f"{model.vector_size} dimensions in {time.perf_counter() - started:.1f}s."
            ),
        }
    )
