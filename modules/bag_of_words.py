"""Module 2 — Bag of Words / Count Vectors using scikit-learn CountVectorizer."""

from __future__ import annotations

import numpy as np
import pandas as pd
from flask import Blueprint
from sklearn.feature_extraction.text import CountVectorizer

from .common import get_payload, ok, parse_sentences, safe_round
from .errors import ValidationError

bp = Blueprint("bag_of_words_api", __name__, url_prefix="/api")


def analyze(sentences):
    vectorizer = CountVectorizer(lowercase=True, token_pattern=r"(?u)\b([a-z]+)\b")
    try:
        sparse_matrix = vectorizer.fit_transform(sentences)
    except ValueError as exc:
        raise ValidationError(
            "No words were found. Enter sentences that contain letters (for example: 'I love Pakistan.')."
        ) from exc

    terms = [str(term) for term in vectorizer.get_feature_names_out()]
    matrix = sparse_matrix.toarray().astype(int)
    doc_count, vocab_size = matrix.shape
    total_cells = int(doc_count * vocab_size)
    nonzero_cells = int(np.count_nonzero(matrix))
    zero_cells = total_cells - nonzero_cells

    # Pandas keeps the count table tidy for word frequencies and document frequencies.
    frame = pd.DataFrame(matrix, columns=terms)
    document_frequency = (frame > 0).sum(axis=0).to_numpy()
    total_frequency = frame.sum(axis=0).to_numpy()

    vocabulary = [
        {
            "index": index,
            "term": term,
            "total_count": int(total_frequency[index]),
            "document_count": int(document_frequency[index]),
        }
        for index, term in enumerate(terms)
    ]

    vectors = []
    for row_index, sentence in enumerate(sentences):
        row = matrix[row_index]
        nonzero = [
            {"term": terms[col], "index": col, "count": int(row[col])}
            for col in range(vocab_size)
            if row[col] > 0
        ]
        token_count = int(row.sum())
        unique_terms = len(nonzero)
        density = (unique_terms / vocab_size) if vocab_size else 0.0
        vectors.append(
            {
                "sentence_index": row_index,
                "sentence": sentence,
                "counts": [int(value) for value in row],
                "non_zero": nonzero,
                "total_words": token_count,
                "unique_terms": unique_terms,
                "density": safe_round(density, 4),
                "density_percent": safe_round(density * 100, 2),
                "zero_entries": int(vocab_size - unique_terms),
                "sparse_notation": (
                    "{"
                    + ", ".join(f"{terms[item['index']]}: {item['count']}" for item in nonzero)
                    + "}"
                ),
            }
        )

    most_frequent = sorted(
        [
            {"term": term, "count": int(total_frequency[index]), "document_count": int(document_frequency[index])}
            for index, term in enumerate(terms)
        ],
        key=lambda item: (-item["count"], item["term"]),
    )

    sparsity = (zero_cells / total_cells) if total_cells else 0.0
    return {
        "sentences": sentences,
        "document_count": int(doc_count),
        "vocabulary_size": int(vocab_size),
        "vocabulary": vocabulary,
        "vocabulary_terms": terms,
        "matrix": matrix.tolist(),
        "matrix_shape": {"rows": int(doc_count), "columns": int(vocab_size)},
        "vectors": vectors,
        "total_tokens": int(matrix.sum()),
        "nonzero_cells": nonzero_cells,
        "zero_cells": int(zero_cells),
        "total_cells": total_cells,
        "sparsity": safe_round(sparsity, 4),
        "sparsity_percent": safe_round(sparsity * 100, 2),
        "density_percent": safe_round((nonzero_cells / total_cells) * 100, 2) if total_cells else 0.0,
        "average_words_per_sentence": safe_round(float(matrix.sum()) / doc_count, 2) if doc_count else 0.0,
        "most_frequent": most_frequent,
        "least_frequent": sorted(most_frequent, key=lambda item: (item["count"], item["term"]))[:5],
        "method": {
            "library": "scikit-learn",
            "class": "CountVectorizer",
            "lowercase": True,
            "token_pattern": r"(?u)\b([a-z]+)\b",
            "stop_words": None,
            "matrix_format": "scipy.sparse matrix (converted to a dense table for display)",
        },
        "explanation": (
            f"CountVectorizer found {vocab_size} unique terms across {doc_count} sentences. "
            f"Each sentence becomes a vector of {vocab_size} counts. Out of {total_cells} cells in the "
            f"document-term matrix, {nonzero_cells} are non-zero and {zero_cells} are zero "
            f"({safe_round(sparsity * 100, 1)}% sparse)."
        ),
    }


@bp.post("/bag-of-words")
def bag_of_words_api():
    payload = get_payload()
    raw = payload.get("sentences", payload.get("text"))
    if raw is None:
        raise ValidationError("Please enter at least one sentence in the 'sentences' field.")
    sentences = parse_sentences(raw, "sentences", min_items=1, max_items=12, max_chars=500)
    return ok(analyze(sentences))
