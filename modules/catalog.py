"""Curriculum catalogue, lab task list and inline SVG icon set."""

from __future__ import annotations

import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

APP_NAME = "NLP Learning Lab"
APP_TAGLINE = "Words Have Meaning"
WEEK_LABEL = "Week 11"
COURSE_PART = "Part C · From Meaning to Context to Large Language Models"

MODULES = [
    {
        "id": "one-hot",
        "number": 1,
        "title": "One-Hot Encoding",
        "short": "One-Hot",
        "endpoint": "one_hot_page",
        "route": "/one-hot",
        "description": "Give every word its own 0/1 vector and see why vocabulary size matters.",
        "icon": "grid",
        "accent": "amber",
        "tag": "Foundations",
        "duration": "10 min",
        "objective": "Explain how a one-hot vector identifies a word and why its vectors are sparse and uninformative about meaning.",
    },
    {
        "id": "bag-of-words",
        "number": 2,
        "title": "Bag of Words",
        "short": "Bag of Words",
        "endpoint": "bag_of_words_page",
        "route": "/bag-of-words",
        "description": "Turn whole sentences into word-count vectors with scikit-learn's CountVectorizer.",
        "icon": "rows",
        "accent": "orange",
        "tag": "Foundations",
        "duration": "12 min",
        "objective": "Read a document-term matrix and explain what count vectors keep and what they throw away.",
    },
    {
        "id": "distributional",
        "number": 3,
        "title": "Distributional Hypothesis",
        "short": "Distributional Hypothesis",
        "endpoint": "distributional_page",
        "route": "/distributional",
        "description": "Discover how the company a word keeps reveals its meaning.",
        "icon": "network",
        "accent": "sky",
        "tag": "Context",
        "duration": "12 min",
        "objective": "Use surrounding context words to compare words and explain the distributional hypothesis in your own words.",
    },
    {
        "id": "embeddings",
        "number": 4,
        "title": "Word Embeddings",
        "short": "Embeddings",
        "endpoint": "embeddings_page",
        "route": "/embeddings",
        "description": "Move from sparse 0/1 vectors to compact, meaningful vectors in a continuous space.",
        "icon": "layers",
        "accent": "indigo",
        "tag": "Representation",
        "duration": "15 min",
        "objective": "Describe what a word embedding is, inspect an educational 2D example, and examine a real 50-dimensional GloVe vector.",
    },
    {
        "id": "word2vec",
        "number": 5,
        "title": "Word2Vec",
        "short": "Word2Vec",
        "endpoint": "word2vec_page",
        "route": "/word2vec",
        "description": "Compare CBOW and Skip-Gram, then train a tiny Word2Vec model on your own corpus.",
        "icon": "cpu",
        "accent": "violet",
        "tag": "Prediction",
        "duration": "18 min",
        "objective": "Distinguish CBOW from Skip-Gram and explain how prediction tasks produce word vectors.",
    },
    {
        "id": "glove",
        "number": 6,
        "title": "GloVe",
        "short": "GloVe",
        "endpoint": "glove_page",
        "route": "/glove",
        "description": "Build a co-occurrence matrix and connect global counts to learned vectors.",
        "icon": "globe",
        "accent": "teal",
        "tag": "Statistics",
        "duration": "15 min",
        "objective": "Explain how GloVe uses global co-occurrence statistics and distinguish raw count matrices from trained embeddings.",
    },
    {
        "id": "analogy",
        "number": 7,
        "title": "Analogy Reasoning",
        "short": "Analogy",
        "endpoint": "analogy_page",
        "route": "/analogy",
        "description": "Add and subtract real word vectors to explore king − man + woman ≈ queen.",
        "icon": "calculator",
        "accent": "fuchsia",
        "tag": "Reasoning",
        "duration": "12 min",
        "objective": "Perform vector arithmetic on pretrained embeddings and interpret analogy results critically.",
    },
    {
        "id": "bias",
        "number": 8,
        "title": "Bias in Embeddings",
        "short": "Bias",
        "endpoint": "bias_page",
        "route": "/bias",
        "description": "Investigate how stereotypes and uneven data can shape what a model associates.",
        "icon": "scale",
        "accent": "rose",
        "tag": "Responsibility",
        "duration": "15 min",
        "objective": "Identify potential bias in associations and propose ways to evaluate and mitigate it.",
    },
    {
        "id": "wordnet",
        "number": 9,
        "title": "WordNet",
        "short": "WordNet",
        "endpoint": "wordnet_page",
        "route": "/wordnet",
        "description": "Explore a human-curated network of synonyms, hypernyms, hyponyms, and antonyms.",
        "icon": "book",
        "accent": "emerald",
        "tag": "Lexical knowledge",
        "duration": "12 min",
        "objective": "Navigate WordNet relations and compare curated lexical knowledge with statistical word embeddings.",
    },
    {
        "id": "similarity",
        "number": 10,
        "title": "Nearest Neighbour Similarity",
        "short": "Similarity",
        "endpoint": "similarity_page",
        "route": "/similarity",
        "description": "Rank nearest words with cosine similarity and compare it with k-NN classification.",
        "icon": "target",
        "accent": "cyan",
        "tag": "Similarity",
        "duration": "15 min",
        "objective": "Interpret cosine similarity, rank nearest neighbours in GloVe, and explain how k-NN classification differs.",
    },
]

MODULE_BY_ID = {module["id"]: module for module in MODULES}
TOTAL_MODULES = len(MODULES)

LAB_TASKS = [
    {
        "id": "corpus",
        "title": "Apply your corpus",
        "description": "Edit or paste sentences and send them to the lab bench.",
        "icon": "edit",
    },
    {
        "id": "count_vectors",
        "title": "Generate Count Vectors",
        "description": "Run CountVectorizer on your sentences.",
        "icon": "rows",
    },
    {
        "id": "contexts",
        "title": "Explore word contexts",
        "description": "Pick a target word and inspect its neighbouring context words.",
        "icon": "network",
    },
    {
        "id": "cooccurrence",
        "title": "Build a co-occurrence matrix",
        "description": "Count how often words appear inside a context window.",
        "icon": "grid",
    },
    {
        "id": "embeddings",
        "title": "Load pretrained embeddings",
        "description": "Load GloVe and inspect a real 50-dimensional word vector.",
        "icon": "layers",
    },
    {
        "id": "similar_words",
        "title": "Find similar words",
        "description": "Ask GloVe for the nearest neighbours of a word.",
        "icon": "target",
    },
    {
        "id": "analogies",
        "title": "Solve a word analogy",
        "description": "Add two vectors, subtract one, and inspect the nearest results.",
        "icon": "calculator",
    },
    {
        "id": "compare_similarity",
        "title": "Compare two words",
        "description": "Measure cosine similarity between any two words in the vocabulary.",
        "icon": "compare",
    },
]
LAB_TASK_BY_ID = {task["id"]: task for task in LAB_TASKS}
TOTAL_LAB_TASKS = len(LAB_TASKS)

LEARNING_OBJECTIVES = [
    "Explain how one-hot encoding and bag-of-words turn text into sparse numerical vectors.",
    "Apply the distributional hypothesis to inspect the contexts that surround a word.",
    "Describe word embeddings and compare CBOW, Skip-Gram, and GloVe as ways to learn them.",
    "Use pretrained GloVe vectors for similarity search and analogy reasoning, and read the results critically.",
    "Identify gender, occupational, and cultural representation bias in embeddings and discuss mitigation.",
    "Use WordNet relations and cosine similarity, and distinguish nearest-neighbour search from k-NN classification.",
]

JOURNEY = " → ".join(
    ["One-Hot Encoding", "Bag of Words", "Distributional Hypothesis", "Word Embeddings", "Word2Vec",
     "GloVe", "Analogy Reasoning", "Bias", "WordNet", "Nearest Neighbours"]
)


def load_samples():
    """Load sample datasets used to prefill the interactive labs."""
    with open(DATA_DIR / "samples.json", "r", encoding="utf-8") as handle:
        return json.load(handle)


# ---------------------------------------------------------------------------
# Inline SVG icons (Lucide-style, 24x24, stroked with currentColor)
# ---------------------------------------------------------------------------
ICONS = {
    "dashboard": '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    "grid": '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    "rows": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M21 9H3"/><path d="M21 15H3"/>',
    "network": '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    "layers": '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    "cpu": '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
    "globe": '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    "calculator": '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
    "scale": '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    "book": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    "target": '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    "table": '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    "flask": '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
    "quiz": '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    "graduation": '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    "presentation": '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    "moon": '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    "menu": '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    "close": '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    "arrow-left": '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    "check": '<path d="M20 6 9 17l-5-5"/>',
    "check-circle": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    "circle": '<circle cx="12" cy="12" r="10"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "play": '<polygon points="6 3 20 12 6 21 6 3"/>',
    "refresh": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    "info": '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    "alert": '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    "bulb": '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    "sparkles": '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h2"/>',
    "loader": '<path d="M12 2v4"/><path d="m16.2 7.8 2.9-2.9"/><path d="M18 12h4"/><path d="m16.2 16.2 2.9 2.9"/><path d="M12 18v4"/><path d="m4.9 19.1 2.9-2.9"/><path d="M2 12h4"/><path d="m4.9 4.9 2.9 2.9"/>',
    "search": '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    "plus": '<path d="M5 12h14"/><path d="M12 5v14"/>',
    "minus": '<path d="M5 12h14"/>',
    "zap": '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    "message": '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    "users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    "trophy": '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    "eye": '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    "copy": '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "maximize": '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    "minimize": '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
    "edit": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    "flag": '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    "compare": '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/>',
    "list": '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    "home": '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    "sliders": '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    "keyboard": '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.001"/><path d="M10 8h.001"/><path d="M14 8h.001"/><path d="M18 8h.001"/><path d="M8 12h.001"/><path d="M12 12h.001"/><path d="M16 12h.001"/><path d="M7 16h10"/>',
    "external": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    "quote": '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>',
    "award": '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
    "layers-2": '<path d="m16.02 12 5.48 3.13a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74L7.98 12"/><path d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0-1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74Z"/>',
    "compass": '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    "circle-check": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    "circle-x": '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    "trending-up": '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    "map": '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/>',
    "mic": '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    "pause": '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    "grid-3": '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="12" cy="19" r="1"/><circle cx="19" cy="19" r="1"/><circle cx="5" cy="19" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="19" cy="5" r="1"/><circle cx="5" cy="5" r="1"/>',
}
