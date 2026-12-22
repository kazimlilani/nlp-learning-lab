"""Comparison matrix: One-Hot Encoding, Bag of Words, Word2Vec, GloVe and WordNet."""

from __future__ import annotations

from flask import Blueprint

from .common import ok

bp = Blueprint("comparison_api", __name__, url_prefix="/api")

METHODS = [
    {"id": "one-hot", "title": "One-Hot Encoding", "icon": "grid", "accent": "amber", "tagline": "One position per vocabulary word"},
    {"id": "bag-of-words", "title": "Bag of Words", "icon": "rows", "accent": "orange", "tagline": "Word counts per document"},
    {"id": "word2vec", "title": "Word2Vec", "icon": "cpu", "accent": "violet", "tagline": "Prediction-trained dense vectors"},
    {"id": "glove", "title": "GloVe", "icon": "globe", "accent": "teal", "tagline": "Global co-occurrence vectors"},
    {"id": "wordnet", "title": "WordNet", "icon": "book", "accent": "emerald", "tagline": "Curated lexical network"},
]

DIMENSIONS = [
    {
        "id": "representation",
        "label": "Representation type",
        "icon": "layers",
        "values": {
            "one-hot": "Sparse binary vector: one 1 per word, length = vocabulary size. A word-level encoding.",
            "bag-of-words": "Sparse count vector: one count per vocabulary word for each document, length = vocabulary size.",
            "word2vec": "Dense, low-dimensional learned vector per word (for example, 100–300 dimensions) trained by prediction.",
            "glove": "Dense, low-dimensional learned vector per word trained from global co-occurrence statistics.",
            "wordnet": "Not a vector representation: a hand-curated graph of synsets (word senses) and lexical relations.",
        },
    },
    {
        "id": "semantic",
        "label": "Semantic understanding",
        "icon": "bulb",
        "values": {
            "one-hot": "None. Every pair of different words is equally distant (cosine similarity 0).",
            "bag-of-words": "Very limited. Shared frequent words create some overlap, but synonyms such as 'car' and 'automobile' look unrelated.",
            "word2vec": "Strong for a statistical model: similar contexts produce similar vectors; captures degrees of similarity.",
            "glove": "Strong: similar contexts and co-occurrence patterns produce similar vectors; captures degrees of similarity.",
            "wordnet": "Explicit and human-defined: synonyms, hypernyms, hyponyms and antonyms are stated directly, sense by sense.",
        },
    },
    {
        "id": "training",
        "label": "Training requirements",
        "icon": "cpu",
        "values": {
            "one-hot": "No training. Build the vocabulary and assign one index per word.",
            "bag-of-words": "No iterative training. Fit CountVectorizer to count terms (optionally prune with min_df/max_df).",
            "word2vec": "Needs a large unlabelled corpus and iterative training (CBOW or Skip-Gram, many epochs).",
            "glove": "Needs a large unlabelled corpus, a global co-occurrence matrix and optimisation on weighted log counts.",
            "wordnet": "No corpus training, but heavy manual curation by lexicographers over many years. Downloaded from NLTK.",
        },
    },
    {
        "id": "relationships",
        "label": "Word relationships",
        "icon": "network",
        "values": {
            "one-hot": "No relationships encoded. You can only tell whether two vectors are the same word.",
            "bag-of-words": "Document-level overlap only. Word order, syntax and word relationships are not represented directly.",
            "word2vec": "Implicit geometric relationships (similarity, analogies such as king − man + woman ≈ queen). No explicit labels.",
            "glove": "Implicit geometric relationships from co-occurrence; analogies and similarity are approximate and corpus-dependent.",
            "wordnet": "Explicit relations: synonym, antonym, hypernym ('is-a'), hyponym ('kind of'), meronym ('part of') and more.",
        },
    },
    {
        "id": "context",
        "label": "Context awareness",
        "icon": "eye",
        "values": {
            "one-hot": "None. A word gets the same vector regardless of where or how it is used.",
            "bag-of-words": "Within a document, counts reflect which words appear together, but word order and nearby-word context are lost.",
            "word2vec": "Learns from local context windows during training, but each word type receives one fixed vector, so senses are blended.",
            "glove": "Learns from global co-occurrence within windows; still one fixed vector per word type, so senses are blended.",
            "wordnet": "Separates senses into different synsets (bank.n.01 vs bank.n.02), but does not model a specific sentence's context automatically.",
        },
    },
    {
        "id": "advantages",
        "label": "Advantages",
        "icon": "award",
        "values": {
            "one-hot": "Extremely simple, interpretable, deterministic and fast. A clear first step for representing categories.",
            "bag-of-words": "Simple, fast and effective for text classification and keyword search baselines; easy to inspect counts.",
            "word2vec": "Learns useful dense vectors from raw unlabelled text; compact; captures similarity and analogies; efficient at scale.",
            "glove": "Combines global co-occurrence statistics with dense vectors; often strong similarity and analogy performance; reusable across tasks.",
            "wordnet": "Human-readable definitions, explicit relations and multiple senses; no training data needed at use time; great for knowledge-based NLP.",
        },
    },
    {
        "id": "limitations",
        "label": "Limitations",
        "icon": "alert",
        "values": {
            "one-hot": "Vector length explodes with vocabulary size, vectors are almost all zeros, and no similarity is captured.",
            "bag-of-words": "Very sparse and high-dimensional, ignores word order and grammar, cannot handle unseen words, and treats synonyms as unrelated.",
            "word2vec": "Needs a lot of text; one vector per word blurs multiple senses; inherits biases from the corpus; rare words get poor vectors.",
            "glove": "Also needs large corpora and memory; one vector per word; inherits corpus biases; similarity scores depend on the training data.",
            "wordnet": "Expensive to maintain, limited coverage of slang and new words, and not statistical or context-sensitive. Cannot rank 'how similar' on a continuous scale.",
        },
    },
    {
        "id": "applications",
        "label": "Real-world applications",
        "icon": "compass",
        "values": {
            "one-hot": "Encoding categorical features or small vocabularies; character-level baselines; teaching and debugging representations.",
            "bag-of-words": "Spam filtering, sentiment baselines, document classification, topic/keyword analysis, simple search indexes.",
            "word2vec": "Semantic search, recommendation features, text classification features, clustering words/documents, initialisation for larger models.",
            "glove": "Word similarity and analogy tools, semantic search, feature initialisation, transfer learning in NLP pipelines.",
            "wordnet": "Word sense disambiguation, thesaurus/synonym lookup, question answering, text simplification, semantic similarity with path-based measures.",
        },
    },
]

QUICK_MATCHES = [
    {
        "scenario": "You only need to encode 12 product categories as distinct inputs for a small model.",
        "best": "one-hot",
        "why": "The vocabulary is tiny, so 12-dimensional binary vectors are simple and sufficient.",
    },
    {
        "scenario": "You want a fast baseline to classify 5,000 student feedback comments as positive or negative.",
        "best": "bag-of-words",
        "why": "Count vectors plus a linear classifier make a strong, inspectable baseline without pretrained models.",
    },
    {
        "scenario": "You want to suggest semantically similar words for a search feature using a large unlabelled news corpus.",
        "best": "word2vec",
        "why": "Word2Vec learns dense similarity-aware vectors from raw text with a prediction objective.",
    },
    {
        "scenario": "You want to compare the meaning of 'student' and 'teacher' using 50-dimensional vectors trained on global statistics.",
        "best": "glove",
        "why": "GloVe vectors encode meaning in dense geometry built from global word–word co-occurrence.",
    },
    {
        "scenario": "You need explicit antonyms for an adjective, such as 'hot' → 'cold', with definitions.",
        "best": "wordnet",
        "why": "WordNet stores explicit lexical relations curated by lexicographers, including antonyms.",
    },
]


@bp.get("/comparison")
def comparison_api():
    return ok(
        {
            "methods": METHODS,
            "dimensions": DIMENSIONS,
            "quick_matches": QUICK_MATCHES,
            "note": (
                "WordNet is a knowledge base, not a vector representation; the comparison shows where it fits "
                "alongside statistical representations."
            ),
        }
    )
