"""Module 1 — One-Hot Encoding: vectors, plain-English calculations, formulas and trace."""

from __future__ import annotations

import csv
import io
import math

from flask import Blueprint, Response

from .common import (
    cosine_similarity,
    get_payload,
    ok,
    parse_word_list,
    safe_round,
)
from .errors import ValidationError

bp = Blueprint("one_hot_api", __name__, url_prefix="/api")


def _encode(words):
    vocabulary = [{"index": index, "word": word} for index, word in enumerate(words)]
    vectors = []
    for index, word in enumerate(words):
        vector = [0] * len(words)
        vector[index] = 1
        vectors.append(
            {
                "word": word,
                "active_index": index,
                "vector": vector,
                "nonzero_count": 1,
                "zero_count": len(words) - 1,
            }
        )
    return vocabulary, vectors


def _vec(values):
    return "[" + ", ".join(str(value) for value in values) + "]"


def _expand(terms, limit=8):
    """Join arithmetic terms, abbreviating long expansions for readability."""
    terms = [str(term) for term in terms]
    if len(terms) <= limit:
        return " + ".join(terms)
    head = " + ".join(terms[:3])
    tail = " + ".join(terms[-2:])
    return f"{head} + … + {tail}  ({len(terms)} terms)"


def _index_preview(words, limit=8):
    items = [f"{word} → {index}" for index, word in enumerate(words)]
    if len(items) <= limit:
        return "{ " + ", ".join(items) + " }"
    return "{ " + ", ".join(items[:5]) + ", …, " + ", ".join(items[-2:]) + f" }}  ({len(words)} entries)"


def _all_indices(words):
    return ", ".join(f"{word} = {index}" for index, word in enumerate(words))


def build_difference(words, vectors, compare_a=None, compare_b=None):
    """Compare two one-hot vectors and return an interpretable difference."""
    if len(words) < 2:
        return None

    if compare_a is None and compare_b is None:
        word_a, word_b = words[0], words[1]
    else:
        candidate_a = str(compare_a or "").strip().lower()
        candidate_b = str(compare_b or "").strip().lower()
        if candidate_a not in words or candidate_b not in words:
            raise ValidationError("Choose two words from the current vocabulary to compare.")
        word_a, word_b = candidate_a, candidate_b

    if word_a == word_b:
        raise ValidationError("Choose two different words to see how their one-hot vectors differ.")

    index_a, index_b = words.index(word_a), words.index(word_b)
    vec_a, vec_b = vectors[index_a]["vector"], vectors[index_b]["vector"]
    difference = [a - b for a, b in zip(vec_a, vec_b)]
    nonzero = [
        {"index": i, "word": words[i], "a": vec_a[i], "b": vec_b[i], "difference": difference[i]}
        for i in range(len(words))
        if difference[i] != 0
    ]
    dot = float(sum(a * b for a, b in zip(vec_a, vec_b)))
    l1 = float(sum(abs(value) for value in difference))
    l2_squared = sum(value * value for value in difference)
    l2 = math.sqrt(l2_squared)
    cosine = cosine_similarity(vec_a, vec_b)
    hamming = sum(1 for a, b in zip(vec_a, vec_b) if a != b)
    return {
        "word_a": word_a,
        "word_b": word_b,
        "index_a": index_a,
        "index_b": index_b,
        "vector_a": vec_a,
        "vector_b": vec_b,
        "difference_vector": difference,
        "nonzero_positions": nonzero,
        "dot_product": safe_round(dot, 4),
        "l1_distance": safe_round(l1, 4),
        "l2_squared": safe_round(float(l2_squared), 4),
        "euclidean_distance": safe_round(l2, 4),
        "cosine_similarity": safe_round(cosine, 4),
        "hamming_distance": int(hamming),
        "explanation": (
            f"Vector({word_a}) − Vector({word_b}) has +1 at '{word_a}' (position {index_a}) and "
            f"−1 at '{word_b}' (position {index_b}); every other position is 0. "
            "The two vectors are orthogonal: their dot product and cosine similarity are 0."
        ),
    }


def formula_sheet():
    """Reference formulas shown alongside the worked trace."""
    return [
        {
            "name": "One-hot map (Kronecker delta)",
            "formula": "x_k = δ(k, i) = 1 if k = i, else 0",
            "meaning": "Word w_i gets a 1 only at its own vocabulary index i.",
        },
        {
            "name": "Vector dimension",
            "formula": "dim(x) = V = |vocabulary|",
            "meaning": "Every vector in the vocabulary has the same length V.",
        },
        {
            "name": "One-hot invariants",
            "formula": "Σ_k x_k = 1 ;  ‖x‖₁ = 1 ;  ‖x‖₂ = √(Σ_k x_k²) = 1",
            "meaning": "Exactly one entry is 1, so both the L1 and L2 norms equal 1.",
        },
        {
            "name": "Sparsity of one vector",
            "formula": "S = (V − 1) / V = 1 − 1/V ;  density = 1/V",
            "meaning": "One non-zero entry and V − 1 zeros in every vector.",
        },
        {
            "name": "Dot product and cosine",
            "formula": "x^(i) · x^(j) = δ(i, j) ;  cos(x^(i), x^(j)) = δ(i, j)",
            "meaning": "1 for the same word; 0 for any two different words (orthogonal).",
        },
        {
            "name": "Distances between different words",
            "formula": "Hamming = 2 ;  ‖x^(i) − x^(j)‖₁ = 2 ;  ‖x^(i) − x^(j)‖₂ = √2 ≈ 1.4142",
            "meaning": "The vectors differ at exactly two positions: +1 at i and −1 at j.",
        },
        {
            "name": "Vocabulary matrix view",
            "formula": "X ∈ {0,1}^(V×V), rows ordered by vocabulary index ⇒ X = I_V",
            "meaning": "Stacking every one-hot vector as a row produces the V × V identity matrix.",
        },
        {
            "name": "Dense storage cost",
            "formula": "cells = V² ; non-zero cells = V ; float32 bytes = 4 × V²",
            "meaning": "Dense storage grows quadratically with vocabulary size; sparse storage keeps only the active index.",
        },
    ]


def build_derivation(words, vectors, diff):
    """Generate a complete computation trace (formula + plain-English version) from Python values."""
    V = len(words)
    focus_word = diff["word_a"] if diff else words[0]
    focus_index = words.index(focus_word)
    x = vectors[focus_index]["vector"]
    zero_vector = [0] * V
    zero_count = V - 1
    sparsity = zero_count / V
    density = 1 / V
    l1_norm = sum(abs(value) for value in x)
    l2_norm = math.sqrt(sum(value * value for value in x))
    matrix_cells = V * V
    matrix_zeros = matrix_cells - V
    focus_words = _all_indices(words)

    steps = [
        {
            "title": "Build the vocabulary and index map",
            "formula": "V = |unique words| ;  index(w_i) = i,  i ∈ {0, 1, …, V − 1}",
            "substitution": f"V = {V} ;  index = {_index_preview(words)}",
            "result": f"dimension V = {V}",
            "simple": "First list the unique words. Each word gets a number called its index, starting from 0.",
            "simple_calculation": f"We found {V} unique word{'s' if V != 1 else ''}: {focus_words}. So the vector length is V = {V}.",
            "note": (
                "One-hot encoding is deterministic: after fixing the vocabulary and index order there is nothing "
                "to estimate — no loss function, no gradient descent and no learned weights."
            ),
        },
        {
            "title": "Apply the Kronecker-delta map",
            "formula": "x_k = δ(k, i) :  x_k = 1 if k = i, and x_k = 0 if k ≠ i",
            "substitution": f"focus word = “{focus_word}” → i = index({focus_word}) = {focus_index} ; x_k = δ(k, {focus_index}) for k = 0, …, {V - 1}",
            "result": f"x({focus_word}) = {_vec(x)}",
            "simple": "For the focus word, write a 1 in its own index slot. Every other slot gets 0. This is the one-hot rule.",
            "simple_calculation": f"Focus word = “{focus_word}”, whose index is {focus_index}. Put 1 in slot {focus_index} and 0 in all {zero_count} other slot(s) → {_vec(x)}.",
        },
        {
            "title": "Allocate zeros, then activate one position",
            "formula": "x ← (0, 0, …, 0) ∈ {0, 1}^V ;  x_i ← 1",
            "substitution": f"start with {_vec(zero_vector)} → set x[{focus_index}] = 1",
            "result": f"x({focus_word}) = {_vec(x)}",
            "simple": "Start with a vector full of zeros. Then change only the slot that belongs to the word into 1.",
            "simple_calculation": f"Start with {_vec(zero_vector)}. Change slot {focus_index} to 1 → {_vec(x)}.",
        },
        {
            "title": "Verify the one-hot invariants",
            "formula": "Σ_k x_k = 1 ;  ‖x‖₁ = Σ_k |x_k| = 1 ;  ‖x‖₂ = √(Σ_k x_k²) = 1",
            "substitution": (
                f"Σ_k x_k = {sum(x)} ; ‖x‖₁ = {' + '.join(str(abs(v)) for v in x)} = {l1_norm:g} ; "
                f"‖x‖₂ = √({sum(v * v for v in x)}) = {l2_norm:g}"
            ),
            "result": f"non-zero entries = 1, zero entries = {zero_count}",
            "simple": "Check the vector. A valid one-hot vector has exactly one 1, so its sum and its two lengths (L1 norm and L2 norm) all equal 1.",
            "simple_calculation": f"Sum = {' + '.join(str(v) for v in x)} = {sum(x)}. L1 length = 1. L2 length = √(1²) = 1. Non-zero entries = 1; zero entries = {zero_count}.",
        },
        {
            "title": "Compute sparsity and density",
            "formula": "S = (V − 1)/V = 1 − 1/V ;  D = 1/V = 1 − S",
            "substitution": (
                f"S = ({V} − 1)/{V} = {zero_count}/{V} = {sparsity:.4f} = {sparsity * 100:.2f}% ;  "
                f"D = 1/{V} = {density:.4f} = {density * 100:.2f}%"
            ),
            "result": f"one vector: {zero_count} zero(s), 1 one, sparsity {sparsity * 100:.2f}%",
            "simple": "Sparsity tells us how empty the vector is: zeros ÷ total slots. Density is the opposite: ones ÷ total slots.",
            "simple_calculation": f"Zeros per vector = {V} − 1 = {zero_count}. Sparsity = {zero_count} ÷ {V} = {sparsity:.4f} ({sparsity * 100:.2f}%). Density = 1 ÷ {V} = {density:.4f} ({density * 100:.2f}%).",
        },
    ]

    if diff:
        a, b = diff["vector_a"], diff["vector_b"]
        terms = [f"({va}×{vb})" for va, vb in zip(a, b)]
        abs_terms = [f"|{va}−{vb}|" for va, vb in zip(a, b)]
        sq_terms = [f"({va}−{vb})²" for va, vb in zip(a, b)]
        if V <= 8:
            simple_dot = (
                f"Multiply matching slots of a = {_vec(a)} and b = {_vec(b)}: "
                + ", ".join(f"{va}×{vb}={va * vb}" for va, vb in zip(a, b))
                + f". Add the products: dot product = {diff['dot_product']:g}. "
                + f"Lengths are 1 and 1, so cosine = {diff['dot_product']:g} ÷ (1 × 1) = {diff['cosine_similarity']:g}."
            )
            simple_dist = (
                f"a − b = {_vec(diff['difference_vector'])}. "
                f"Changed slots = {diff['hamming_distance']}. "
                f"L1 = {' + '.join(str(abs(v)) for v in diff['difference_vector'])} = {diff['l1_distance']:g}. "
                f"L2 = √({' + '.join(f'{abs(v)}²' for v in diff['difference_vector'] if v != 0)}) = √{diff['l2_squared']:g} = {diff['euclidean_distance']:.4f}."
            )
        else:
            simple_dot = (
                f"“{diff['word_a']}” has its 1 at slot {diff['index_a']}; “{diff['word_b']}” has its 1 at slot {diff['index_b']}. "
                f"They never share a slot, so all {V} slot-by-slot products are 0. Dot product = 0. "
                "Both lengths are 1, so cosine = 0 ÷ (1 × 1) = 0."
            )
            simple_dist = (
                f"a − b has +1 at slot {diff['index_a']}, −1 at slot {diff['index_b']}, and 0 in the other {V - 2} slots. "
                "Changed slots = 2. L1 = 1 + 1 = 2. L2 = √(1² + 1²) = √2 = 1.4142."
            )
        steps.append(
            {
                "title": f"Compare “{diff['word_a']}” and “{diff['word_b']}”: dot product and cosine",
                "formula": "a · b = Σ_k a_k b_k ;  cos(a, b) = (a · b) / (‖a‖₂ × ‖b‖₂)",
                "substitution": (
                    f"a = {_vec(a)} ; b = {_vec(b)} ; "
                    f"a · b = Σ_k a_k b_k = {_expand(terms)} = {diff['dot_product']:g} ; "
                    f"cos(a, b) = {diff['dot_product']:g} / (1 × 1) = {diff['cosine_similarity']:g}"
                ),
                "result": f"dot product = {diff['dot_product']:g}, cosine similarity = {diff['cosine_similarity']:g} (orthogonal)",
                "simple": "Multiply the two vectors slot by slot, then add the results. Two different words have their 1s in different slots, so every product is 0.",
                "simple_calculation": simple_dot,
                "note": "The active 1s are in different positions, so every product a_k·b_k is zero. Different words are equally unrelated in one-hot space.",
            }
        )
        steps.append(
            {
                "title": f"Compare “{diff['word_a']}” and “{diff['word_b']}”: difference and distances",
                "formula": "a − b ;  Hamming = Σ_k 1[a_k ≠ b_k] ;  ‖a − b‖₁ = Σ_k |a_k − b_k| ;  ‖a − b‖₂ = √(Σ_k (a_k − b_k)²)",
                "substitution": (
                    f"a − b = {_vec(diff['difference_vector'])} ; Hamming = {diff['hamming_distance']} ; "
                    f"‖a − b‖₁ = {_expand(abs_terms)} = {diff['l1_distance']:g} ; "
                    f"‖a − b‖₂ = √({_expand(sq_terms, limit=6)}) = √{diff['l2_squared']:g} = {diff['euclidean_distance']:.4f}"
                ),
                "result": f"Hamming = {diff['hamming_distance']}, L1 = {diff['l1_distance']:g}, L2 = {diff['euclidean_distance']:.4f}",
                "simple": "Subtract vector b from vector a slot by slot. Exactly two slots change (+1 and −1). Count changed slots (Hamming), add absolute changes (L1) and take the straight-line length (L2).",
                "simple_calculation": simple_dist,
                "note": "The difference vector contains +1 at the active index of a and −1 at the active index of b.",
            }
        )
    else:
        steps.append(
            {
                "title": "Pairwise comparison needs at least two words",
                "formula": "a · b = Σ_k a_k b_k ;  ‖a − b‖₁ = Σ_k |a_k − b_k| ;  ‖a − b‖₂ = √(Σ_k (a_k − b_k)²)",
                "substitution": "V = 1 → only one vector exists, so no pair (a, b) with a ≠ b can be formed.",
                "result": "Add a second word to compute dot product, cosine and distances.",
                "simple": "To compare two words we need at least two vectors. Add one more word to see the dot product, cosine similarity and distances.",
                "simple_calculation": "Only 1 word is in the vocabulary, so there is no second word to compare yet.",
            }
        )

    steps.append(
        {
            "title": "Stack all vectors into a matrix and count storage",
            "formula": "X ∈ {0,1}^(V×V), X[k, i] = 1 if k = i else 0 ⇒ X = I_V ;  dense cells = V², 1-cells = V, 0-cells = V² − V",
            "substitution": (
                f"V = {V} → V² = {matrix_cells} cells; 1-cells = V = {V}; 0-cells = V² − V = {matrix_cells} − {V} = {matrix_zeros}; "
                f"matrix sparsity = {matrix_zeros}/{matrix_cells} = {matrix_zeros / matrix_cells:.4f} = {matrix_zeros / matrix_cells * 100:.2f}%; "
                f"float32 dense matrix = 4 × {matrix_cells} = {4 * matrix_cells} bytes"
            ),
            "result": f"X = I_{V} with {V} ones and {matrix_zeros} zeros",
            "simple": "Put every one-hot vector as a row of a table. The 1s form a diagonal line, so this is called the identity matrix. Then count the cells and the memory needed to store it.",
            "simple_calculation": (
                f"{V} rows × {V} columns = {matrix_cells} cells. Diagonal ones = {V}. "
                f"Zeros = {matrix_cells} − {V} = {matrix_zeros}. "
                f"Dense float32 storage = 4 bytes × {matrix_cells} = {4 * matrix_cells} bytes "
                f"(one vector = 4 × {V} = {4 * V} bytes)."
            ),
            "note": "A dense V × V matrix stores V² numbers but only V of them are 1. This quadratic growth is why one-hot vectors become impractical for large vocabularies.",
        }
    )

    for number, step in enumerate(steps, start=1):
        step["number"] = number

    return {
        "focus_word": focus_word,
        "focus_index": focus_index,
        "steps": steps,
        "matrix": {
            "rows": V,
            "columns": V,
            "cells": matrix_cells,
            "ones": V,
            "zeros": matrix_zeros,
            "sparsity": safe_round(matrix_zeros / matrix_cells, 4),
            "sparsity_percent": safe_round(matrix_zeros / matrix_cells * 100, 2),
            "density_percent": safe_round(V / matrix_cells * 100, 2),
            "is_identity": True,
            "identity_label": f"I_{V}",
            "dense_float32_bytes": 4 * matrix_cells,
            "vector_float32_bytes": 4 * V,
        },
        "norms": {
            "sum": int(sum(x)),
            "l1": safe_round(float(l1_norm), 4),
            "l2": safe_round(float(l2_norm), 4),
            "non_zero": 1,
            "zeros": zero_count,
        },
        "estimation_note": (
            "One-hot encoding has no statistical estimation step: given the vocabulary and index order, the mapping "
            "from word to vector is a closed-form deterministic function (Kronecker delta). The trace below accounts "
            "for every quantity that can be calculated: dimension, index lookup, vector construction, norms, sparsity, "
            "pairwise dot product, cosine, distances and dense storage cost."
        ),
    }


def build_walkthroughs(words, vectors, diff, derivation):
    """Plain-English, fully substituted calculations for the four clickable formula cards."""
    V = len(words)
    focus = derivation["focus_word"]
    i = derivation["focus_index"]
    x = vectors[i]["vector"]
    zero_count = V - 1
    sparsity = zero_count / V
    density = 1 / V
    matrix = derivation["matrix"]
    mapping_steps = [
        f"Vocabulary has {V} word{'s' if V != 1 else ''}: {_all_indices(words)}.",
        f"Focus word “{focus}” is at index {i}.",
        f"Write 1 in slot {i} and 0 in all other slots → {_vec(x)}.",
    ]
    if V > 1:
        next_index = (i + 1) % V
        mapping_steps.append(
            f"Another word, “{words[next_index]}”, is at index {next_index} → {_vec(vectors[next_index]['vector'])}. "
            "Every word gets its own position for the 1."
        )
    else:
        mapping_steps.append("With only one word the only possible vector is [1].")

    dimension_steps = [
        f"Count the unique words: V = {V}.",
        f"Each vector has V = {V} slot(s). Exactly 1 slot holds a 1, so {zero_count} slot(s) hold 0.",
        f"Zeros per vector = V − 1 = {V} − 1 = {zero_count}.",
        f"Sparsity = zeros ÷ total slots = {zero_count} ÷ {V} = {sparsity:.4f} = {sparsity * 100:.2f}%.",
        f"Density = ones ÷ total slots = 1 ÷ {V} = {density:.4f} = {density * 100:.2f}%.",
    ]
    if V > 1:
        dimension_steps.append(
            f"If one more word is added, V becomes {V + 1}: dimension grows by 1 and each vector gets one more zero "
            f"({V} zeros, sparsity {(V) / (V + 1) * 100:.2f}%)."
        )

    if diff:
        a, b = diff["vector_a"], diff["vector_b"]
        if V <= 8:
            dot_step = (
                "Multiply matching slots and add: "
                + " + ".join(f"({va}×{vb})" for va, vb in zip(a, b))
                + f" = {diff['dot_product']:g}. Every product is 0 because the 1s are in different slots."
            )
        else:
            dot_step = (
                f"“{diff['word_a']}” has 1 at slot {diff['index_a']}; “{diff['word_b']}” has 1 at slot {diff['index_b']}. "
                f"They never share a slot, so all {V} products are 0 and the dot product is 0."
            )
        similarity_steps = [
            f"Vector a = x({diff['word_a']}) = {_vec(a)}; vector b = x({diff['word_b']}) = {_vec(b)}.",
            dot_step,
            "Vector lengths: ‖a‖₂ = 1 and ‖b‖₂ = 1 (each vector has a single 1).",
            f"Cosine similarity = (a · b) ÷ (‖a‖₂ × ‖b‖₂) = {diff['dot_product']:g} ÷ (1 × 1) = {diff['cosine_similarity']:g}. The vectors are orthogonal.",
            f"Bonus — distance: a − b = {_vec(diff['difference_vector']) if V <= 8 else f'+1 at slot {diff['index_a']}, −1 at slot {diff['index_b']}'}; Hamming = 2, L1 = 2, L2 = √2 ≈ 1.4142.",
        ]
        similarity_result = (
            f"dot product = {diff['dot_product']:g}; cosine similarity = {diff['cosine_similarity']:g} — "
            "every pair of different words has the same score 0"
        )
    else:
        similarity_steps = [
            f"You have only one word, “{focus}” → x = {_vec(x)}.",
            "There is no second vector b to multiply or subtract.",
            "Add another word to compute dot product = 0, cosine = 0, Hamming = 2, L1 = 2 and L2 = √2.",
        ]
        similarity_result = "Add a second word to see the full similarity calculation."

    matrix_steps = [
        f"Rows = V = {V}; columns = V = {V} → total cells = V² = {V} × {V} = {matrix['cells']}.",
        f"The 1s lie on the diagonal: one 1 per row = V = {matrix['ones']}.",
        f"Zeros = total cells − ones = {matrix['cells']} − {matrix['ones']} = {matrix['zeros']} (matrix sparsity {matrix['sparsity_percent']}%).",
        f"Dense float32 storage = 4 bytes × {matrix['cells']} cells = {matrix['dense_float32_bytes']} bytes; one vector = 4 × {V} = {matrix['vector_float32_bytes']} bytes.",
        f"Storage grows quadratically: doubling V to {2 * V} would give {4 * matrix['cells']} cells ({4 * 4 * matrix['cells']} bytes).",
    ]

    return [
        {
            "id": "mapping",
            "title": "One-hot mapping (Kronecker delta)",
            "simple": "A word gets a 1 only in its own slot. Every other slot gets 0. That is all the one-hot rule does.",
            "formula": "x_k = δ(k, i) = 1 if k = i, else 0",
            "steps": mapping_steps,
            "result": f"one_hot({focus}) = {_vec(x)}",
        },
        {
            "id": "dimension",
            "title": "Dimension and sparsity",
            "simple": "Vector length equals the number of unique words. Since only one slot is 1, almost the whole vector is zeros.",
            "formula": "dim(x) = V ;  S = (V − 1) / V ;  D = 1/V",
            "steps": dimension_steps,
            "result": f"dimension = {V}; sparsity = {zero_count}/{V} = {sparsity * 100:.2f}%; density = {density * 100:.2f}%",
        },
        {
            "id": "similarity",
            "title": "Dot product and cosine similarity",
            "simple": "Multiply matching slots and add them. Two different words never share a 1, so the similarity is always 0.",
            "formula": "a · b = Σ_k a_k b_k ;  cos(a, b) = (a · b) / (‖a‖₂ × ‖b‖₂)",
            "steps": similarity_steps,
            "result": similarity_result,
        },
        {
            "id": "matrix",
            "title": "Identity matrix and storage cost",
            "simple": "Put every one-hot vector as a row. The 1s make a diagonal line through a square table of zeros — the identity matrix.",
            "formula": "X = I_V ∈ {0,1}^(V×V) ;  cells = V² ;  float32 bytes = 4 × V²",
            "steps": matrix_steps,
            "result": f"X = I_{V}: {matrix['ones']} ones, {matrix['zeros']} zeros, {matrix['cells']} cells, {matrix['dense_float32_bytes']} bytes (dense float32)",
        },
    ]


def analyze(words, compare_a=None, compare_b=None):
    vocabulary, vectors = _encode(words)
    dimensions = len(words)
    zero_per_vector = dimensions - 1
    diff = build_difference(words, vectors, compare_a, compare_b)
    derivation = build_derivation(words, vectors, diff)
    walkthroughs = build_walkthroughs(words, vectors, diff, derivation)
    return {
        "words": words,
        "vocabulary": vocabulary,
        "vectors": vectors,
        "dimensions": dimensions,
        "vocab_size": dimensions,
        "sparsity": safe_round(zero_per_vector / dimensions, 4),
        "zero_percent": safe_round((zero_per_vector / dimensions) * 100, 2),
        "density": safe_round(1 / dimensions, 4),
        "density_percent": safe_round((1 / dimensions) * 100, 2),
        "zero_cells_per_vector": zero_per_vector,
        "nonzero_cells_per_vector": 1,
        "matrix_cells": dimensions * dimensions,
        "matrix_ones": dimensions,
        "matrix_zeros": dimensions * dimensions - dimensions,
        "matrix_identity": f"I_{dimensions}",
        "dense_float32_bytes": 4 * dimensions * dimensions,
        "difference": diff,
        "derivation": derivation,
        "walkthroughs": walkthroughs,
        "formulas": formula_sheet(),
        "explanation": (
            f"Your vocabulary has {dimensions} unique words, so every one-hot vector has {dimensions} "
            f"dimensions. Each vector contains exactly one 1 and {zero_per_vector} zero(s), which means "
            f"{safe_round((zero_per_vector / dimensions) * 100, 1)}% of every vector is zero."
        ),
    }


def _payload_words(payload):
    if "words" not in payload:
        raise ValidationError("Please enter at least one word in the 'words' field.")
    words, duplicates = parse_word_list(payload.get("words"), "words", max_words=30, min_words=1)
    compare_a = payload.get("compare_a")
    compare_b = payload.get("compare_b")
    compare = payload.get("compare")
    if isinstance(compare, dict):
        compare_a = compare.get("a", compare_a)
        compare_b = compare.get("b", compare_b)
    return words, duplicates, compare_a, compare_b


@bp.post("/one-hot")
def one_hot_api():
    payload = get_payload()
    words, duplicates, compare_a, compare_b = _payload_words(payload)
    result = analyze(words, compare_a, compare_b)
    result["duplicates_removed"] = duplicates
    return ok(result)


@bp.post("/one-hot/export")
def one_hot_export_api():
    payload = get_payload()
    words, _duplicates, _a, _b = _payload_words(payload)
    vocabulary, vectors = _encode(words)

    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(["word", "active_index", *[item["word"] for item in vocabulary]])
    for item in vectors:
        writer.writerow([item["word"], item["active_index"], *item["vector"]])

    csv_bytes = buffer.getvalue().encode("utf-8-sig")
    return Response(
        csv_bytes,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="one_hot_vectors.csv"'},
    )
