"""Shared helpers: validation, tokenisation, numeric utilities and API envelopes."""

from __future__ import annotations

import difflib
import math
import re
from typing import Iterable, Sequence

import numpy as np
from flask import jsonify, request
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

from .errors import ValidationError

# A compact, predictable stop-word list built from scikit-learn's English list.
STOPWORDS = frozenset(ENGLISH_STOP_WORDS) | frozenset(
    {"also", "would", "could", "should", "may", "might", "must", "upon", "among", "within", "etc"}
)

TOKEN_RE = re.compile(r"[a-z]+(?:'[a-z]+)?")
WORD_RE = re.compile(r"^[a-z]+(?:['-][a-z]+)*$")

MAX_WORD_LENGTH = 40


# ---------------------------------------------------------------------------
# Response envelopes
# ---------------------------------------------------------------------------

def ok(data, status=200, meta=None):
    """Return the standard success envelope used by every JSON endpoint."""
    payload = {"success": True, "data": data}
    if meta:
        payload["meta"] = meta
    return jsonify(payload), status


def get_payload():
    """Read a JSON object from the request body or raise a helpful error."""
    payload = request.get_json(silent=True)
    if payload is None:
        raise ValidationError("Request body must be valid JSON. Set Content-Type to application/json.")
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object, for example {\"text\": \"...\"}.")
    return payload


# ---------------------------------------------------------------------------
# Text parsing & validation
# ---------------------------------------------------------------------------

def normalize_word(value, limit=120):
    """Normalise a single word without validating its characters."""
    return re.sub(r"\s+", " ", str(value or "").strip().lower())[:limit]


def single_word(value, field_name="word"):
    """Validate a single English-like word (letters, apostrophes, hyphens)."""
    if value is None or not isinstance(value, (str, int, float)):
        raise ValidationError(f"Please enter a word for '{field_name}'.")
    word = normalize_word(value)
    if not word:
        raise ValidationError(f"Please enter a word for '{field_name}'.")
    if len(word) > MAX_WORD_LENGTH:
        raise ValidationError(f"The word in '{field_name}' is too long (maximum {MAX_WORD_LENGTH} characters).")
    if " " in word:
        raise ValidationError(
            f"Please enter one word at a time for '{field_name}' — phrases with spaces are not supported."
        )
    if not WORD_RE.fullmatch(word):
        raise ValidationError(
            f"'{field_name}' should contain letters only (apostrophes and hyphens inside a word are allowed)."
        )
    return word


def parse_word_list(value, field_name="words", max_words=30, min_words=1):
    """Parse a comma/newline/space separated string or list into clean lower-case words."""
    if isinstance(value, str):
        raw_items = re.split(r"[\s,;]+", value.strip())
    elif isinstance(value, (list, tuple)):
        raw_items = []
        for item in value:
            if not isinstance(item, str):
                raise ValidationError(f"Every item in '{field_name}' must be a word written as text.")
            raw_items.extend(re.split(r"[\s,;]+", item.strip()))
    else:
        raise ValidationError(f"Please provide '{field_name}' as a list of words or a comma-separated string.")

    words = []
    seen = set()
    duplicates = []
    for raw in raw_items:
        token = normalize_word(raw)
        if not token:
            continue
        if len(token) > MAX_WORD_LENGTH:
            raise ValidationError(
                f"The word '{token[:24]}…' is too long (maximum {MAX_WORD_LENGTH} characters)."
            )
        if not WORD_RE.fullmatch(token):
            raise ValidationError(
                f"'{token[:30]}' is not a valid single word. Use letters only; separate words with commas, spaces or new lines."
            )
        if token not in seen:
            seen.add(token)
            words.append(token)
        else:
            duplicates.append(token)

    if len(words) < min_words:
        raise ValidationError(f"Please enter at least {min_words} word{'s' if min_words != 1 else ''} in '{field_name}'.")
    if len(words) > max_words:
        raise ValidationError(
            f"Too many words: {len(words)}. Please enter at most {max_words} unique words."
        )
    return words, sorted(set(duplicates))


def parse_sentences(
    value,
    field_name="sentences",
    min_items=1,
    max_items=20,
    max_chars=700,
):
    """Normalise a string (one sentence per line) or list of strings into sentences."""
    if isinstance(value, str):
        chunks = value.splitlines()
    elif isinstance(value, (list, tuple)):
        chunks = []
        for item in value:
            if not isinstance(item, str):
                raise ValidationError(f"Every sentence in '{field_name}' must be text.")
            chunks.extend(item.splitlines())
    else:
        raise ValidationError(f"Please provide '{field_name}' as text or a list of sentences.")

    sentences = []
    for chunk in chunks:
        sentence = re.sub(r"\s+", " ", chunk).strip()
        if not sentence:
            continue
        if len(sentence) > max_chars:
            raise ValidationError(
                f"A sentence is too long ({len(sentence)} characters). Keep each sentence under {max_chars} characters."
            )
        sentences.append(sentence)

    if len(sentences) < min_items:
        raise ValidationError(
            f"Please enter at least {min_items} sentence{'s' if min_items != 1 else ''} in '{field_name}'."
        )
    if len(sentences) > max_items:
        raise ValidationError(
            f"Too many sentences: {len(sentences)}. Please enter at most {max_items} lines."
        )
    return sentences


def parse_text(value, field_name="text", max_chars=8000, min_chars=1):
    if not isinstance(value, str):
        raise ValidationError(f"'{field_name}' must be text.")
    text = value.strip()
    if len(text) < min_chars:
        raise ValidationError(f"Please enter some text in '{field_name}'.")
    if len(text) > max_chars:
        raise ValidationError(
            f"'{field_name}' is too long ({len(text)} characters). The limit is {max_chars} characters."
        )
    return text


def tokenize(text):
    """Lower-case a text and return word tokens, keeping internal apostrophes."""
    return TOKEN_RE.findall(str(text).lower())


def tokenize_content(text, stopwords=STOPWORDS):
    """Tokenise and remove common English stop words, preserving order."""
    return [token for token in tokenize(text) if token not in stopwords and len(token) > 1]


def has_content(sentences):
    return any(tokenize_content(sentence) for sentence in sentences)


def parse_int(value, field_name, default, minimum, maximum):
    """Coerce and range-check an integer option."""
    if value is None or value == "":
        return default
    if isinstance(value, bool):
        raise ValidationError(f"'{field_name}' must be a whole number between {minimum} and {maximum}.")
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ValidationError(f"'{field_name}' must be a whole number between {minimum} and {maximum}.")
    if isinstance(value, float) and not value.is_integer():
        raise ValidationError(f"'{field_name}' must be a whole number between {minimum} and {maximum}.")
    if number < minimum or number > maximum:
        raise ValidationError(f"'{field_name}' must be between {minimum} and {maximum}.")
    return number


def parse_float(value, field_name, default, minimum, maximum):
    if value is None or value == "":
        return default
    if isinstance(value, bool):
        raise ValidationError(f"'{field_name}' must be a number between {minimum} and {maximum}.")
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValidationError(f"'{field_name}' must be a number between {minimum} and {maximum}.")
    if not math.isfinite(number) or number < minimum or number > maximum:
        raise ValidationError(f"'{field_name}' must be between {minimum} and {maximum}.")
    return number


# ---------------------------------------------------------------------------
# Numeric helpers
# ---------------------------------------------------------------------------

def cosine_similarity(a, b):
    """Cosine similarity using the explicit NumPy formula (A·B) / (||A|| ||B||)."""
    vec_a = np.asarray(a, dtype=np.float64)
    vec_b = np.asarray(b, dtype=np.float64)
    norm_a = float(np.linalg.norm(vec_a))
    norm_b = float(np.linalg.norm(vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return float(np.dot(vec_a, vec_b) / (norm_a * norm_b))


def rounded(values, digits=4):
    return [round(float(v), digits) for v in values]


def suggest_words(vocabulary: Iterable[str], word: str, n=5, cutoff=0.7):
    """Return close spelling suggestions for an out-of-vocabulary word."""
    vocabulary = list(vocabulary)
    if not vocabulary:
        return []
    matches = difflib.get_close_matches(word, vocabulary, n=n, cutoff=cutoff)
    if not matches:
        matches = difflib.get_close_matches(word, vocabulary, n=min(n, 3), cutoff=max(0.55, cutoff - 0.12))
    return matches


def clamp(value, low, high):
    return max(low, min(high, value))


def safe_round(value, digits=4):
    return round(float(value), digits)


def clean_float_list(values: Sequence[float], digits=4):
    return [round(float(v), digits) for v in values]
