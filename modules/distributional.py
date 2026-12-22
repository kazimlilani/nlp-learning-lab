"""Module 3 — Distributional Hypothesis: meaning from surrounding context words."""

from __future__ import annotations

from collections import Counter, defaultdict

from flask import Blueprint

from .common import (
    STOPWORDS,
    cosine_similarity,
    get_payload,
    normalize_word,
    ok,
    parse_int,
    parse_sentences,
    safe_round,
    tokenize,
    tokenize_content,
)
from .errors import ValidationError

bp = Blueprint("distributional_api", __name__, url_prefix="/api")

MIN_WINDOW, MAX_WINDOW, DEFAULT_WINDOW = 1, 5, 3


def _build_profiles(content_sentences, window):
    """Map every content word to a Counter of context words around its occurrences."""
    profiles = defaultdict(Counter)
    for tokens in content_sentences:
        for index, token in enumerate(tokens):
            start = max(0, index - window)
            end = min(len(tokens), index + window + 1)
            for neighbour_index in range(start, end):
                if neighbour_index == index:
                    continue
                neighbour = tokens[neighbour_index]
                if neighbour != token:
                    profiles[token][neighbour] += 1
    return profiles


def _cosine_profiles(profile_a, profile_b):
    words = sorted(set(profile_a) | set(profile_b))
    if not words:
        return 0.0
    vec_a = [profile_a.get(word, 0) for word in words]
    vec_b = [profile_b.get(word, 0) for word in words]
    return cosine_similarity(vec_a, vec_b)


def analyze(sentences, target=None, window=DEFAULT_WINDOW):
    content_sentences = [tokenize_content(sentence) for sentence in sentences]
    available_targets = []
    seen = set()
    for tokens in content_sentences:
        for token in tokens:
            if token not in seen:
                seen.add(token)
                available_targets.append(token)

    if not available_targets:
        raise ValidationError(
            "No meaningful content words were found. Add sentences with nouns, verbs or adjectives; "
            "common words such as 'the', 'in' and 'is' are treated as stop words."
        )

    base = {
        "sentences": sentences,
        "window": window,
        "available_targets": available_targets,
        "stopword_count": len(STOPWORDS),
        "process": {
            "tokenize": "Lower-case each sentence and keep letter tokens.",
            "remove_stopwords": "Remove common English function words (for example: the, in, is, and).",
            "window": f"Take up to {window} content word(s) on each side of the target word.",
        },
    }

    if target is None or str(target).strip() == "":
        return {**base, "needs_target": True, "target": None}

    if not isinstance(target, str):
        raise ValidationError("The target word must be text.")
    target_word = normalize_word(target)
    if not target_word:
        return {**base, "needs_target": True, "target": None}

    if target_word not in available_targets:
        raw_tokens = [token for sentence in sentences for token in tokenize(sentence)]
        if target_word in raw_tokens and target_word in STOPWORDS:
            raise ValidationError(
                f"'{target_word}' is a common stop word, so it is ignored as a context target. "
                "Pick a content word such as a noun, verb or adjective.",
                details={"available_targets": available_targets, "reason": "stop_word"},
            )
        raise ValidationError(
            f"Target word '{target_word}' was not found among the content words in your sentences. "
            f"Available targets: {', '.join(available_targets[:12])}.",
            details={"available_targets": available_targets, "reason": "not_found"},
        )

    occurrences = []
    frequency = Counter()
    for sentence_index, tokens in enumerate(content_sentences, start=1):
        for index, token in enumerate(tokens):
            if token != target_word:
                continue
            left = tokens[max(0, index - window):index]
            right = tokens[index + 1:index + 1 + window]
            context_words = left + right
            for word in context_words:
                frequency[word] += 1
            occurrences.append(
                {
                    "sentence_index": sentence_index,
                    "sentence": sentences[sentence_index - 1],
                    "position": index + 1,
                    "left": left,
                    "right": right,
                    "context_words": context_words,
                }
            )

    total_context_occurrences = sum(frequency.values())
    context_frequencies = [
        {
            "word": word,
            "count": count,
            "share_percent": safe_round((count / total_context_occurrences) * 100, 1)
            if total_context_occurrences
            else 0.0,
        }
        for word, count in sorted(frequency.items(), key=lambda item: (-item[1], item[0]))
    ]

    profiles = _build_profiles(content_sentences, window)
    target_profile = profiles.get(target_word, Counter())
    similar = []
    for candidate in available_targets:
        if candidate == target_word:
            continue
        candidate_profile = profiles.get(candidate)
        if not candidate_profile:
            continue
        similarity = _cosine_profiles(target_profile, candidate_profile)
        if similarity <= 0:
            continue
        shared_words = sorted(set(target_profile) & set(candidate_profile))
        similar.append(
            {
                "word": candidate,
                "similarity": safe_round(similarity, 4),
                "similarity_percent": safe_round(similarity * 100, 1),
                "shared_contexts": [
                    {
                        "word": word,
                        "target_count": int(target_profile[word]),
                        "other_count": int(candidate_profile[word]),
                    }
                    for word in shared_words
                ],
                "context_words": [
                    {"word": word, "count": int(count)}
                    for word, count in candidate_profile.most_common(8)
                ],
                "context_total": int(sum(candidate_profile.values())),
            }
        )
    similar.sort(key=lambda item: (-item["similarity"], item["word"]))
    similar = similar[:6]

    if not occurrences:
        raise ValidationError(f"No occurrences of '{target_word}' were found in the processed content words.")

    return {
        **base,
        "needs_target": False,
        "target": target_word,
        "occurrence_count": len(occurrences),
        "occurrences": occurrences,
        "context_frequencies": context_frequencies,
        "total_context_occurrences": int(total_context_occurrences),
        "unique_context_words": len(context_frequencies),
        "similar_words": similar,
        "target_context_total": int(sum(target_profile.values())),
        "method_note": (
            "Context profiles count the content words that appear within the selected window. "
            "Similarity between two profiles is cosine similarity between their count vectors — "
            "the same math used later for word embeddings, applied here to raw context counts."
        ),
    }


@bp.post("/distributional")
def distributional_api():
    payload = get_payload()
    raw = payload.get("sentences", payload.get("text"))
    if raw is None:
        raise ValidationError("Please enter sentences in the 'sentences' field.")
    sentences = parse_sentences(raw, "sentences", min_items=1, max_items=15, max_chars=500)
    window = parse_int(payload.get("window"), "window", DEFAULT_WINDOW, MIN_WINDOW, MAX_WINDOW)
    target = payload.get("target")
    if target is not None and not isinstance(target, str):
        raise ValidationError("The target word must be text.")
    return ok(analyze(sentences, target, window))
