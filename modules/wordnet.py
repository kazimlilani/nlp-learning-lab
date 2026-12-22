"""Module 9 — WordNet lexical relations with NLTK."""

from __future__ import annotations

import difflib
import re
import threading

import nltk
from flask import Blueprint

from .common import get_payload, ok, parse_int
from .errors import ModelUnavailableError, NotFoundError, ValidationError

bp = Blueprint("wordnet_api", __name__, url_prefix="/api")

POS_LABELS = {
    "all": "All parts of speech",
    "n": "Noun",
    "v": "Verb",
    "a": "Adjective",
    "r": "Adverb",
}
VALID_POS = {"all", "n", "v", "a", "r"}
DEFAULT_LIMIT = 12
MAX_LIMIT = 20
MAX_HYPONYMS_PER_SYNSET = 20

_wn_lock = threading.Lock()
_wn_ready = False
_wn_error = None
_all_words_cache = None


def _load_wordnet():
    """Import WordNet, downloading the NLTK corpora on demand if needed."""
    global _wn_ready, _wn_error
    if _wn_ready:
        from nltk.corpus import wordnet as wn

        return wn

    with _wn_lock:
        if _wn_ready:
            from nltk.corpus import wordnet as wn

            return wn
        _wn_error = None
        try:
            from nltk.corpus import wordnet as wn

            def _check():
                ensure_loaded = getattr(wn, "ensure_loaded", None)
                if callable(ensure_loaded):
                    ensure_loaded()
                wn.synsets("test")

            try:
                _check()
            except LookupError:
                # Corpus is missing: try to fetch it once, quietly.
                try:
                    nltk.download("wordnet", quiet=True)
                    nltk.download("omw-1.4", quiet=True)
                except Exception as exc:
                    _wn_error = f"Download failed: {type(exc).__name__}: {str(exc)[:180]}"
                try:
                    _check()
                except Exception as exc:
                    if _wn_error is None:
                        _wn_error = f"{type(exc).__name__}: {str(exc)[:180]}"
                    raise ModelUnavailableError(
                        "The WordNet corpus is not installed and could not be downloaded. "
                        "Run `python download_assets.py` (or `python -m nltk.downloader wordnet omw-1.4`) "
                        "with an internet connection, then try again.",
                        code="WORDNET_UNAVAILABLE",
                        details={"hint": "python download_assets.py", "original_error": _wn_error},
                    ) from exc
            _wn_ready = True
            return wn
        except ModelUnavailableError:
            raise
        except Exception as exc:
            _wn_error = f"{type(exc).__name__}: {str(exc)[:180]}"
            raise ModelUnavailableError(
                "WordNet could not be loaded from NLTK. Run `python download_assets.py` to install the corpus, "
                "then try again.",
                code="WORDNET_UNAVAILABLE",
                details={"hint": "python download_assets.py", "original_error": _wn_error},
            ) from exc


def _parse_query(value):
    if value is None:
        raise ValidationError("Please enter a word to look up in WordNet.")
    if not isinstance(value, str):
        raise ValidationError("WordNet lookup needs a word written as text.")
    query = re.sub(r"\s+", " ", value.strip().lower())
    if not query:
        raise ValidationError("Please enter a word to look up in WordNet.")
    if len(query) > 50:
        raise ValidationError("That lookup is too long. Please enter a single word or a short two-word phrase.")
    if not re.fullmatch(r"[a-z]+(?:[' -][a-z]+)*", query):
        raise ValidationError(
            "Enter a word or short phrase using letters only (spaces, apostrophes and hyphens are allowed inside)."
        )
    lemma = query.replace(" ", "_")
    return query, lemma


def _parse_pos(value):
    pos = str(value or "all").strip().lower()
    if pos in ("s", "adj", "adjective"):
        pos = "a"
    if pos in ("adv", "adverb"):
        pos = "r"
    if pos in ("noun",):
        pos = "n"
    if pos in ("verb",):
        pos = "v"
    if pos not in VALID_POS:
        raise ValidationError("Part of speech must be one of: all, n, v, a, r.")
    return pos


def _clean_lemma(name):
    return name.replace("_", " ")


def _synset_brief(synset):
    lemmas = synset.lemma_names()
    return {
        "name": synset.name(),
        "lemma": _clean_lemma(synset.name().split(".")[0]),
        "pos": synset.pos(),
        "pos_label": POS_LABELS.get(synset.pos(), "Adjective" if synset.pos() == "s" else synset.pos()),
        "definition": synset.definition(),
        "lemmas": [_clean_lemma(lemma) for lemma in lemmas],
    }


def _all_wordnet_words(wn):
    global _all_words_cache
    if _all_words_cache is None:
        _all_words_cache = [str(word) for word in wn.words()]
    return _all_words_cache


def _describe_synset(synset, max_hyponyms=MAX_HYPONYMS_PER_SYNSET):
    lemma_names = [_clean_lemma(name) for name in synset.lemma_names()]

    hypernyms = [_synset_brief(parent) for parent in synset.hypernyms()]
    paths = []
    for path in synset.hypernym_paths()[:4]:
        # WordNet returns root -> ... -> synset; reverse it so students read "car -> motor vehicle -> ... -> entity".
        ordered = list(reversed(path))
        paths.append(
            [
                {
                    "name": node.name(),
                    "lemma": _clean_lemma(node.name().split(".")[0]),
                    "definition": node.definition(),
                }
                for node in ordered
            ]
        )

    hyponyms_all = synset.hyponyms()
    hyponyms = [_synset_brief(child) for child in hyponyms_all[:max_hyponyms]]

    antonyms = []
    seen_antonyms = set()
    for lemma in synset.lemmas():
        for antonym in lemma.antonyms():
            key = (antonym.name(), antonym.synset().name())
            if key in seen_antonyms:
                continue
            seen_antonyms.add(key)
            antonyms.append(
                {
                    "lemma": _clean_lemma(lemma.name()),
                    "antonym": _clean_lemma(antonym.name()),
                    "antonym_synset": antonym.synset().name(),
                    "antonym_definition": antonym.synset().definition(),
                    "antonym_pos": antonym.synset().pos(),
                }
            )

    return {
        "name": synset.name(),
        "pos": synset.pos(),
        "pos_label": "Adjective" if synset.pos() == "s" else POS_LABELS.get(synset.pos(), synset.pos()),
        "definition": synset.definition(),
        "examples": list(synset.examples()),
        "lemma_names": lemma_names,
        "synonyms": lemma_names,
        "synonym_count": len(lemma_names),
        "hypernyms": hypernyms,
        "hypernym_paths": paths,
        "hyponyms": hyponyms,
        "hyponym_count": len(hyponyms_all),
        "hyponyms_truncated": len(hyponyms_all) > max_hyponyms,
        "antonyms": antonyms,
        "antonym_count": len(antonyms),
        "also_sees": [_clean_lemma(lemma.name()) for lemma in synset.also_sees()[:6]],
    }


def lookup(payload):
    wn = _load_wordnet()
    query, lemma = _parse_query(payload.get("word"))
    pos = _parse_pos(payload.get("pos"))
    limit = parse_int(payload.get("limit"), "limit", DEFAULT_LIMIT, 1, MAX_LIMIT)

    synsets = wn.synsets(lemma, pos=None if pos == "all" else pos)
    if not synsets and "_" in lemma:
        # Some hyphenated or open compounds are stored with underscores; already handled.
        synsets = wn.synsets(lemma.replace("-", "_"), pos=None if pos == "all" else pos)

    if not synsets:
        suggestions = difflib.get_close_matches(query.replace(" ", "_"), _all_wordnet_words(wn), n=5, cutoff=0.72)
        suggestions = [item.replace("_", " ") for item in suggestions]
        hint = f" Suggestions: {', '.join(suggestions)}." if suggestions else ""
        pos_note = f" as a {POS_LABELS[pos].lower()}" if pos != "all" else ""
        raise NotFoundError(
            f"No WordNet synsets were found for '{query}'{pos_note}. Check the spelling"
            + (", try 'All parts of speech'" if pos != "all" else "")
            + f", or try a common word.{hint}",
            code="WORD_NOT_FOUND",
            details={"word": query, "pos": pos, "suggestions": suggestions},
        )

    selected = synsets[:limit]
    described = [_describe_synset(synset) for synset in selected]
    total = len(synsets)

    return {
        "source": "WordNet (NLTK corpus)",
        "word": query,
        "lemma": lemma,
        "pos_filter": pos,
        "pos_filter_label": POS_LABELS[pos],
        "total_synsets": total,
        "returned_synsets": len(described),
        "truncated": total > len(described),
        "omitted_synsets": max(0, total - len(described)),
        "limit": limit,
        "synsets": described,
        "note": (
            "WordNet is a hand-curated lexical database: its definitions, synonyms and relations were "
            "written by lexicographers, not learned from co-occurrence statistics. Each numbered sense "
            "(for example car.n.01) is a separate synset."
        ),
    }


@bp.post("/wordnet")
def wordnet_api():
    payload = get_payload()
    return ok(lookup(payload))
