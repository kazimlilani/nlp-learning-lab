"""Pre-download the datasets used by NLP Learning Lab.

Usage (from the project folder, with the virtual environment active):

    python download_assets.py

Optional flags:
    --skip-glove   Only download the NLTK WordNet corpora.
    --skip-nltk    Only prepare the pretrained GloVe vectors.
"""

from __future__ import annotations

import argparse
import sys
import time


def _safe_console():
    """Keep Windows consoles (cp1252 and friends) from crashing on special characters."""
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except Exception:
            pass


def prepare_nltk():
    print("- Checking NLTK WordNet corpora (wordnet, omw-1.4)...")
    import nltk

    for package in ("wordnet", "omw-1.4"):
        ok = nltk.download(package, quiet=True)
        print(f"  {package}: {'ready' if ok else 'already present or download returned False'}")
        if not ok:
            # A False return often means the package is already installed; verify by loading.
            from nltk.corpus import wordnet as wn

            wn.synsets("test")
    print("  NLTK WordNet is ready.")


def prepare_glove():
    print("- Checking pretrained GloVe model (glove-wiki-gigaword-50, about 66 MB download)...")
    from modules import embeddings

    started = time.perf_counter()
    model = embeddings.ensure_model()
    elapsed = time.perf_counter() - started
    print(
        f"  {embeddings.MODEL_NAME} is ready: {len(model.index_to_key):,} words x "
        f"{model.vector_size} dimensions (loaded in {elapsed:.1f}s from {embeddings._source})."
    )
    if embeddings.cache_ready():
        print(f"  Fast local cache: {embeddings.CACHE_FILE.relative_to(embeddings.BASE_DIR)}")


def main(argv=None):
    _safe_console()
    parser = argparse.ArgumentParser(description="Download NLTK WordNet and pretrained GloVe vectors for NLP Learning Lab.")
    parser.add_argument("--skip-glove", action="store_true", help="Skip the pretrained GloVe model.")
    parser.add_argument("--skip-nltk", action="store_true", help="Skip the NLTK WordNet corpora.")
    args = parser.parse_args(argv)

    print("=" * 68)
    print("  NLP Learning Lab - dataset setup")
    print("=" * 68)
    failed = False
    if not args.skip_nltk:
        try:
            prepare_nltk()
        except Exception as exc:
            failed = True
            print(f"  ERROR: Could not prepare NLTK WordNet: {type(exc).__name__}: {exc}")
    if not args.skip_glove:
        try:
            prepare_glove()
        except Exception as exc:
            failed = True
            print(f"  ERROR: Could not prepare GloVe: {type(exc).__name__}: {exc}")
            print("  The app will still work for non-embedding modules, and will retry loading GloVe on demand.")
    print("=" * 68)
    if failed:
        print("Setup finished with errors. Check your internet connection and run the script again.")
        return 1
    print("All requested assets are ready. Run `python app.py` to start the lab.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
