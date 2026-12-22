"""Module 10 — Nearest-neighbour word similarity and an illustrative k-NN classifier."""

from __future__ import annotations

import io
import math

import matplotlib
matplotlib.use("Agg")
import numpy as np
from flask import Blueprint, Response
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure

from .common import (
    cosine_similarity,
    get_payload,
    ok,
    parse_float,
    parse_int,
    rounded,
    safe_round,
    single_word,
)
from .embeddings import MODEL_DISPLAY, MODEL_NAME, ensure_model, require_word
from .errors import ValidationError

bp = Blueprint("similarity_api", __name__, url_prefix="/api")

ALLOWED_TOP_N = (5, 10)
ALLOWED_K = (1, 3, 5, 7)


def _interpret(score):
    if score >= 0.75:
        return "very similar — these words appear in closely related contexts"
    if score >= 0.50:
        return "fairly similar — the words share clear contextual overlap"
    if score >= 0.25:
        return "somewhat related — there is some shared context"
    if score > 0.0:
        return "weakly related — only a small amount of shared context"
    return "not similar in this model — the vectors point in different directions"


def compare_words(model, word_a, word_b):
    vec_a = np.asarray(model[word_a], dtype=np.float64)
    vec_b = np.asarray(model[word_b], dtype=np.float64)
    dot = float(np.dot(vec_a, vec_b))
    norm_a = float(np.linalg.norm(vec_a))
    norm_b = float(np.linalg.norm(vec_b))
    denominator = norm_a * norm_b
    score = float(dot / denominator) if denominator else 0.0
    gensim_score = float(model.similarity(word_a, word_b))
    return {
        "word_a": word_a,
        "word_b": word_b,
        "dot_product": safe_round(dot, 4),
        "norm_a": safe_round(norm_a, 4),
        "norm_b": safe_round(norm_b, 4),
        "denominator": safe_round(denominator, 4),
        "cosine_similarity": safe_round(score, 4),
        "gensim_similarity": safe_round(gensim_score, 4),
        "math_agreement": abs(score - gensim_score) < 1e-4,
        "percentage": safe_round(score * 100, 1),
        "interpretation": _interpret(score),
        "vector_a_preview": rounded(vec_a[:5], 4),
        "vector_b_preview": rounded(vec_b[:5], 4),
        "preview_dimensions": min(5, int(model.vector_size)),
        "formula": "(A · B) / (||A|| × ||B||)",
        "explanation": (
            f"Dot product A · B = {dot:.4f}. Norm ||A|| = {norm_a:.4f}, ||B|| = {norm_b:.4f}, "
            f"so the denominator is {denominator:.4f}. Dividing gives {score:.4f}."
        ),
    }


def neighbors(payload):
    word = single_word(payload.get("word"), "word")
    top_n = parse_int(payload.get("top_n"), "top_n", 5, 1, 50)
    if top_n not in ALLOWED_TOP_N:
        raise ValidationError("Choose top_n = 5 or top_n = 10.")
    compare_raw = payload.get("compare_word")
    compare_word = None
    if compare_raw is not None and str(compare_raw).strip() != "":
        compare_word = single_word(compare_raw, "compare_word")

    model = ensure_model()
    require_word(model, word, "word")
    if compare_word:
        require_word(model, compare_word, "compare_word")
        if compare_word == word:
            raise ValidationError("Choose a different word in 'compare_word' — it must differ from the query word.")

    vector = np.asarray(model[word], dtype=np.float64)
    raw_neighbors = model.most_similar(word, topn=top_n)
    neighbor_rows = []
    for rank, (neighbor, score) in enumerate(raw_neighbors, start=1):
        neighbor_vec = np.asarray(model[neighbor], dtype=np.float64)
        numpy_score = cosine_similarity(vector, neighbor_vec)
        neighbor_rows.append(
            {
                "rank": rank,
                "word": neighbor,
                "similarity": safe_round(float(score), 4),
                "cosine_numpy": safe_round(numpy_score, 4),
                "percentage": safe_round(float(score) * 100, 1),
            }
        )

    comparison = compare_words(model, word, compare_word) if compare_word else None
    return {
        "source": "actual_pretrained_model",
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "word": word,
        "top_n": top_n,
        "neighbors": neighbor_rows,
        "top_match": neighbor_rows[0] if neighbor_rows else None,
        "dimensions": int(model.vector_size),
        "vector_norm": safe_round(float(np.linalg.norm(vector)), 4),
        "compare": comparison,
        "formula": "(A · B) / (||A|| × ||B||)",
        "ranking_note": (
            f"All words in the {len(model.index_to_key):,}-word GloVe vocabulary were scored against "
            f"'{word}' with cosine similarity, then sorted from highest to lowest."
        ),
    }


def render_neighbors_plot(word, neighbors):
    """Create a clean Matplotlib bar chart (PNG bytes) for download or projection."""
    labels = [item["word"] for item in neighbors][::-1]
    scores = [float(item["similarity"]) for item in neighbors][::-1]
    height = max(4.2, 0.42 * len(labels) + 1.9)
    figure = Figure(figsize=(8.4, height), dpi=150, facecolor="white")
    canvas = FigureCanvasAgg(figure)
    axis = figure.add_subplot(111)
    colors = ["#f59e0b" if label == word else "#0891b2" for label in labels]
    colors[-1] = "#f59e0b"  # bars are reversed, so the last bar is rank #1
    bars = axis.barh(labels, scores, color=colors, height=0.64, edgecolor="none")
    axis.set_xlim(0, max(1.0, max(scores) * 1.12) if scores else 1.0)
    axis.set_xlabel("Cosine similarity (GloVe, 50 dimensions)", fontsize=10, color="#334155")
    axis.set_title(f"Nearest words to \u201c{word}\u201d", fontsize=14, fontweight="bold", color="#0f172a", loc="left", pad=12)
    axis.tick_params(axis="y", labelsize=10, colors="#0f172a")
    axis.tick_params(axis="x", labelsize=9, colors="#475569")
    axis.grid(axis="x", color="#e2e8f0", linewidth=0.9)
    axis.set_axisbelow(True)
    for spine in ("top", "right", "left"):
        axis.spines[spine].set_visible(False)
    axis.spines["bottom"].set_color("#cbd5e1")
    for bar, score in zip(bars, scores):
        axis.text(bar.get_width() + 0.012, bar.get_y() + bar.get_height() / 2, f"{score:.3f}", va="center", fontsize=9, color="#334155", fontweight="bold")
    figure.text(0.01, 0.012, "Measured from pretrained glove-wiki-gigaword-50 \u00b7 NLP Learning Lab, Week 11", fontsize=8, color="#64748b")
    figure.tight_layout(rect=(0, 0.035, 1, 1))
    buffer = io.BytesIO()
    canvas.print_png(buffer)
    return buffer.getvalue()


def compare(payload):
    word_a = single_word(payload.get("word_a", payload.get("word")), "word_a")
    word_b = single_word(payload.get("word_b", payload.get("compare_word")), "word_b")
    if word_a == word_b:
        raise ValidationError("Choose two different words to compare.")
    model = ensure_model()
    require_word(model, word_a, "word_a")
    require_word(model, word_b, "word_b")
    comparison = compare_words(model, word_a, word_b)
    return {
        "source": "actual_pretrained_model",
        "model": MODEL_NAME,
        "model_display": MODEL_DISPLAY,
        "dimensions": int(model.vector_size),
        **comparison,
    }


# ---------------------------------------------------------------------------
# Illustrative k-NN classification playground
# ---------------------------------------------------------------------------
KNN_POINTS = [
    {"id": 1, "x": 5.5, "y": 0.5, "label": "Sports", "text": "Peshawar team wins the final"},
    {"id": 2, "x": 4.5, "y": 1.0, "label": "Sports", "text": "Karachi cricket match report"},
    {"id": 3, "x": 6.0, "y": 1.2, "label": "Sports", "text": "Lahore stadium hosts the goal"},
    {"id": 4, "x": 4.2, "y": 0.2, "label": "Sports", "text": "Player scores a century"},
    {"id": 5, "x": 5.0, "y": 0.8, "label": "Sports", "text": "Coach selects the squad"},
    {"id": 6, "x": 0.6, "y": 5.2, "label": "Finance", "text": "Bank raises its profit rate"},
    {"id": 7, "x": 1.0, "y": 4.4, "label": "Finance", "text": "Karachi Stock Exchange rises"},
    {"id": 8, "x": 0.4, "y": 5.8, "label": "Finance", "text": "Rupee value against the dollar"},
    {"id": 9, "x": 1.2, "y": 4.9, "label": "Finance", "text": "Company declares a dividend"},
    {"id": 10, "x": 0.8, "y": 4.6, "label": "Finance", "text": "State Bank policy rate"},
    {"id": 11, "x": 1.5, "y": 5.4, "label": "Finance", "text": "Investors buy more shares"},
]


def knn(payload):
    x = parse_float(payload.get("x"), "x", 3.0, 0.0, 7.0)
    y = parse_float(payload.get("y"), "y", 3.0, 0.0, 7.0)
    k = parse_int(payload.get("k"), "k", 3, 1, 7)
    if k not in ALLOWED_K:
        raise ValidationError("Choose k = 1, 3, 5 or 7 for this classroom example.")

    scored = []
    for point in KNN_POINTS:
        distance = math.hypot(point["x"] - x, point["y"] - y)
        scored.append({**point, "distance": safe_round(distance, 4), "distance_raw": distance})
    scored.sort(key=lambda item: (item["distance_raw"], item["id"]))
    nearest = [{**{key: value for key, value in item.items() if key != "distance_raw"}, "rank": rank}
               for rank, item in enumerate(scored[:k], start=1)]

    counts = {"Sports": 0, "Finance": 0}
    for item in nearest:
        counts[item["label"]] += 1
    top_count = max(counts.values())
    winners = [label for label, count in counts.items() if count == top_count]
    tie = len(winners) > 1
    prediction = None if tie else winners[0]
    closest = nearest[0]

    if tie:
        explanation = (
            f"With k = {k}, the nearest neighbours split evenly ({counts['Sports']} Sports vs "
            f"{counts['Finance']} Finance), so majority voting has no winner. Try another k or move the query point."
        )
    else:
        other_label = "Finance" if prediction == "Sports" else "Sports"
        other_count = counts[other_label]
        explanation = (
            f"Among the {k} nearest labelled example{'s' if k != 1 else ''}, {counts[prediction]} "
            f"{'are' if counts[prediction] != 1 else 'is'} {prediction} and {other_count} "
            f"{'are' if other_count != 1 else 'is'} {other_label}. "
            f"Majority vote predicts {prediction}."
        )

    return {
        "source": "illustrative_classroom_dataset",
        "query": {"x": round(x, 2), "y": round(y, 2)},
        "k": k,
        "points": KNN_POINTS,
        "neighbors": nearest,
        "counts": counts,
        "prediction": prediction,
        "tie": tie,
        "tied_classes": winners if tie else [],
        "margin": None if tie else top_count - min(counts.values()),
        "closest_neighbor": {
            "id": closest["id"], "label": closest["label"], "distance": closest["distance"], "text": closest["text"]
        },
        "explanation": explanation,
        "axes": {"x": "Sports-word count (illustrative feature)", "y": "Finance-word count (illustrative feature)"},
        "note": (
            "This is a small hand-crafted 2D classroom dataset for explaining k-NN classification. "
            "The points are illustrative and are not real news articles or word embeddings."
        ),
    }


@bp.post("/similarity")
def similarity_api():
    payload = get_payload()
    action = str(payload.get("action", "neighbors")).strip().lower()
    if action in ("neighbors", "neighbours", "nearest"):
        return ok(neighbors(payload))
    if action == "compare":
        return ok(compare(payload))
    raise ValidationError("Unknown action for /api/similarity. Use 'neighbors' or 'compare'.")


@bp.post("/similarity/plot")
def similarity_plot_api():
    payload = get_payload()
    word = single_word(payload.get("word"), "word")
    top_n = parse_int(payload.get("top_n"), "top_n", 5, 1, 50)
    if top_n not in ALLOWED_TOP_N:
        raise ValidationError("Choose top_n = 5 or top_n = 10.")
    model = ensure_model()
    require_word(model, word, "word")
    neighbors = model.most_similar(word, topn=top_n)
    rows = [{"word": neighbor, "similarity": float(score)} for neighbor, score in neighbors]
    png = render_neighbors_plot(word, rows)
    return Response(
        png,
        mimetype="image/png",
        headers={"Content-Disposition": f'attachment; filename="nearest_words_{word}.png"'},
    )


@bp.post("/knn")
def knn_api():
    payload = get_payload()
    return ok(knn(payload))
