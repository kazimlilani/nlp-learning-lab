"""Module 6 — GloVe: co-occurrence matrix intuition plus real pretrained similarity."""

from __future__ import annotations

from collections import Counter

import numpy as np
from flask import Blueprint

from .common import (
    STOPWORDS,
    cosine_similarity,
    get_payload,
    ok,
    parse_int,
    parse_sentences,
    parse_word_list,
    safe_round,
    tokenize,
)
from .embeddings import MODEL_CORPUS, MODEL_DISPLAY, MODEL_NAME, ensure_model, require_word
from .errors import NotFoundError, ValidationError

bp = Blueprint("glove_api", __name__, url_prefix="/api")

MAX_VOCAB = 35


def _parse_ignore_stopwords(payload):
    value = payload.get("ignore_stopwords", False)
    if not isinstance(value, bool):
        raise ValidationError("'ignore_stopwords' must be true or false.")
    return value


def cooccurrence(payload):
    raw = payload.get("sentences", payload.get("text"))
    if raw is None:
        raise ValidationError("Please enter sentences in the 'sentences' field.")
    sentences = parse_sentences(raw, "sentences", min_items=1, max_items=20, max_chars=500)
    window = parse_int(payload.get("window"), "window", 2, 1, 5)
    ignore_stopwords = _parse_ignore_stopwords(payload)

    tokenized_sentences = []
    for sentence in sentences:
        tokens = tokenize(sentence)
        if ignore_stopwords:
            tokens = [token for token in tokens if token not in STOPWORDS and len(token) > 1]
        if tokens:
            tokenized_sentences.append(tokens)

    vocab = []
    seen = set()
    for tokens in tokenized_sentences:
        for token in tokens:
            if token not in seen:
                seen.add(token)
                vocab.append(token)
    if len(vocab) < 2:
        raise ValidationError(
            "At least two different words are needed to build a co-occurrence matrix. "
            "Add more words or turn off the stop-word filter."
        )
    if len(vocab) > MAX_VOCAB:
        raise ValidationError(
            f"Your sentences contain {len(vocab)} unique words. This classroom matrix is limited to {MAX_VOCAB} "
            "words so it stays readable — use shorter sentences, fewer lines, or ignore stop words."
        )

    index = {word: i for i, word in enumerate(vocab)}
    size = len(vocab)
    matrix = np.zeros((size, size), dtype=int)
    word_counts = Counter()
    for tokens in tokenized_sentences:
        for i, token in enumerate(tokens):
            word_counts[token] += 1
        for i, token in enumerate(tokens):
            start = max(0, i - window)
            end = min(len(tokens), i + window + 1)
            for j in range(start, end):
                if i == j:
                    continue
                matrix[index[token], index[tokens[j]]] += 1

    total_ordered = int(matrix.sum())
    nonzero = int(np.count_nonzero(matrix))
    rows = [
        {
            "index": i,
            "word": word,
            "count": int(word_counts[word]),
            "row_total": int(matrix[i].sum()),
        }
        for i, word in enumerate(vocab)
    ]

    pairs = []
    for i in range(size):
        for j in range(i + 1, size):
            count = int(matrix[i, j])
            if count > 0:
                pairs.append({"a": vocab[i], "b": vocab[j], "count": count})
    pairs.sort(key=lambda item: (-item["count"], item["a"], item["b"]))

    similar_rows = []
    for i in range(size):
        for j in range(i + 1, size):
            similarity = cosine_similarity(matrix[i], matrix[j])
            if similarity > 0:
                similar_rows.append(
                    {
                        "a": vocab[i],
                        "b": vocab[j],
                        "similarity": safe_round(similarity, 4),
                        "shared_contexts": [
                            {"word": vocab[k], "a_count": int(matrix[i, k]), "b_count": int(matrix[j, k])}
                            for k in range(size)
                            if matrix[i, k] > 0 and matrix[j, k] > 0
                        ],
                        "direct_cooccurrence": int(matrix[i, j]),
                    }
                )
    similar_rows.sort(key=lambda item: (-item["similarity"], item["a"], item["b"]))

    return {
        "mode": "count_matrix",
        "source": "classroom_count_matrix",
        "sentences": sentences,
        "tokenized_sentences": tokenized_sentences,
        "window": window,
        "ignore_stopwords": ignore_stopwords,
        "vocabulary_size": size,
        "vocabulary": rows,
        "vocab": vocab,
        "matrix": matrix.astype(int).tolist(),
        "shape": {"rows": size, "columns": size},
        "total_words": int(sum(word_counts.values())),
        "total_cooccurrences": total_ordered,
        "nonzero_cells": nonzero,
        "total_cells": int(size * size),
        "density_percent": safe_round((nonzero / (size * size)) * 100, 2),
        "top_pairs": pairs[:10],
        "similar_rows": similar_rows[:8],
        "explanation": (
            f"Within a window of {window} word(s) on each side, these sentences contain "
            f"{total_ordered} ordered neighbour counts across {size} unique words. "
            "The matrix is symmetric because every neighbour pair is counted in both directions."
        ),
        "note": (
            "This is a basic co-occurrence count matrix built from your sentences — it is NOT a trained "
            "GloVe embedding. Real GloVe learns dense vectors by fitting weighted log co-occurrence statistics "
            "over a very large corpus. Use the pretrained panel below to inspect real GloVe vectors."
        ),
    }


def pretrained(payload):
    if "words" not in payload:
        raise ValidationError("Please enter between 2 and 8 words to compare in pretrained GloVe.")
    words, _duplicates = parse_word_list(payload.get("words"), "words", max_words=8, min_words=2)
    model = ensure_model()

    missing = [word for word in words if word not in model.key_to_index]
    if missing:
        from .common import suggest_words

        details = {
            "missing": missing,
            "suggestions": {word: suggest_words(model.key_to_index.keys(), word, n=4, cutoff=0.7) for word in missing},
        }
        listed = ", ".join(f"'{word}'" for word in missing)
        raise NotFoundError(
            f"{listed} {'is' if len(missing) == 1 else 'are'} not in the pretrained GloVe vocabulary ({MODEL_NAME}). "
            "Check the spelling or try a different set of words.",
            code="WORD_NOT_FOUND",
            details=details,
        )

    vectors = [np.asarray(model[word], dtype=np.float64) for word in words]
    size = len(words)
    matrix = [[1.0 if i == j else 0.0 for j in range(size)] for i in range(size)]
    pairs = []
    for i in range(size):
        for j in range(i + 1, size):
            score = cosine_similarity(vectors[i], vectors[j])
            matrix[i][j] = round(score, 4)
            matrix[j][i] = round(score, 4)
            pairs.append({"a": words[i], "b": words[j], "similarity": round(score, 4)})
    pairs.sort(key=lambda item: -item["similarity"])
    return {
        "mode": "pretrained",
        "source": "actual_pretrained_model",
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "corpus": MODEL_CORPUS,
        "words": words,
        "dimensions": int(model.vector_size),
        "vocab_size": len(model.index_to_key),
        "matrix": matrix,
        "pairs": pairs,
        "note": (
            "These are real cosine similarities between pretrained GloVe vectors. "
            "They are measured from the model, not typed in by hand."
        ),
    }


@bp.post("/glove")
def glove_api():
    payload = get_payload()
    action = str(payload.get("action", "cooccurrence")).strip().lower()
    if action in ("cooccurrence", "matrix", "count"):
        return ok(cooccurrence(payload))
    if action == "pretrained":
        return ok(pretrained(payload))
    raise ValidationError("Unknown action for /api/glove. Use 'cooccurrence' or 'pretrained'.")
