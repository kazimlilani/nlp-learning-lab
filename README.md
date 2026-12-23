# NLP Learning Lab — Words Have Meaning

**Week 11 · Part C — From Meaning to Context to Large Language Models**

A complete, interactive Flask web application for university students to learn and experiment with Natural Language Processing. Every demonstration runs real Python NLP code (scikit-learn, Gensim, NLTK, NumPy, Pandas and Matplotlib) — no paid APIs, no API keys, no login and no database.

---

## 1. Quick start on Windows (PowerShell)

> Requires **Python 3.11 or newer** (tested with Python 3.12.10 on Windows). Verify with `python --version` or `py -3.12 --version`.
> If `python` opens the Microsoft Store, use `py -3.12` instead of `python` below.

```powershell
# Step 1 — Create a virtual environment in the project folder
py -3.12 -m venv .venv

# Step 2 — Activate the environment
.\.venv\Scripts\Activate.ps1
# If PowerShell blocks scripts, run this for the current window, then activate again:
#   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass

# Step 3 — Install dependencies
python -m pip install --upgrade pip
pip install -r requirements.txt

# Step 4 — Download NLTK WordNet + pretrained GloVe vectors (about 66 MB, one time)
python download_assets.py

# Step 5 — Run the Flask application
python app.py

# Step 6 — Open the application in your browser
# http://127.0.0.1:5000
```

**Command Prompt (cmd.exe)** activation is `.venv\Scripts\activate.bat`; the remaining steps are the same.

### Already have the dependencies and datasets cached?

```powershell
.\.venv\Scripts\python.exe app.py
```

If port **5000** is already used by another program on the PC, the app automatically tries the next free port (for example **5001**) and prints the URL to open in the terminal. Stop the server with `Ctrl + C`.

> `download_assets.py` is recommended before class so the first GloVe load and WordNet lookup are instant. If you skip it, the app still works: modules load their datasets on demand, and the embedding modules show a clear loading indicator (the first GloVe load can take around a minute on a slow connection). If a download fails, the API returns a clear `MODEL_UNAVAILABLE` / `WORDNET_UNAVAILABLE` message instead of crashing; run `python download_assets.py` and retry.
>
> **Shortcut after setup:** you can also double-click `start_lab.bat` in the project folder. It uses the project's virtual environment directly and starts the server, printing the URL in its window. Keep that window open while using the app; close it to stop the server.

### Present in class or to your team (web + PDF)

Once the app is running, open the printed base URL (for example `http://127.0.0.1:5001` if port 5000 is busy). Every practical route is one click away:

| Resource | URL | Notes |
|---|---|---|
| **PDF slide deck** | [`static/slides/NLP_Learning_Lab_Week11_Slides.pdf`](static/slides/NLP_Learning_Lab_Week11_Slides.pdf) (or `/static/slides/NLP_Learning_Lab_Week11_Slides.pdf` in the running app) | 26-slide, 16:9 print-ready deck covering the learning journey, all 10 modules, live practical URLs and QR codes. |
| **Web Presentation Mode** | `/presentation` | 24 interactive projector slides with speaker notes, overview and answer reveal. |
| **Practical Lab** | `/lab` | 8 tracked hands-on tasks on your own corpus. |
| **Knowledge Quiz** | `/quiz` | 20 randomised questions from a 32-question bank. |
| **Teacher Mode** | `/teacher` | Lesson guide and teaching notes for all 10 modules. |
| **One-Hot practical demo** | `/one-hot` | Clickable formula cards and plain-English easy walkthrough. |

> **Sharing with a remote team:** `127.0.0.1` only works on the computer running the app. Classmates or teammates on other devices should clone the repository and run it locally, or you can deploy it / open a tunnel and rebuild the PDF with your public base URL set:
> `LAB_BASE_URL=https://your-public-url python scripts/export_slides_pdf.py` (requires `pip install playwright qrcode`, then `playwright install chromium`).

---

## 2. What the application includes

| Area | What students and teachers can do |
|---|---|
| **Dashboard** | Welcome hero, Week 11 learning objectives, total learning modules (10), completed modules, practical exercises (8 tracked lab tasks), knowledge assessment best score, live session progress doughnut, reusable 10-step learning journey (`One-Hot Encoding → Bag of Words → Distributional Hypothesis → Word Embeddings → Word2Vec → GloVe → Analogy Reasoning → Bias → WordNet → Nearest Neighbours`), session reset. |
| **Module 1 · One-Hot Encoding** | Enter words → vocabulary and 0/1 vectors, active positions highlighted, dimensions, sparsity, norms, matrix/storage accounting, difference between any two vectors (dot product, cosine, Hamming, L1, L2), CSV export. **Clickable formula cards** open plain-English, step-by-step calculations with the student's own numbers; the complete trace has an **Easy explanation** mode (default, formulas optional) and a **Full formulas** mode. |
| **Module 2 · Bag of Words** | `CountVectorizer` on student sentences → vocabulary, word frequencies (table + Chart.js chart), document-term matrix heatmap, sparse vectors, explicit One-Hot vs Bag-of-Words comparison table. |
| **Module 3 · Distributional Hypothesis** | Tokenisation, stop-word removal and configurable context windows around a chosen target → occurrences table, context frequency bars, radial context network (SVG), words with similar context profiles, shared contexts. Supports the Doctor / Nurse / Teacher sample. |
| **Module 4 · Word Embeddings** | Clearly labelled **hand-crafted 2D illustration** (NOT trained) + optional **real pretrained GloVe** explorer. Load the model once, inspect a word's 50 real dimensions: first 10 values, all-50 bar chart, norm, and eight nearest neighbours. |
| **Module 5 · Word2Vec** | Interactive CBOW and Skip-Gram architecture diagrams (HTML/CSS/JS, layer highlighting, examples “The cat is drinking milk” and “Doctor → Hospital, Patients, Medicine, Treatment”), plus a real editable-corpus Gensim `Word2Vec` training demo with CBOW/Skip-Gram selection, dimensions, window, epochs and focus word. Displays training sentences, vocabulary, dimensions, similarity scores, nearest words, and supports exploring another word after training. |
| **Module 6 · GloVe** | Builds a symmetric word × word co-occurrence matrix in Python (configurable window, optional stop-word removal), highlights related words on click, shows similar co-occurrence rows (Apple ↔ Mango without direct co-occurrence), and separately compares words using the **real pretrained GloVe** model. |
| **Module 7 · Analogy Reasoning** | Positive 1 + Positive 2 − Negative vector arithmetic with Gensim `most_similar()` on real GloVe vectors. Presets include King − Man + Woman ≈ Queen and Doctor − Hospital + School ≈ Teacher; custom analogies, top-five results with cosine scores, score gap, and careful notes that analogies are approximate and corpus-dependent. |
| **Module 8 · Bias in Embeddings** | Illustrative “Association Detective” cards (explicitly **hand-written, not model output**) covering gender/occupational stereotypes, cultural bias and balanced examples; plus **real measured** cosine similarities between chosen professions and `man`/`woman` in GloVe; plus a vocabulary coverage check using local cultural words; plus the discussion **“Can AI be fair if its training data is biased?”** with evaluation and mitigation recommendations. |
| **Module 9 · WordNet** | NLTK WordNet lookup by part of speech: synsets, definitions, examples, synonyms, direct hypernyms, hypernym chains, hyponyms and antonyms; plus a WordNet vs Word2Vec vs GloVe comparison table. Try `car`, `hot`, `run`, `bank`. |
| **Module 10 · Nearest Neighbour Similarity** | Real GloVe top-5 / top-10 nearest words with Chart.js bar chart, ranked table, optional two-word cosine comparison with every step of `(A · B) / (‖A‖ × ‖B‖)` computed in Python with NumPy, downloadable Matplotlib PNG chart, and an interactive 2-D **k-NN classification playground** with a hand-crafted labelled dataset (k = 1, 3, 5, 7). |
| **Comparison Table** | One-Hot, Bag of Words, Word2Vec, GloVe and WordNet across eight dimensions (representation type, semantic understanding, training requirements, word relationships, context awareness, advantages, limitations, real-world applications), plus a five-scenario “Which representation fits?” activity. |
| **Practical Lab** | Bring your own corpus (or load one of three Pakistan-themed samples) and run all tools in one workbench: Count Vectors, Word Contexts, Co-occurrence Counts, Embeddings, Similar Words, Analogies and Compare Words. An 8-task checklist is tracked in the session and on the dashboard. |
| **Knowledge Quiz** | 20 randomised questions per attempt drawn from a **32-question bank**; every attempt covers all 14 topics at least once. One question at a time, immediate feedback and explanations, live score, final percentage ring, grade, pass/fail (60% pass mark), per-topic breakdown, filterable review (all / incorrect only), restart with a new random set. |
| **Teacher Mode** | Instructor overview (lesson plan, materials, assessment, teaching principles), full notes for every module: objective, big idea, simple definition, step-by-step explanation, classroom example with board notes, questions to ask students with revealable expected answers, common misconceptions (myth/reality), discussion questions, bonus question with answer, teaching tip and key takeaway. |
| **Presentation Mode** | Standalone 24-slide projector deck (`/presentation`) with keyboard navigation, revealable expected answers, speaker notes (`N`), slide overview (`O`), fullscreen (`F`), dark/light theme toggle, deep links (`?module=one-hot`, `?slide=3`), and a direct PDF download button. |
| **PDF Slide Deck** | Print-ready **26-slide, 16:9 PDF** covering the full learning journey, every module with measured examples, live practical URLs and clickable links, repo QR codes, classroom flow, key takeaways and exit ticket. Downloadable at `/static/slides/NLP_Learning_Lab_Week11_Slides.pdf` and linked from Presentation Mode and Teacher Mode. |

Every interactive result is computed by Python. Nothing is a static mock-up.

---

## 3. Illustrations vs measurements — an important classroom distinction

The interface makes this distinction visible everywhere:

- **Illustrative / educational examples** (always labelled): the 2-D word-embedding coordinates in Module 4, the six association cards in Module 8, and the k-NN training points in Module 10. These were hand-written by a teacher to make concepts visible. They were **not** trained on a corpus and are **not** measurements of any model.
- **Measured from pretrained GloVe** (always badged): vector values, norms, nearest neighbours, cosine comparisons, analogies, profession↔gender associations, GloVe similarity matrices and vocabulary coverage. These are computed live from `glove-wiki-gigaword-50` loaded by Gensim.
- **Curated WordNet data**: definitions, synsets and lexical relations come from the NLTK WordNet corpus — a human-curated lexical database, not a statistical embedding.
- **Classroom count matrices** (Bag of Words, GloVe co-occurrence) are computed from the student's sentences and are explicitly **not** trained embeddings.

No similarity score is hard-coded in the frontend.

---

## 4. Project structure

```
wordmeaning/
├── app.py                      # Flask app factory, page routes, error handlers, port fallback
├── download_assets.py          # Pre-download NLTK WordNet + pretrained GloVe (Windows-friendly)
├── requirements.txt
├── README.md
├── .gitignore
│
├── data/
│   ├── samples.json            # Editable sample words, sentences, corpora, presets, k-NN defaults
│   ├── quiz_questions.json     # 32-question bank with topics, types, options, answers, explanations
│   ├── teacher_notes.json      # Instructor overview + teaching notes for all 10 modules
│   └── presentation.json       # 24-slide projector deck
│
├── modules/                    # Python backend (each module = logic + Flask API blueprint)
│   ├── catalog.py              # Module catalogue, lab tasks, objectives, inline icon set
│   ├── common.py               # Validation, tokenisation, stop words, cosine similarity, suggestions
│   ├── errors.py               # APIError hierarchy
│   ├── one_hot.py              # /api/one-hot, /api/one-hot/export
│   ├── bag_of_words.py         # CountVectorizer + Pandas summary
│   ├── distributional.py       # Context windows, profiles, similar context words
│   ├── embeddings.py           # Thread-safe GloVe loader, model cache, illustrative 2-D data, lookup
│   ├── word2vec.py             # CBOW/Skip-Gram Gensim training + model cache + exploration
│   ├── glove.py                # Co-occurrence count matrix + pretrained similarity comparison
│   ├── analogy.py              # Vector arithmetic via Gensim most_similar
│   ├── bias.py                 # Illustrative scenarios + measured profession/gender + coverage checks
│   ├── wordnet.py              # NLTK WordNet lookup with lazy corpus download + helpful errors
│   ├── similarity.py           # Nearest neighbours, explicit NumPy cosine compare, Matplotlib PNG, k-NN
│   ├── comparison.py           # Comparison matrix data
│   ├── quiz.py                 # Randomised attempts, server-side scoring, explanations, session best
│   ├── teacher.py              # Teacher notes + presentation slide APIs
│   ├── progress.py             # Session progress API (signed-cookie session)
│   └── meta.py                 # Samples, catalog, health
│
├── templates/                  # Jinja2 templates (base + sidebar/topbar + 16 pages + partials)
├── static/
│   ├── css/style.css           # Design tokens, fonts, shell, buttons, cards, dark mode
│   ├── css/pages.css           # Dashboard, module workspaces, lab, quiz, teacher, presentation styles
│   ├── js/app.js               # Theme, sidebar, API wrapper, toasts, modals, progress, charts helpers
│   ├── js/pages/*.js           # One script per page
│   ├── fonts/                  # Local WOFF2 fonts (Sora, Plus Jakarta Sans, JetBrains Mono)
│   ├── vendor/                 # Local Bootstrap 5.3.3 and Chart.js 4.4.7 (works offline)
│   ├── slides/                 # NLP_Learning_Lab_Week11_Slides.pdf (26-slide deck)
│   └── images/favicon.svg
│
├── scripts/
│   ├── export_slides_pdf.py    # Rebuilds the PDF deck from HTML using Playwright (Chromium)
│   └── slides_print.css        # Print/PDF stylesheet for the 1280 x 720 slides
│
├── tests/test_api.py           # 29 backend/API tests (unittest)
├── instance/model_cache/       # Created locally: fast mmap cache of the pretrained vectors (git-ignored)
└── .venv/                      # Your local virtual environment (git-ignored)
```

---

## 5. Running and configuring

### Normal run

```powershell
python app.py
```

- URL: `http://127.0.0.1:5000` (or the next free port printed in the terminal if 5000 is busy).
- The server binds to `127.0.0.1` only (local machine).
- At startup, a background thread begins warming the GloVe model, so the early modules feel instant when a student reaches Module 4.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | Preferred port. If it is busy, the next free port is chosen automatically. |
| `NLP_LAB_PRELOAD` | `1` (when run via `python app.py`) | Set to `0` to disable the background GloVe warm-up. |
| `FLASK_DEBUG` | `0` | Set to `1` for Flask debug mode (the reloader is kept off so large models are not loaded twice). |
| `NLP_LAB_SECRET_KEY` | local development value | Change this to any long random string if you expose the app beyond localhost; used to sign the session cookie. |

PowerShell example for a different port:

```powershell
$env:PORT="8080"; python app.py
```

### Tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

- 29 tests cover every API endpoint, validation and error envelopes, expected one-hot vectors, the full one-hot derivation/walkthroughs, CSV export, CountVectorizer output, distributional recovery, model loading/lookup, Word2Vec training/exploration, GloVe matrices, analogies, bias scenarios/measurement/coverage, WordNet relations, cosine similarity + PNG plot, k-NN, progress tracking, a complete 20-question quiz attempt, teacher/presentation content, payload limits and page rendering.
- Backend tests require the datasets prepared by `download_assets.py` (WordNet and GloVe).
- The frontend was additionally verified end-to-end in a real Chromium browser (desktop and mobile viewports, light and dark themes): every interactive tool, modal, download, quiz flow, lab checklist, teacher guide and presentation control was exercised.

---

## 6. API reference

All JSON endpoints return the same envelope:

```json
{ "success": true, "data": { } }
```

Errors use an HTTP 4xx/5xx status and:

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "A beginner-friendly explanation", "details": { } } }
```

### NLP module endpoints

| Method | Endpoint | Body (main fields) | Notes |
|---|---|---|---|
| POST | `/api/one-hot` | `words` (string/list), optional `compare_a`, `compare_b` | Vocabulary, vectors, sparsity, vector difference |
| POST | `/api/one-hot/export` | `words` | Returns `text/csv` (`one_hot_vectors.csv`) |
| POST | `/api/bag-of-words` | `sentences` (line-separated string/list) | scikit-learn `CountVectorizer` |
| POST | `/api/distributional` | `sentences`, `target`, `window` (1–5) | Omit `target` to list `available_targets` |
| POST | `/api/embeddings` | `{"action":"illustrative"}` or `{"action":"lookup","word":"..."}` | Lookup uses the real GloVe model |
| POST | `/api/word2vec` | `{"action":"train", "corpus", "architecture", "vector_size", "window", "epochs", "focus_word"}` or `{"action":"explore","model_id","word","compare_word"}` | Keeps the 12 most recent trained models |
| POST | `/api/glove` | `{"action":"cooccurrence","sentences","window","ignore_stopwords"}` or `{"action":"pretrained","words"}` | Count matrix vs measured GloVe similarity |
| POST | `/api/analogy` | `positive1`, `positive2`, `negative` | Top five nearest words, input words excluded |
| POST | `/api/bias` | `{"action":"scenario","index"}` · `{"action":"evaluate","scenario_id","choice"}` · `{"action":"measure","professions"}` · `{"action":"representation","words"}` | Scenario grading + real GloVe measurements |
| POST | `/api/wordnet` | `word`, `pos` (`all`,`n`,`v`,`a`,`r`), `limit` | NLTK WordNet; corpus loaded lazily |
| POST | `/api/similarity` | `{"action":"neighbors","word","top_n":5|10,"compare_word"?}` or `{"action":"compare","word_a","word_b"}` | Neighbours + explicit NumPy cosine comparison |
| POST | `/api/similarity/plot` | `word`, `top_n` | Downloads a Matplotlib PNG bar chart |
| POST | `/api/knn` | `x`, `y` (0–7), `k` (`1`,`3`,`5`,`7`) | Illustrative labelled 2-D k-NN vote |
| GET | `/api/samples`, `/api/catalog`, `/api/health` | — | Metadata and sample data |
| GET | `/api/comparison` | — | Methods, dimensions, quick-match scenarios |

### Model & session endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/model/status` | Current GloVe loader state (`not_loaded`, `loading`, `loaded`, `error`), dimensions, vocab size, cache info |
| POST | `/api/model/load` | Loads the cached/downloaded GloVe model once (thread-safe); later calls are instant |
| GET | `/api/progress` | Completed modules, lab tasks, quiz best, attempts, percentages |
| POST | `/api/progress` | `complete_module`, `lab_task`, or `reset` |
| GET | `/api/quiz` | Quiz metadata (size, bank size, topics) |
| POST | `/api/quiz` | `start`, `answer`, `submit` |
| GET | `/api/teacher` · `/api/teacher/<module_id>` | Instructor overview + per-module teaching notes |
| GET | `/api/presentation` | 24-slide projector deck |

The frontend calls only these local Flask endpoints. Error codes include `VALIDATION_ERROR` (400), `WORD_NOT_FOUND` (404, with spelling suggestions), `MODEL_NOT_FOUND` (404), `ATTEMPT_NOT_FOUND` / `ATTEMPT_INCOMPLETE` / `QUESTION_MISMATCH` / `ATTEMPT_COMPLETE` (409), `PAYLOAD_TOO_LARGE` (413), `MODEL_UNAVAILABLE` (503) and `WORDNET_UNAVAILABLE` (503).

---

## 7. How some technical pieces work

### Pretrained GloVe (`glove-wiki-gigaword-50`)

- 400,000 words × 50 dimensions; trained on Wikipedia (2014) + Gigaword 5; downloaded through `gensim.downloader`.
- **Loaded once per server process** behind a lock; concurrent requests wait for the same load instead of duplicating it.
- On first load, the model is also saved to `instance/model_cache/glove-wiki-gigaword-50.kv` (+ `.vectors.npy`). Later server starts load that cache with `mmap` in well under a second instead of decompressing the 66 MB archive again.
- Raw data location: `~/gensim-data` (on Windows `C:\Users\<you>\gensim-data`), managed by Gensim.
- If loading fails (no cache and no internet), API responses use `MODEL_UNAVAILABLE` with instructions. Non-embedding tools keep working offline.

### NLTK WordNet

- Corpora: `wordnet` and `omw-1.4`, downloaded by `download_assets.py` or lazily on first lookup.
- If the corpus is missing and cannot be downloaded, the API returns `WORDNET_UNAVAILABLE` instead of crashing.
- Lookup supports phrases with spaces (e.g. `motor vehicle`), part-of-speech filtering, sense limits up to 20 and a 12-sense default display limit for very polysemous words.

### Session progress (no login/database)

- Stored in Flask's signed-cookie session (`nlp_lab_session`, HttpOnly, SameSite=Lax) and in server process memory for quiz attempts/Word2Vec models.
- It lasts for the **browser session**; restarting the browser clears it, and the dashboard has a **Reset session** button (with confirmation modal).
- The quiz draws 20 questions per attempt from the 32-question bank, stratified so all 14 topics appear every time; questions and order are shuffled. Attempts are scored on the server and explanations come from the bank.
- Quiz attempts and trained Word2Vec models are capped/TTL-cleaned so memory does not grow without bound.

### Model limits and validation

- API input is parsed defensively: JSON type checks, word limits, sentence limits, character limits, numeric range checks and 128 KB request cap.
- Common skip words (`the`, `in`, `is`, ...) are filtered only where stated (Distributional Hypothesis, optional GloVe co-occurrence). CountVectorizer keeps letter-only tokens including `I` to match the classroom example.
- Out-of-vocabulary words return 404 with close-spelling suggestions; the UI shows them as clickable chips that fill the input and retry.
- Illustrative k-NN data, illustrative 2-D embeddings and bias scenarios are never presented as measured model findings.

---

## 8. Customising course content

All teaching content lives in editable data files — no code change needed:

- **Samples:** `data/samples.json` (one-hot words, sentences, distributional text, GloVe sentences, Word2Vec corpus, lab corpora, analogy presets, bias professions, k-NN defaults). Keep limits in mind: max 30 one-hot words, 12 sentences in BoW, 15 in Distributional, 20 in GloVe, up to 80 lines / 5000 tokens for Word2Vec, 2–8 words for GloVe comparison, 1–12 words for coverage checks.
- **Quiz:** `data/quiz_questions.json`. Each question has `id`, `topic`, `type` (`multiple_choice`, `true_false`, `scenario`, `concept`, `practical`), `prompt`, `options`, `answer` (0-based index) and `explanation`. Topics must be one of the labels defined in `modules/quiz.py` (`TOPIC_LABELS`). At least 20 questions are required; the bank currently has 32.
- **Teacher notes:** `data/teacher_notes.json` — `overview` plus one entry per module with `big_idea`, `objective`, `definition`, `steps`, `classroom_example` (`title`, `body`, `board`), `questions`, `misconceptions`, `discussion`, `bonus`, `teaching_tip` and `key_takeaway`.
- **Presentation:** `data/presentation.json` — 24 slides of types `cover`, `roadmap`, `concept`, `question` and `closing`, with visual kinds (`vectors`, `matrix`/`glove`, `contexts`, `embedding2d`, `flow`, `equation`, `compare`, `wordnet`, `formula`).

After changing data files, restart `python app.py` (templates auto-reload, Python data constants are loaded at startup).

---

## 9. Manual verification checklist for instructors

1. Open **Dashboard** → 10 journey cards, 4 stats, objectives, session chart; toggle light/dark; reload and check the theme persists.
2. **One-Hot:** encode Apple, Mango, Banana, Orange → vectors `[1,0,0,0]` … `[0,0,0,1]`; add Pomegranate → 5 dimensions; compare two vectors; download CSV; try invalid characters.
3. **Bag of Words:** run the three default sentences → 6 terms, 3 × 6 matrix, 44.44% sparse; enter a repeated word; try an empty input.
4. **Distributional:** switch Doctor / Nurse / Teacher; change the window; edit sentences so a target disappears and press Analyze (the lab should pick an available target instead of crashing); try only stop words.
5. **Embeddings:** confirm the 2-D plot is labelled as an educational example; click **Load pretrained GloVe**; inspect `student`; try a misspelling and click a suggestion.
6. **Word2Vec:** switch CBOW / Skip-Gram and step through the diagram layers; train Skip-Gram, then CBOW with different dimensions; explore another word and compare two words; try a focus word not in the corpus.
7. **GloVe:** build the sample matrix; click word chips to highlight; toggle stop words; compare `apple, mango, drink, juice` in pretrained GloVe; try `mango, karach` and click the suggested correction.
8. **Analogy:** confirm King − Man + Woman returns Queen first; try the Doctor/School/Hospital preset and a custom analogy; try a misspelled word.
9. **Bias:** classify the six illustrative cards; restart and answer one incorrectly; measure professions (max 8); check `biryani, karahi, nihari, haleem, chapati, rickshaw, qawwali, cricket`.
10. **WordNet:** look up `car` (automobile, motor vehicle, vehicle chain, 31 hyponyms, no antonyms), `hot` (antonym cold), `run` (truncated notice), an invalid POS combination, and gibberish.
11. **Similarity:** find neighbours of `doctor` (top 5 / top 10); compare with `hospital`; download the Matplotlib PNG; move the k-NN sliders and change k; try a tie near the middle.
12. **Comparison:** confirm every table cell is filled; complete the five quick-match scenarios.
13. **Practical Lab:** apply a sample, run all 7 tools, check the checklist reaches 8/8; edit the corpus and confirm “Edits not applied yet” appears; use a corpus with too many lines to see the friendly error.
14. **Quiz:** complete a 20-question attempt; check immediate feedback, explanation, final score, topic breakdown, review filter and restart; check dashboard best score.
15. **Teacher Mode:** open Overview and several modules; reveal expected answers and the bonus answer; open **Presentation Mode** and use `←`, `→`, `N`, `O`, `F`, reveal answer, theme toggle, `?module=one-hot`.
16. **Session reset:** on the dashboard click **Reset session** and confirm; stats, journey, lab and quiz best return to zero.

---

## 10. Troubleshooting

| Problem | Solution |
|---|---|
| `python` is not recognised / opens Microsoft Store | Install Python 3.12 from python.org and tick “Add python.exe to PATH”, or use `py -3.12` instead of `python` when creating the venv. |
| PowerShell blocks `Activate.ps1` | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that window, then activate again; or use `.venv\Scripts\activate.bat` in Command Prompt. |
| Port 5000 is already in use | Nothing to do — the app automatically uses the next free port and prints the URL. If you need a specific port, set `PORT`. |
| “Could not load the pretrained embedding model” | Check your internet connection and run `python download_assets.py`; then click **Try loading again**. The non-embedding modules and illustrative examples keep working. |
| First embedding request is slow | The model is 66 MB and is downloaded/loaded once; the background warm-up starts when `python app.py` launches. Subsequent requests and restarts use `instance/model_cache`. |
| WordNet not found | Run `python download_assets.py` (or `python -m nltk.downloader wordnet omw-1.4`). |
| NLTK download appears stuck or SSL fails | Update certifi (`pip install --upgrade certifi`) or download the NLTK data manually from the NLTK datasets page into `%APPDATA%\nltk_data`. |
| Tests fail with model unavailable | Run `python download_assets.py` first, then rerun the tests. |
| Browser shows old template after editing | Restart `python app.py`; Python constants/data files are cached at startup. |
| Progress disappeared | Progress is per browser session only (by design — no login, no database). It resets when the browser session ends or when **Reset session** is clicked. |

---

## 11. Design and classroom notes

- **Visual system:** a modern “university lab dashboard” look — deep-navy sidebar, gradient hero with a word-constellation motif, color-coded modules (amber → rose → emerald → cyan across the journey), Sora headings, Plus Jakarta Sans body text and JetBrains Mono for vectors and formulas. Light and dark themes share the same component system. Fonts, Bootstrap 5.3.3 and Chart.js 4.4.7 are bundled locally so the core UI works without internet.
- **Responsive:** tested at 1440 px desktop and 390 px mobile; sidebar becomes an overlay drawer, module cards and the journey stack cleanly, sparse matrices scroll horizontally inside their cards, and presentation mode remains usable on a narrow screen.
- **Accessibility:** skip link, semantic headings and landmarks, labelled form controls, `aria-live` result regions, visible focus rings, `aria-pressed` toggles, reduced-motion support and text alternatives on charts/plots.
- **Honest AI teaching:** every measured output is separated from hand-crafted illustrations; the GloVe loader status is visible in the top bar; Out-of-vocabulary words, tiny-corpus Word2Vec scores, corpus dependence and analogy limitations are explained in-context rather than hidden.
- **Local-first privacy:** no analytics, accounts, external APIs or telemetry. Everything runs on `127.0.0.1`.

### Known limitations (intentional for a classroom tool)

- The Word2Vec demo trains on at most 5,000 tokens in-request; its similarity scores are noisy on purpose and are labelled as a classroom model.
- GloVe vectors give one vector per word form (senses are blended), reflect a 2014 Wikipedia/Gigaword corpus, and embed whatever biases exist in that data. Bias measurements here are educational evidence, not a complete fairness audit.
- The k-NN dataset, the bias association cards and the 2-D embedding coordinates are hand-crafted and clearly labelled.
- Flask's built-in development server is used for local classroom convenience; it is not intended as a public production deployment.

### Credits and licences

This project is released under the **MIT License** — see the [LICENSE](LICENSE) file.

- **Flask**, **scikit-learn**, **Gensim**, **NLTK**, **NumPy**, **Pandas**, **Matplotlib**, **Bootstrap** (MIT) and **Chart.js** (MIT) — see their respective licences.
- **GloVe** vectors: Pennington, Socher & Manning (2014), *GloVe: Global Vectors for Word Representation*; `glove-wiki-gigaword-50` via Gensim data.
- **WordNet**: Princeton University; NLTK WordNet interface.
- Fonts **Sora**, **Plus Jakarta Sans** and **JetBrains Mono** are licensed under the SIL Open Font License.

---

*Built for Week 11 of “Part C — From Meaning to Context to Large Language Models”. Everything in this lab runs locally, computes real results in Python, and keeps the labels honest.*
