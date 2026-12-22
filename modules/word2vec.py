"""Module 5 — Word2Vec: CBOW and Skip-Gram explanations plus an in-request Gensim demo."""

from __future__ import annotations

import threading
import time
import uuid
import zlib
from collections import Counter, OrderedDict

import numpy as np
from flask import Blueprint
from gensim.models import Word2Vec

from .common import (
    cosine_similarity,
    get_payload,
    normalize_word,
    ok,
    parse_int,
    parse_sentences,
    rounded,
    safe_round,
    single_word,
    suggest_words,
    tokenize,
)
from .errors import NotFoundError, ValidationError

bp = Blueprint("word2vec_api", __name__, url_prefix="/api")

MAX_CACHED_MODELS = 12
_models = OrderedDict()
_models_lock = threading.Lock()

ARCHITECTURES = {
    "cbow": {"id": "cbow", "label": "CBOW", "full_name": "Continuous Bag of Words", "sg": 0},
    "skipgram": {"id": "skipgram", "label": "Skip-Gram", "full_name": "Skip-Gram", "sg": 1},
}


def _stable_hash(value):
    """Deterministic per-word hash so repeated demos give comparable results."""
    return zlib.crc32(str(value).encode("utf-8"))


def _architecture(value):
    key = str(value or "skipgram").strip().lower().replace("-", "").replace("_", "").replace(" ", "")
    if key in ("cbow", "continuousbagofwords"):
        return ARCHITECTURES["cbow"]
    if key in ("skipgram", "sg", "skipgrammodel"):
        return ARCHITECTURES["skipgram"]
    raise ValidationError("Architecture must be 'cbow' or 'skipgram'.")


def _explore(model, meta, word, compare_word=None):
    wv = model.wv
    if word not in wv.key_to_index:
        suggestions = suggest_words(wv.key_to_index.keys(), word, n=5, cutoff=0.65)
        raise NotFoundError(
            f"'{word}' is not in this trained model's vocabulary. Try one of the words shown in the vocabulary list.",
            code="WORD_NOT_FOUND",
            details={"word": word, "suggestions": suggestions, "vocabulary": list(wv.index_to_key[:25])},
        )

    vector = np.asarray(wv[word], dtype=np.float64)
    topn = min(8, max(0, len(wv.index_to_key) - 1))
    neighbors = [
        {"word": neighbor, "similarity": rounded([score], 4)[0]}
        for neighbor, score in wv.most_similar(word, topn=topn)
    ]
    result = {
        "model_id": meta["model_id"],
        "architecture": meta["architecture"],
        "architecture_label": meta["architecture_label"],
        "word": word,
        "dimensions": int(wv.vector_size),
        "norm": safe_round(float(np.linalg.norm(vector)), 4),
        "vector_preview": rounded(vector[:10], 4),
        "preview_dimensions": min(10, int(wv.vector_size)),
        "neighbors": neighbors,
        "compare": None,
    }

    if compare_word:
        if compare_word == word:
            raise ValidationError("Choose a different second word to compare.")
        if compare_word not in wv.key_to_index:
            suggestions = suggest_words(wv.key_to_index.keys(), compare_word, n=5, cutoff=0.65)
            raise NotFoundError(
                f"'{compare_word}' is not in this trained model's vocabulary.",
                code="WORD_NOT_FOUND",
                details={"word": compare_word, "suggestions": suggestions},
            )
        other = np.asarray(wv[compare_word], dtype=np.float64)
        result["compare"] = {
            "word_a": word,
            "word_b": compare_word,
            "cosine_similarity": safe_round(cosine_similarity(vector, other), 4),
            "gensim_similarity": safe_round(float(wv.similarity(word, compare_word)), 4),
        }
    return result


def train(payload):
    if "corpus" not in payload and "text" not in payload and "sentences" not in payload:
        raise ValidationError("Please provide a training corpus in the 'corpus' field (one sentence per line).")
    raw = payload.get("corpus", payload.get("sentences", payload.get("text")))
    sentences = parse_sentences(raw, "corpus", min_items=3, max_items=80, max_chars=300)
    tokenized = [tokens for tokens in (tokenize(sentence) for sentence in sentences) if tokens]
    if len(tokenized) < 3:
        raise ValidationError("The corpus needs at least 3 lines that contain words.")

    total_tokens = sum(len(tokens) for tokens in tokenized)
    if total_tokens < 12:
        raise ValidationError(
            f"The corpus is too small ({total_tokens} words). Add a few more sentences so Word2Vec has context to learn from."
        )
    if total_tokens > 5000:
        raise ValidationError(
            f"The corpus has {total_tokens} words. Keep the classroom demo under 5000 words so training stays fast."
        )

    architecture = _architecture(payload.get("architecture"))
    vector_size = parse_int(payload.get("vector_size"), "vector_size", 40, 10, 100)
    window = parse_int(payload.get("window"), "window", 3, 1, 8)
    epochs = parse_int(payload.get("epochs"), "epochs", 150, 20, 400)

    counts = Counter(token for tokens in tokenized for token in tokens)
    if len(counts) < 3:
        raise ValidationError("The corpus needs at least 3 different words for Word2Vec training.")

    focus_raw = payload.get("focus_word")
    if focus_raw is None or str(focus_raw).strip() == "":
        focus_word = "doctor" if "doctor" in counts else counts.most_common(1)[0][0]
    else:
        focus_word = single_word(focus_raw, "focus_word")
        if focus_word not in counts:
            suggestions = suggest_words(counts.keys(), focus_word, n=5, cutoff=0.6)
            raise ValidationError(
                f"Focus word '{focus_word}' does not appear in the training corpus. "
                f"Pick one of the {len(counts)} words in the corpus vocabulary.",
                details={"suggestions": suggestions, "vocabulary": [word for word, _ in counts.most_common(20)]},
            )

    started = time.perf_counter()
    try:
        model = Word2Vec(
            sentences=tokenized,
            vector_size=vector_size,
            window=window,
            min_count=1,
            sg=architecture["sg"],
            negative=5,
            sample=0,
            epochs=epochs,
            workers=1,
            seed=42,
            hashfxn=_stable_hash,
            compute_loss=True,
        )
    except Exception as exc:
        raise ValidationError(f"Word2Vec training failed on this corpus: {exc}") from exc
    training_seconds = time.perf_counter() - started

    loss = None
    try:
        loss = safe_round(float(model.get_latest_training_loss()), 3)
    except Exception:
        loss = None

    model_id = uuid.uuid4().hex[:12]
    meta = {
        "model_id": model_id,
        "architecture": architecture["id"],
        "architecture_label": architecture["label"],
        "full_name": architecture["full_name"],
        "vector_size": vector_size,
        "window": window,
        "epochs": epochs,
        "total_tokens": total_tokens,
        "vocab_size": len(counts),
        "sentence_count": len(tokenized),
    }
    with _models_lock:
        _models[model_id] = (model, meta)
        while len(_models) > MAX_CACHED_MODELS:
            _models.popitem(last=False)

    focus = _explore(model, meta, focus_word)
    vocabulary = [
        {"word": word, "count": int(count)} for word, count in sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    ]
    return {
        **meta,
        "training_sentences": sentences,
        "tokenized_sentences": tokenized,
        "vocabulary": vocabulary,
        "top_vocabulary": vocabulary[:24],
        "loss": loss,
        "training_seconds": round(training_seconds, 3),
        "focus": focus,
        "settings": {
            "architecture": architecture["id"],
            "architecture_label": architecture["label"],
            "sg": architecture["sg"],
            "vector_size": vector_size,
            "window": window,
            "min_count": 1,
            "epochs": epochs,
            "workers": 1,
            "seed": 42,
            "negative": 5,
            "sample": 0,
        },
        "label": "Trained from scratch in this request on your classroom corpus",
        "training_note": (
            "This tiny model was trained just now with Gensim Word2Vec on the sentences above. "
            "With a small corpus, similarity scores are noisy and can be very high even for loosely related words. "
            "Real embeddings such as GloVe are trained on billions of words."
        ),
    }


def explore(payload):
    model_id = payload.get("model_id")
    if not isinstance(model_id, str) or not model_id:
        raise ValidationError("Provide the 'model_id' returned when you trained the model.")
    with _models_lock:
        entry = _models.get(model_id)
        if entry is not None:
            _models.move_to_end(model_id)
    if entry is None:
        raise NotFoundError(
            "That trained model is no longer available (the demo server keeps only the 12 most recent models). "
            "Train the corpus again to explore it.",
            code="MODEL_NOT_FOUND",
        )
    model, meta = entry
    word = single_word(payload.get("word"), "word")
    compare_raw = payload.get("compare_word")
    compare_word = None
    if compare_raw is not None and str(compare_raw).strip() != "":
        compare_word = single_word(compare_raw, "compare_word")
    focus = _explore(model, meta, word, compare_word)
    return {
        "model_id": model_id,
        "architecture": meta["architecture"],
        "architecture_label": meta["architecture_label"],
        "vocab_size": meta["vocab_size"],
        "focus": focus,
    }


@bp.post("/word2vec")
def word2vec_api():
    payload = get_payload()
    action = str(payload.get("action", "train")).strip().lower()
    if action == "train":
        return ok(train(payload))
    if action == "explore":
        return ok(explore(payload))
    raise ValidationError("Unknown action for /api/word2vec. Use 'train' or 'explore'.")
