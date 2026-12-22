"""Backend and API test suite for NLP Learning Lab — Week 11.

Run from the project root (after `python download_assets.py`):

    python -m unittest discover -s tests -v
"""

from __future__ import annotations

import csv
import io
import json
import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app import create_app  # noqa: E402
from modules import embeddings, quiz  # noqa: E402
from modules.catalog import LAB_TASKS, MODULES  # noqa: E402

os.environ.setdefault("NLP_LAB_PRELOAD", "0")


class APITestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config.update(TESTING=True)
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        with open(ROOT / "data" / "quiz_questions.json", "r", encoding="utf-8") as handle:
            cls.bank = {item["id"]: item for item in json.load(handle)}

    @classmethod
    def tearDownClass(cls):
        cls.ctx.pop()

    def setUp(self):
        self.client = self.app.test_client()

    # Helpers ------------------------------------------------------------
    def post(self, path, payload, expected=200):
        response = self.client.post(path, json=payload)
        body = response.get_json()
        self.assertIsNotNone(body, f"{path} did not return JSON (HTTP {response.status_code})")
        if expected is not None:
            self.assertEqual(response.status_code, expected, f"{path} -> {response.status_code}: {body}")
        return body

    def get(self, path, expected=200):
        response = self.client.get(path)
        body = response.get_json()
        self.assertIsNotNone(body, f"{path} did not return JSON (HTTP {response.status_code})")
        if expected is not None:
            self.assertEqual(response.status_code, expected, f"{path} -> {response.status_code}: {body}")
        return body

    # Pages --------------------------------------------------------------
    def test_pages_render(self):
        pages = {
            "/": "Welcome to the Lab",
            "/one-hot": "One-Hot Lab",
            "/bag-of-words": "Count Vector Lab",
            "/distributional": "Context Explorer",
            "/embeddings": "Real pretrained GloVe explorer",
            "/word2vec": "Train a tiny Word2Vec model",
            "/glove": "Co-occurrence matrix lab",
            "/analogy": "Analogy Calculator",
            "/bias": "Association Detective",
            "/wordnet": "WordNet Explorer",
            "/similarity": "Nearest Neighbour Similarity",
            "/comparison": "Comparison Table",
            "/lab": "Practical Lab",
            "/quiz": "Knowledge Quiz",
            "/teacher": "Teacher Mode",
            "/presentation": "Loading the presentation",
        }
        for path, marker in pages.items():
            response = self.client.get(path)
            html = response.get_data(as_text=True)
            self.assertEqual(response.status_code, 200, path)
            self.assertIn(marker, html, f"{path} is missing expected marker")
            self.assertNotIn("Â", html, f"{path} contains mojibake")
            self.assertIn("Words Have Meaning", html, path)
        comparison_html = self.client.get("/comparison").get_data(as_text=True)
        self.assertIn("Sparse binary vector", comparison_html)
        self.assertIn("hand-curated graph", comparison_html)
        self.assertIn("Dense, low-dimensional learned vector", comparison_html)

    def test_not_found_pages_and_apis(self):
        response = self.client.get("/no-such-page")
        self.assertEqual(response.status_code, 404)
        self.assertIn("Page not found", response.get_data(as_text=True))
        body = self.get("/api/no-such-endpoint", expected=404)
        self.assertFalse(body["success"])
        self.assertEqual(body["error"]["code"], "NOT_FOUND")
        body = self.get("/api/one-hot", expected=405)
        self.assertEqual(body["error"]["code"], "METHOD_NOT_ALLOWED")

    def test_meta_endpoints(self):
        health = self.get("/api/health")["data"]
        self.assertEqual(health["status"], "ok")
        catalog = self.get("/api/catalog")["data"]
        self.assertEqual(catalog["total_modules"], 10)
        self.assertEqual(catalog["total_lab_tasks"], 8)
        self.assertEqual([m["id"] for m in catalog["modules"]][0], "one-hot")
        samples = self.get("/api/samples")["data"]
        self.assertEqual(samples["one_hot_words"], ["Apple", "Mango", "Banana", "Orange"])

    # Module 1 -----------------------------------------------------------
    def test_one_hot_expected_representations(self):
        body = self.post("/api/one-hot", {"words": ["Apple", "Mango", "Banana", "Orange"]})
        data = body["data"]
        self.assertEqual([v["word"] for v in data["vectors"]], ["apple", "mango", "banana", "orange"])
        self.assertEqual([v["vector"] for v in data["vectors"]], [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]])
        self.assertEqual(data["dimensions"], 4)
        self.assertEqual(data["zero_percent"], 75.0)
        self.assertEqual(data["difference"]["difference_vector"], [1, -1, 0, 0])
        self.assertEqual(data["difference"]["dot_product"], 0.0)
        self.assertEqual(data["difference"]["cosine_similarity"], 0.0)
        self.assertEqual(data["difference"]["hamming_distance"], 2)
        self.assertEqual(data["dense_float32_bytes"], 64)
        self.assertEqual(data["matrix_identity"], "I_4")
        derivation = data["derivation"]
        self.assertEqual(derivation["focus_word"], "apple")
        self.assertEqual(derivation["focus_index"], 0)
        self.assertEqual(len(derivation["steps"]), 8)
        self.assertEqual([s["number"] for s in derivation["steps"]], list(range(1, 9)))
        for step in derivation["steps"]:
            for key in ("title", "formula", "substitution", "result", "number", "simple", "simple_calculation"):
                self.assertTrue(step.get(key) not in (None, ""), f"missing {key} in step {step}")
        self.assertEqual([w["id"] for w in data["walkthroughs"]], ["mapping", "dimension", "similarity", "matrix"])
        for walkthrough in data["walkthroughs"]:
            for key in ("title", "simple", "formula", "steps", "result"):
                self.assertTrue(walkthrough.get(key), f"walkthrough {walkthrough.get('id')} missing {key}")
            self.assertGreaterEqual(len(walkthrough["steps"]), 3)
        mapping_w = data["walkthroughs"][0]
        self.assertIn("[1, 0, 0, 0]", mapping_w["result"])
        similarity_w = data["walkthroughs"][2]
        self.assertIn("0", similarity_w["result"])
        self.assertIn("cosine", similarity_w["result"].lower())
        matrix_w = data["walkthroughs"][3]
        self.assertIn("16 cells", matrix_w["result"])
        self.assertIn("64 bytes", matrix_w["result"])
        self.assertEqual(derivation["matrix"]["identity_label"], "I_4")
        self.assertEqual(derivation["matrix"]["cells"], 16)
        self.assertEqual(derivation["matrix"]["ones"], 4)
        self.assertEqual(derivation["matrix"]["zeros"], 12)
        self.assertEqual(derivation["matrix"]["sparsity"], 0.75)
        self.assertEqual(derivation["matrix"]["dense_float32_bytes"], 64)
        self.assertEqual(derivation["norms"], {"sum": 1, "l1": 1.0, "l2": 1.0, "non_zero": 1, "zeros": 3})
        pair_steps = [s for s in derivation["steps"] if s["title"].startswith("Compare")]
        self.assertEqual(len(pair_steps), 2)
        self.assertIn("[1, 0, 0, 0]", pair_steps[0]["substitution"])
        self.assertIn("[0, 1, 0, 0]", pair_steps[0]["substitution"])
        self.assertIn("= 0", pair_steps[0]["substitution"])
        self.assertIn("√(", pair_steps[1]["formula"])
        self.assertIn("√2", pair_steps[1]["substitution"])
        self.assertEqual(len(data["formulas"]), 8)
        self.assertTrue(any("Kronecker" in item["name"] for item in data["formulas"]))
        self.assertIn("no statistical estimation step", derivation["estimation_note"])

    def test_one_hot_add_word_dedupe_and_validation(self):
        data = self.post("/api/one-hot", {"words": "apple, mango, apple, banana"})["data"]
        self.assertEqual(data["words"], ["apple", "mango", "banana"])
        self.assertEqual(data["duplicates_removed"], ["apple"])
        self.assertEqual(len(data["vectors"][0]["vector"]), 3)
        added = self.post("/api/one-hot", {"words": "apple, mango, banana, orange, pomegranate"})["data"]
        self.assertEqual(added["dimensions"], 5)
        self.assertEqual(added["vectors"][0]["vector"], [1, 0, 0, 0, 0])
        bad = self.post("/api/one-hot", {"words": "apple, man@go"}, expected=400)
        self.assertEqual(bad["error"]["code"], "VALIDATION_ERROR")
        same = self.post("/api/one-hot", {"words": "apple, mango", "compare_a": "apple", "compare_b": "apple"}, expected=400)
        self.assertEqual(same["error"]["code"], "VALIDATION_ERROR")
        empty = self.post("/api/one-hot", {"words": "   "}, expected=400)
        self.assertEqual(empty["error"]["code"], "VALIDATION_ERROR")

    def test_one_hot_trace_single_word_and_custom_pair(self):
        single = self.post("/api/one-hot", {"words": "apple"})["data"]
        self.assertEqual(single["dimensions"], 1)
        self.assertEqual(single["matrix_identity"], "I_1")
        self.assertEqual(single["dense_float32_bytes"], 4)
        self.assertIsNone(single["difference"])
        titles = [step["title"] for step in single["derivation"]["steps"]]
        self.assertTrue(any("needs at least two words" in title for title in titles))
        self.assertEqual(single["derivation"]["matrix"]["cells"], 1)
        # 1-word vocabulary: sparsity (V-1)/V = 0, density 1
        self.assertEqual(single["sparsity"], 0.0)
        self.assertEqual(single["dense_float32_bytes"], 4)
        custom = self.post("/api/one-hot", {"words": "apple, mango, banana, orange", "compare_a": "banana", "compare_b": "orange"})["data"]
        self.assertEqual(custom["derivation"]["focus_word"], "banana")
        self.assertEqual(custom["derivation"]["focus_index"], 2)
        pair = [s for s in custom["derivation"]["steps"] if s["title"].startswith("Compare")][0]
        self.assertIn("[0, 0, 1, 0]", pair["substitution"])
        self.assertIn("[0, 0, 0, 1]", pair["substitution"])
        self.assertEqual(custom["derivation"]["matrix"]["identity_label"], "I_4")
        # dimension growth: V = 5 -> 25 cells, 4 * 25 = 100 bytes, derivation updates
        five = self.post("/api/one-hot", {"words": "apple, mango, banana, orange, pomegranate"})["data"]
        self.assertEqual(five["matrix_cells"], 25)
        self.assertEqual(five["dense_float32_bytes"], 100)
        self.assertEqual(five["derivation"]["matrix"]["zeros"], 20)
        self.assertEqual(five["derivation"]["matrix"]["identity_label"], "I_5")

    def test_one_hot_csv_export(self):
        response = self.client.post("/api/one-hot/export", json={"words": "Apple, Mango, Banana, Orange"})
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response.content_type)
        self.assertIn("attachment", response.headers["Content-Disposition"])
        text = response.get_data().decode("utf-8-sig")
        rows = list(csv.reader(io.StringIO(text)))
        self.assertEqual(rows[0], ["word", "active_index", "apple", "mango", "banana", "orange"])
        self.assertEqual(rows[1], ["apple", "0", "1", "0", "0", "0"])
        self.assertEqual(rows[4], ["orange", "3", "0", "0", "0", "1"])

    # Module 2 -----------------------------------------------------------
    def test_bag_of_words_counts_and_sparsity(self):
        sentences = ["I love Pakistan.", "I love Karachi.", "I love learning NLP."]
        data = self.post("/api/bag-of-words", {"sentences": sentences})["data"]
        terms = ["i", "karachi", "learning", "love", "nlp", "pakistan"]
        self.assertEqual(data["vocabulary_terms"], terms)
        self.assertEqual(data["matrix"], [[1, 0, 0, 1, 0, 1], [1, 1, 0, 1, 0, 0], [1, 0, 1, 1, 1, 0]])
        self.assertEqual(data["vocabulary_size"], 6)
        self.assertEqual(data["total_tokens"], 10)
        self.assertEqual(data["sparsity_percent"], 44.44)
        self.assertEqual(data["zero_cells"], 8)
        self.assertEqual(data["total_cells"], 18)
        self.assertEqual(data["vectors"][0]["sparse_notation"], "{i: 1, love: 1, pakistan: 1}")
        self.assertEqual(data["most_frequent"][0], {"term": "i", "count": 3, "document_count": 3})
        repeated = self.post("/api/bag-of-words", {"sentences": "I love love Pakistan."})["data"]
        self.assertEqual(repeated["matrix"][0], [1, 2, 1])
        self.post("/api/bag-of-words", {"sentences": "   "}, expected=400)
        self.post("/api/bag-of-words", {"sentences": "!!! ???"}, expected=400)

    # Module 3 -----------------------------------------------------------
    def test_distributional_contexts_and_similarity(self):
        with open(ROOT / "data" / "samples.json", "r", encoding="utf-8") as handle:
            sentences = json.load(handle)["distributional"]
        data = self.post("/api/distributional", {"sentences": sentences, "target": "doctor", "window": 3})["data"]
        self.assertEqual(data["occurrence_count"], 2)
        self.assertEqual(data["available_targets"][:5], ["doctor", "treats", "patients", "hospital", "examines"])
        freq = {item["word"]: item["count"] for item in data["context_frequencies"]}
        self.assertEqual(freq["patients"], 2)
        self.assertEqual(freq["hospital"], 1)
        self.assertEqual(data["occurrences"][0]["context_words"], ["treats", "patients", "hospital"])
        self.assertIn("nurse", [item["word"] for item in data["similar_words"]])
        nurse = self.post("/api/distributional", {"sentences": sentences, "target": "nurse", "window": 3})["data"]
        shared = {item["word"]: item["similarity"] for item in nurse["similar_words"]}
        self.assertIn("doctor", shared)
        self.assertIn("teacher", shared)
        self.assertGreater(shared["teacher"], shared["doctor"])
        smaller = self.post("/api/distributional", {"sentences": sentences, "target": "doctor", "window": 1})["data"]
        self.assertEqual(smaller["occurrences"][0]["context_words"], ["treats"])

    def test_distributional_validation(self):
        with open(ROOT / "data" / "samples.json", "r", encoding="utf-8") as handle:
            sentences = json.load(handle)["distributional"]
        no_target = self.post("/api/distributional", {"sentences": sentences})["data"]
        self.assertTrue(no_target["needs_target"])
        self.assertIn("nurse", no_target["available_targets"])
        missing = self.post("/api/distributional", {"sentences": sentences, "target": "elephant"}, expected=400)
        self.assertEqual(missing["error"]["details"]["reason"], "not_found")
        self.assertIn("doctor", missing["error"]["details"]["available_targets"])
        stop = self.post("/api/distributional", {"sentences": sentences, "target": "the"}, expected=400)
        self.assertEqual(stop["error"]["details"]["reason"], "stop_word")
        nope = self.post("/api/distributional", {"sentences": ["the and is"], "target": "the"}, expected=400)
        self.assertEqual(nope["error"]["code"], "VALIDATION_ERROR")
        bad_window = self.post("/api/distributional", {"sentences": sentences, "target": "doctor", "window": 12}, expected=400)
        self.assertEqual(bad_window["error"]["code"], "VALIDATION_ERROR")

    # Module 4 -----------------------------------------------------------
    def test_embeddings_illustrative(self):
        data = self.post("/api/embeddings", {"action": "illustrative"})["data"]
        self.assertEqual(data["source"], "educational_example")
        self.assertEqual(data["relation"]["computed"], [3.0, 4.5])
        self.assertTrue(data["relation"]["matches"])
        self.assertEqual(len(data["vectors"]), 6)

    def test_model_load_and_lookup(self):
        status = self.get("/api/model/status")["data"]
        self.assertEqual(status["model"], "glove-wiki-gigaword-50")
        loaded = self.post("/api/model/load", {})["data"]
        self.assertTrue(loaded["loaded"])
        self.assertEqual(loaded["state"], "loaded")
        self.assertEqual(loaded["vector_size"], 50)
        self.assertEqual(loaded["vocab_size"], 400000)
        self.assertIn("message", loaded)
        again = self.post("/api/model/load", {})["data"]
        self.assertTrue(again["loaded"])
        data = self.post("/api/embeddings", {"action": "lookup", "word": "student"})["data"]
        self.assertEqual(data["source"], "actual_pretrained_model")
        self.assertEqual(data["dimensions"], 50)
        self.assertEqual(len(data["preview"]), 10)
        self.assertEqual(len(data["vector"]), 50)
        self.assertEqual(len(data["neighbors"]), 8)
        self.assertGreater(data["norm"], 0)
        self.assertNotEqual(data["neighbors"][0]["word"], "student")
        missing = self.post("/api/embeddings", {"action": "lookup", "word": "zzzzqqq"}, expected=404)
        self.assertEqual(missing["error"]["code"], "WORD_NOT_FOUND")
        self.assertIn("suggestions", missing["error"]["details"])
        bad = self.post("/api/embeddings", {"action": "lookup", "word": "two words"}, expected=400)
        self.assertEqual(bad["error"]["code"], "VALIDATION_ERROR")

    # Module 5 -----------------------------------------------------------
    def test_word2vec_train_explore_and_validation(self):
        with open(ROOT / "data" / "samples.json", "r", encoding="utf-8") as handle:
            corpus = json.load(handle)["word2vec_corpus"]
        data = self.post("/api/word2vec", {"action": "train", "corpus": corpus, "architecture": "skipgram", "vector_size": 40, "window": 3, "epochs": 60, "focus_word": "doctor"})["data"]
        self.assertEqual(data["architecture"], "skipgram")
        self.assertEqual(data["architecture_label"], "Skip-Gram")
        self.assertEqual(data["vocab_size"], 85)
        self.assertEqual(data["sentence_count"], 47)
        self.assertEqual(len(data["focus"]["neighbors"]), 8)
        self.assertEqual(len(data["focus"]["vector_preview"]), 10)
        self.assertEqual(len(data["top_vocabulary"]), 24)
        model_id = data["model_id"]
        explored = self.post("/api/word2vec", {"action": "explore", "model_id": model_id, "word": "nurse", "compare_word": "doctor"})["data"]
        self.assertEqual(explored["focus"]["word"], "nurse")
        self.assertAlmostEqual(explored["focus"]["compare"]["cosine_similarity"], explored["focus"]["compare"]["gensim_similarity"], places=3)
        missing = self.post("/api/word2vec", {"action": "explore", "model_id": model_id, "word": "zzzz"}, expected=404)
        self.assertEqual(missing["error"]["code"], "WORD_NOT_FOUND")
        stale = self.post("/api/word2vec", {"action": "explore", "model_id": "doesnotexist", "word": "doctor"}, expected=404)
        self.assertEqual(stale["error"]["code"], "MODEL_NOT_FOUND")
        cbow = self.post("/api/word2vec", {"action": "train", "corpus": corpus, "architecture": "cbow", "vector_size": 20, "epochs": 20, "focus_word": "doctor"})["data"]
        self.assertEqual(cbow["architecture"], "cbow")
        self.assertEqual(cbow["vector_size"], 20)
        bad_focus = self.post("/api/word2vec", {"action": "train", "corpus": corpus, "focus_word": "astronaut"}, expected=400)
        self.assertEqual(bad_focus["error"]["code"], "VALIDATION_ERROR")
        self.assertIn("vocabulary", bad_focus["error"]["details"])
        too_small = self.post("/api/word2vec", {"action": "train", "corpus": "one two\nthree four"}, expected=400)
        self.assertEqual(too_small["error"]["code"], "VALIDATION_ERROR")
        bad_arch = self.post("/api/word2vec", {"action": "train", "corpus": corpus, "architecture": "transformer"}, expected=400)
        self.assertEqual(bad_arch["error"]["code"], "VALIDATION_ERROR")

    # Module 6 -----------------------------------------------------------
    def test_glove_cooccurrence_matrix(self):
        with open(ROOT / "data" / "samples.json", "r", encoding="utf-8") as handle:
            sentences = json.load(handle)["glove"]
        data = self.post("/api/glove", {"action": "cooccurrence", "sentences": sentences, "window": 2})["data"]
        self.assertEqual(data["vocab"], ["i", "like", "apple", "juice", "drink", "mango"])
        self.assertEqual(data["vocabulary_size"], 6)
        self.assertEqual(data["total_words"], 16)
        self.assertEqual(data["total_cooccurrences"], 40)
        for i in range(6):
            self.assertEqual(data["matrix"][i][i], 0)
            for j in range(6):
                self.assertEqual(data["matrix"][i][j], data["matrix"][j][i])
        apple, mango = data["vocab"].index("apple"), data["vocab"].index("mango")
        self.assertEqual(data["matrix"][apple], data["matrix"][mango])
        self.assertEqual(data["matrix"][apple][mango], 0)
        top_sim = data["similar_rows"][0]
        self.assertEqual({top_sim["a"], top_sim["b"]}, {"apple", "mango"})
        self.assertEqual(top_sim["similarity"], 1.0)
        self.assertEqual(top_sim["direct_cooccurrence"], 0)
        filtered = self.post("/api/glove", {"action": "cooccurrence", "sentences": sentences, "window": 1, "ignore_stopwords": True})["data"]
        self.assertNotIn("i", filtered["vocab"])
        self.assertEqual(filtered["vocabulary_size"], 5)
        bad = self.post("/api/glove", {"action": "cooccurrence", "sentences": sentences, "ignore_stopwords": "yes"}, expected=400)
        self.assertEqual(bad["error"]["code"], "VALIDATION_ERROR")

    def test_glove_pretrained_comparison(self):
        data = self.post("/api/glove", {"action": "pretrained", "words": "apple, mango, drink, juice"})["data"]
        self.assertEqual(data["source"], "actual_pretrained_model")
        self.assertEqual(data["words"], ["apple", "mango", "drink", "juice"])
        self.assertEqual(data["dimensions"], 50)
        self.assertEqual(len(data["pairs"]), 6)
        for i in range(4):
            self.assertEqual(data["matrix"][i][i], 1.0)
            for j in range(4):
                self.assertEqual(data["matrix"][i][j], data["matrix"][j][i])
        pairs = data["pairs"]
        self.assertEqual(pairs, sorted(pairs, key=lambda item: -item["similarity"]))
        self.assertTrue(all(0 < pair["similarity"] <= 1.0001 for pair in pairs))
        missing = self.post("/api/glove", {"action": "pretrained", "words": "apple, zzzzqqq"}, expected=404)
        self.assertEqual(missing["error"]["code"], "WORD_NOT_FOUND")
        self.assertIn("zzzzqqq", missing["error"]["details"]["missing"])

    # Module 7 -----------------------------------------------------------
    def test_analogy_classic_and_preset(self):
        data = self.post("/api/analogy", {"positive1": "king", "positive2": "woman", "negative": "man"})["data"]
        self.assertEqual(data["source"], "actual_pretrained_model")
        self.assertEqual(data["results"][0]["word"], "queen")
        self.assertEqual(len(data["results"]), 5)
        self.assertEqual([r["rank"] for r in data["results"]], [1, 2, 3, 4, 5])
        scores = [r["similarity"] for r in data["results"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        for input_word in ("king", "woman", "man"):
            self.assertNotIn(input_word, [r["word"] for r in data["results"]])
        second = self.post("/api/analogy", {"positive1": "doctor", "positive2": "school", "negative": "hospital"})["data"]
        self.assertEqual(second["results"][0]["word"], "teacher")
        missing = self.post("/api/analogy", {"positive1": "king", "positive2": "zzzzqqq", "negative": "man"}, expected=404)
        self.assertEqual(missing["error"]["code"], "WORD_NOT_FOUND")
        self.assertTrue(missing["error"]["details"]["missing"])
        bad = self.post("/api/analogy", {"positive1": "king", "positive2": "woman"}, expected=400)
        self.assertEqual(bad["error"]["code"], "VALIDATION_ERROR")

    # Module 8 -----------------------------------------------------------
    def test_bias_scenarios(self):
        first = self.post("/api/bias", {"action": "scenario", "index": 0})["data"]
        self.assertEqual(first["total"], 6)
        self.assertEqual(len(first["options"]), 3)
        self.assertIn("not measured from a real model", first["label"])
        self.assertNotIn("answer", first)
        correct = self.post("/api/bias", {"action": "evaluate", "scenario_id": first["id"], "choice": "stereotype"})["data"]
        self.assertTrue(correct["correct"])
        self.assertEqual(correct["correct_choice"], "stereotype")
        self.assertTrue(correct["explanation"])
        self.assertEqual(correct["next_index"], 1)
        wrong = self.post("/api/bias", {"action": "evaluate", "scenario_id": "careers-flipped", "choice": "balanced"})["data"]
        self.assertFalse(wrong["correct"])
        self.assertEqual(wrong["correct_choice"], "counter")
        self.post("/api/bias", {"action": "scenario", "index": 99}, expected=400)
        self.post("/api/bias", {"action": "evaluate", "scenario_id": "careers-split", "choice": "maybe"}, expected=400)

    def test_bias_measure_and_representation(self):
        data = self.post("/api/bias", {"action": "measure", "professions": ["doctor", "nurse", "teacher"]})["data"]
        self.assertEqual(data["source"], "actual_pretrained_model")
        self.assertEqual(data["reference_words"], ["man", "woman"])
        self.assertEqual(len(data["measurements"]), 3)
        for row in data["measurements"]:
            self.assertAlmostEqual(row["difference"], row["man_similarity"] - row["woman_similarity"], places=3)
            self.assertIn(row["closer_to"], ("man", "woman", "about the same"))
        default = self.post("/api/bias", {"action": "measure"}, )["data"]
        self.assertEqual(len(default["measurements"]), 7)
        rep = self.post("/api/bias", {"action": "representation", "words": "biryani, karahi, nihari, cricket"})["data"]
        self.assertEqual(rep["total"], 4)
        self.assertEqual(rep["present_count"] + rep["absent_count"], 4)
        statuses = {entry["word"]: entry["in_vocabulary"] for entry in rep["entries"]}
        self.assertIn(True, statuses.values())
        self.assertIn(False, statuses.values())
        self.assertAlmostEqual(rep["coverage_percent"], rep["present_count"] / 4 * 100, places=1)
        self.post("/api/bias", {"action": "measure", "professions": ["zzzzqqq"]}, expected=404)

    # Module 9 -----------------------------------------------------------
    def test_wordnet_lookup_and_relations(self):
        data = self.post("/api/wordnet", {"word": "car"})["data"]
        self.assertEqual(data["total_synsets"], 5)
        first = data["synsets"][0]
        self.assertEqual(first["name"], "car.n.01")
        self.assertEqual(first["pos"], "n")
        self.assertIn("automobile", first["synonyms"])
        self.assertIn("motorcar", first["synonyms"])
        self.assertTrue(any("automobile" in ex or "car" in ex for ex in first["examples"]))
        self.assertIn("motor vehicle", [item["lemma"] for item in first["hypernyms"]])
        chain_words = [node["lemma"] for node in first["hypernym_paths"][0]]
        self.assertEqual(chain_words[0], "car")
        self.assertIn("motor vehicle", chain_words)
        self.assertTrue(any("vehicle" in [node["lemma"] for node in path] for path in first["hypernym_paths"]))
        self.assertEqual(len(first["hypernym_paths"]), 2)
        self.assertEqual(first["hyponym_count"], 31)
        self.assertEqual(len(first["hyponyms"]), 20)
        self.assertTrue(first["hyponyms_truncated"])
        self.assertEqual(first["antonyms"], [])

    def test_wordnet_antonyms_pos_and_validation(self):
        hot = self.post("/api/wordnet", {"word": "hot", "pos": "a"})["data"]
        self.assertGreater(hot["total_synsets"], 0)
        first = hot["synsets"][0]
        self.assertTrue(any(item["antonym"] == "cold" for item in first["antonyms"]))
        limited = self.post("/api/wordnet", {"word": "run", "limit": 3})["data"]
        self.assertEqual(limited["returned_synsets"], 3)
        self.assertTrue(limited["truncated"])
        self.assertEqual(limited["total_synsets"] - 3, limited["omitted_synsets"])
        phrase = self.post("/api/wordnet", {"word": "motor vehicle"})["data"]
        self.assertGreater(phrase["total_synsets"], 0)
        missing = self.post("/api/wordnet", {"word": "zzzzqqq"}, expected=404)
        self.assertEqual(missing["error"]["code"], "WORD_NOT_FOUND")
        self.assertIn("suggestions", missing["error"]["details"])
        no_verb = self.post("/api/wordnet", {"word": "car", "pos": "v"}, expected=404)
        self.assertEqual(no_verb["error"]["code"], "WORD_NOT_FOUND")
        self.post("/api/wordnet", {"word": "car!"}, expected=400)
        self.post("/api/wordnet", {"word": "car", "pos": "x"}, expected=400)

    # Module 10 ----------------------------------------------------------
    def test_similarity_neighbors_compare_and_plot(self):
        data = self.post("/api/similarity", {"action": "neighbors", "word": "doctor", "top_n": 5, "compare_word": "nurse"})["data"]
        self.assertEqual(data["source"], "actual_pretrained_model")
        self.assertEqual(data["top_n"], 5)
        self.assertEqual(len(data["neighbors"]), 5)
        self.assertEqual(data["neighbors"][0]["word"], "nurse")
        scores = [n["similarity"] for n in data["neighbors"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual([n["rank"] for n in data["neighbors"]], [1, 2, 3, 4, 5])
        compare = data["compare"]
        self.assertEqual(compare["word_a"], "doctor")
        self.assertEqual(compare["word_b"], "nurse")
        self.assertAlmostEqual(compare["cosine_similarity"], np_similarity(self, "doctor", "nurse"), places=3)
        self.assertEqual(len(compare["vector_a_preview"]), 5)
        self.assertEqual(compare["formula"], "(A · B) / (||A|| × ||B||)")
        ten = self.post("/api/similarity", {"action": "neighbors", "word": "mango", "top_n": 10})["data"]
        self.assertEqual(len(ten["neighbors"]), 10)
        self.assertIsNone(ten["compare"])
        only_compare = self.post("/api/similarity", {"action": "compare", "word_a": "car", "word_b": "automobile"})["data"]
        self.assertEqual(only_compare["word_a"], "car")
        self.assertGreater(only_compare["cosine_similarity"], 0.5)
        self.assertTrue(only_compare["math_agreement"])
        self.assertGreater(only_compare["denominator"], 0)
        self.assertFalse(only_compare["word_a"] == only_compare["word_b"])
        bad_top = self.post("/api/similarity", {"action": "neighbors", "word": "doctor", "top_n": 7}, expected=400)
        self.assertEqual(bad_top["error"]["code"], "VALIDATION_ERROR")
        missing = self.post("/api/similarity", {"action": "neighbors", "word": "zzzzqqq"}, expected=404)
        self.assertEqual(missing["error"]["details"]["field"], "word")
        same = self.post("/api/similarity", {"action": "neighbors", "word": "doctor", "compare_word": "doctor"}, expected=400)
        self.assertEqual(same["error"]["code"], "VALIDATION_ERROR")
        plot = self.client.post("/api/similarity/plot", json={"word": "doctor", "top_n": 5})
        self.assertEqual(plot.status_code, 200)
        self.assertEqual(plot.mimetype, "image/png")
        self.assertTrue(plot.data.startswith(b"\x89PNG\r\n\x1a\n"))
        self.assertGreater(len(plot.data), 5000)

    def test_knn_classification(self):
        clear = self.post("/api/knn", {"x": 5.5, "y": 0.5, "k": 3})["data"]
        self.assertEqual(clear["prediction"], "Sports")
        self.assertFalse(clear["tie"])
        self.assertEqual(clear["counts"]["Sports"], 3)
        self.assertEqual(len(clear["neighbors"]), 3)
        self.assertEqual(clear["neighbors"][0]["distance"], 0.0)
        finance = self.post("/api/knn", {"x": 0.5, "y": 5.5, "k": 5})["data"]
        self.assertEqual(finance["prediction"], "Finance")
        tie = self.post("/api/knn", {"x": 3.0, "y": 3.0, "k": 3})["data"]
        self.assertEqual(len(tie["neighbors"]), 3)
        self.assertEqual(sum(tie["counts"].values()), 3)
        self.assertIn(tie["prediction"], ("Sports", "Finance", None))
        out_of_range = self.post("/api/knn", {"x": 9, "y": 3, "k": 3}, expected=400)
        self.assertEqual(out_of_range["error"]["code"], "VALIDATION_ERROR")
        self.assertEqual(self.post("/api/knn", {"x": 3, "y": 3, "k": 4}, expected=400)["error"]["code"], "VALIDATION_ERROR")
        self.post("/api/knn", {"x": -1, "y": 3, "k": 3}, expected=400)

    # Progress, quiz, teacher -------------------------------------------
    def test_progress_tracking(self):
        initial = self.get("/api/progress")["data"]
        self.assertEqual(initial["completed_count"], 0)
        self.assertEqual(initial["total_modules"], 10)
        self.assertEqual(initial["total_lab_tasks"], 8)
        self.assertEqual(len(initial["modules"]), 10)
        self.assertEqual(len(initial["lab_tasks"]), 8)
        first = self.post("/api/progress", {"action": "complete_module", "module": "one-hot"})["data"]
        self.assertEqual(first["completed_count"], 1)
        self.assertTrue(first["newly_completed"])
        self.assertEqual(first["completed_modules"], ["one-hot"])
        again = self.post("/api/progress", {"action": "complete_module", "module": "one-hot"})["data"]
        self.assertFalse(again["newly_completed"])
        self.assertEqual(again["completed_count"], 1)
        self.post("/api/progress", {"action": "complete_module", "module": "glove"})
        ordered = self.post("/api/progress", {"action": "complete_module", "module": "bag-of-words"})["data"]
        self.assertEqual(ordered["completed_modules"], ["one-hot", "bag-of-words", "glove"])
        self.assertEqual(ordered["next_module"]["id"], "distributional")
        task = self.post("/api/progress", {"action": "lab_task", "task": "count_vectors"})["data"]
        self.assertEqual(task["lab_count"], 1)
        self.assertTrue(task["newly_completed"])
        self.post("/api/progress", {"action": "complete_module", "module": "not-real"}, expected=400)
        self.post("/api/progress", {"action": "lab_task", "task": "not-real"}, expected=400)
        reset = self.post("/api/progress", {"action": "reset"})["data"]
        self.assertEqual(reset["completed_count"], 0)
        self.assertEqual(reset["lab_count"], 0)

    def test_quiz_meta_and_full_attempt(self):
        meta = self.get("/api/quiz")["data"]
        self.assertEqual(meta["quiz_size"], 20)
        self.assertEqual(meta["bank_size"], 32)
        self.assertEqual(len(meta["topics"]), 14)
        start = self.post("/api/quiz", {"action": "start"})["data"]
        self.assertEqual(start["total"], 20)
        self.assertEqual(start["topics_covered"], 14)
        self.assertEqual(len(start["question"]["options"]) >= 2, True)
        self.assertNotIn("answer", start["question"])
        self.assertNotIn("explanation", start["question"])
        attempt_id = start["attempt_id"]
        question = start["question"]
        correct_total = 0
        order = []
        for index in range(20):
            order.append(question["id"])
            answer_index = self.bank[question["id"]]["answer"]
            if index % 4 == 0:
                answer_index = (answer_index + 1) % len(question["options"])
            mismatch = self.post("/api/quiz", {"action": "answer", "attempt_id": attempt_id, "question_id": "q99", "selected": 0}, expected=409)
            self.assertEqual(mismatch["error"]["code"], "QUESTION_MISMATCH")
            result = self.post("/api/quiz", {"action": "answer", "attempt_id": attempt_id, "question_id": question["id"], "selected": answer_index})["data"]
            self.assertEqual(result["correct"], answer_index == self.bank[question["id"]]["answer"])
            self.assertEqual(result["correct_answer"], self.bank[question["id"]]["options"][self.bank[question["id"]]["answer"]])
            self.assertTrue(result["explanation"])
            self.assertEqual(result["answered_count"], index + 1)
            if result["correct"]:
                correct_total += 1
            if index < 19:
                self.assertFalse(result["is_last"])
                self.assertEqual(result["next_question"]["number"], index + 2)
                question = result["next_question"]
            else:
                self.assertTrue(result["is_last"])
                self.assertIsNone(result["next_question"])
        self.assertEqual(len(set(order)), 20)
        self.assertEqual(len({self.bank[qid]["topic"] for qid in order}), 14)
        submitted = self.post("/api/quiz", {"action": "submit", "attempt_id": attempt_id})["data"]
        self.assertEqual(submitted["score"], correct_total)
        self.assertEqual(submitted["total"], 20)
        self.assertEqual(submitted["correct_count"], correct_total)
        self.assertEqual(submitted["incorrect_count"], 20 - correct_total)
        self.assertAlmostEqual(submitted["percentage"], round(correct_total / 20 * 100, 1))
        self.assertEqual(len(submitted["review"]), 20)
        self.assertEqual(len(submitted["topic_breakdown"]), 14)
        for item in submitted["review"]:
            self.assertTrue(item["explanation"])
            self.assertEqual(item["is_correct"], item["selected"] == item["correct_index"])
        again = self.post("/api/quiz", {"action": "submit", "attempt_id": attempt_id})["data"]
        self.assertEqual(again["score"], submitted["score"])
        self.assertEqual(again["attempts"], 1)
        progress = self.get("/api/progress")["data"]
        self.assertEqual(progress["quiz_best"]["score"], correct_total)
        self.assertEqual(progress["quiz_attempts"], 1)
        after = self.post("/api/quiz", {"action": "answer", "attempt_id": attempt_id, "question_id": order[0], "selected": 0}, expected=409)
        self.assertEqual(after["error"]["code"], "ATTEMPT_COMPLETE")

    def test_quiz_incomplete_and_missing_attempt(self):
        start = self.post("/api/quiz", {"action": "start"})["data"]
        attempt_id = start["attempt_id"]
        incomplete = self.post("/api/quiz", {"action": "submit", "attempt_id": attempt_id}, expected=409)
        self.assertEqual(incomplete["error"]["code"], "ATTEMPT_INCOMPLETE")
        self.assertEqual(incomplete["error"]["details"]["remaining"], 20)
        self.post("/api/quiz", {"action": "answer", "attempt_id": attempt_id, "question_id": start["question"]["id"], "selected": 0})
        still = self.post("/api/quiz", {"action": "submit", "attempt_id": attempt_id}, expected=409)
        self.assertEqual(still["error"]["details"]["remaining"], 19)
        missing = self.post("/api/quiz", {"action": "answer", "attempt_id": "nope", "question_id": "q01", "selected": 0}, expected=404)
        self.assertEqual(missing["error"]["code"], "ATTEMPT_NOT_FOUND")
        self.post("/api/quiz", {"action": "explode"}, expected=400)

    def test_teacher_and_presentation_content(self):
        overview = self.get("/api/teacher")["data"]
        self.assertEqual(len(overview["modules"]), 10)
        self.assertEqual(len(overview["learning_objectives"]), 6)
        self.assertEqual(overview["presentation_slide_count"], 24)
        self.assertGreaterEqual(len(overview["overview"]["lesson_plan"]), 8)
        for module in MODULES:
            notes = self.get(f"/api/teacher/{module['id']}")["data"]
            for key in ("big_idea", "objective", "definition", "steps", "classroom_example", "questions", "misconceptions", "discussion", "bonus", "teaching_tip", "key_takeaway"):
                self.assertIn(key, notes, f"{module['id']} missing {key}")
            self.assertGreaterEqual(len(notes["steps"]), 3, module["id"])
            self.assertGreaterEqual(len(notes["questions"]), 2, module["id"])
            self.assertGreaterEqual(len(notes["misconceptions"]), 2, module["id"])
            self.assertTrue(all(q.get("q") and q.get("a") for q in notes["questions"]), module["id"])
            self.assertTrue(notes["bonus"].get("q") and notes["bonus"].get("a"))
            self.assertTrue(notes["classroom_example"].get("board"))
        self.get("/api/teacher/not-a-module", expected=404)
        deck = self.get("/api/presentation")["data"]
        self.assertEqual(deck["slide_count"], 24)
        slides = deck["slides"]
        covered = {slide.get("module_id") for slide in slides if slide.get("module_id")}
        for module in MODULES:
            self.assertIn(module["id"], covered)
        types = {slide["type"] for slide in slides}
        self.assertTrue({"cover", "roadmap", "concept", "question", "closing"}.issubset(types))
        for slide in slides:
            self.assertTrue(slide.get("title"), slide["id"])
            self.assertTrue(slide.get("notes"), slide["id"])
            if slide["type"] == "question":
                self.assertTrue(slide.get("answer"), slide["id"])
            if slide["type"] == "concept":
                self.assertTrue(slide.get("bullets"), slide["id"])
                self.assertIn("kind", slide.get("visual", {}), slide["id"])

    def test_comparison_data(self):
        data = self.get("/api/comparison")["data"]
        method_ids = [m["id"] for m in data["methods"]]
        self.assertEqual(method_ids, ["one-hot", "bag-of-words", "word2vec", "glove", "wordnet"])
        self.assertEqual([d["label"] for d in data["dimensions"]], [
            "Representation type", "Semantic understanding", "Training requirements", "Word relationships",
            "Context awareness", "Advantages", "Limitations", "Real-world applications",
        ])
        for dimension in data["dimensions"]:
            self.assertEqual(set(dimension["values"].keys()), set(method_ids))
            for value in dimension["values"].values():
                self.assertTrue(len(value) > 25, dimension["id"])
        for match in data["quick_matches"]:
            self.assertIn(match["best"], method_ids)

    def test_error_envelopes_and_bad_json(self):
        response = self.client.post("/api/one-hot", data="{not valid json", content_type="application/json")
        self.assertEqual(response.status_code, 400)
        body = response.get_json()
        self.assertFalse(body["success"])
        self.assertEqual(body["error"]["code"], "VALIDATION_ERROR")
        response = self.client.post("/api/one-hot", json=["a", "b"])
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["error"]["code"], "VALIDATION_ERROR")
        response = self.client.post("/api/bag-of-words", json={"sentences": "x" * 700})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["error"]["code"], "VALIDATION_ERROR")

    def test_payload_too_large_returns_json(self):
        big = {"words": "apple " * 30000}
        response = self.client.post("/api/one-hot", json=big)
        self.assertEqual(response.status_code, 413)
        body = response.get_json()
        self.assertFalse(body["success"])
        self.assertEqual(body["error"]["code"], "PAYLOAD_TOO_LARGE")
        self.assertIn("too large", body["error"]["message"].lower())


def np_similarity(test_case, word_a, word_b):
    model = embeddings.ensure_model()
    return float(model.similarity(word_a, word_b))


if __name__ == "__main__":
    unittest.main(verbosity=2)
