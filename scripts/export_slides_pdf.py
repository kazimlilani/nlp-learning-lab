"""Build the Week 11 PDF slide deck (13.333 x 7.5 in, one slide per page).

Usage (from the project folder):
    python scripts/export_slides_pdf.py
    LAB_BASE_URL=http://127.0.0.1:5000 python scripts/export_slides_pdf.py

Outputs:
    static/slides/NLP_Learning_Lab_Week11_Slides.pdf
    instance/slides_print.html   (printable source, regenerated on each build)

Requires: `pip install playwright qrcode` then `playwright install chromium`
(pypdf is optional and only used to print the page-count summary).
"""

from __future__ import annotations

import base64
import io
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = (ROOT / "static" / "fonts").as_uri()
CSS_FILE = ROOT / "scripts" / "slides_print.css"
OUT_PDF = ROOT / "static" / "slides" / "NLP_Learning_Lab_Week11_Slides.pdf"
TMP_HTML = ROOT / "instance" / "slides_print.html"
BASE_URL = os.environ.get("LAB_BASE_URL", "http://127.0.0.1:5001").rstrip("/")
REPO_URL = "https://github.com/kazimlilani/nlp-learning-lab"
REPO_SHORT = "github.com/kazimlilani/nlp-learning-lab"

ACCENTS = {
    "amber": ("#d97706", "#fef3c7", "rgba(217,119,6,.10)", "217,119,6"),
    "orange": ("#ea580c", "#ffedd5", "rgba(234,88,12,.10)", "234,88,12"),
    "sky": ("#0284c7", "#e0f2fe", "rgba(2,132,199,.10)", "2,132,199"),
    "indigo": ("#4f46e5", "#e0e7ff", "rgba(79,70,229,.10)", "79,70,229"),
    "violet": ("#7c3aed", "#ede9fe", "rgba(124,58,237,.10)", "124,58,237"),
    "teal": ("#0d9488", "#ccfbf1", "rgba(13,148,136,.10)", "13,148,136"),
    "fuchsia": ("#c026d3", "#fae8ff", "rgba(192,38,211,.10)", "192,38,211"),
    "rose": ("#e11d48", "#ffe4e6", "rgba(225,29,72,.10)", "225,29,72"),
    "emerald": ("#059669", "#d1fae5", "rgba(5,150,105,.10)", "5,150,105"),
    "cyan": ("#0891b2", "#cffafe", "rgba(8,145,178,.10)", "8,145,178"),
}


def accent_style(name: str | None) -> str:
    if not name:
        return ""
    a, soft, tint, rgb = ACCENTS[name]
    return f' style="--a:{a};--a-soft:{soft};--a-tint:{tint};--a-rgb:{rgb};"'


def qr_data_uri(text: str) -> str:
    """Return an SVG data URI for a QR code (needs only the base `qrcode` package)."""
    try:
        import qrcode
        import qrcode.image.svg

        image = qrcode.make(text, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=2)
        buffer = io.BytesIO()
        image.save(buffer)
        return "data:image/svg+xml;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")
    except Exception as exc:  # QR is optional
        print(f"[warn] QR code skipped: {exc}")
        return ""


def s_head(kicker: str, title: str, sub: str | None = None) -> str:
    sub_html = f'<p class="s-sub">{sub}</p>' if sub else ""
    return f'<div class="s-head"><div class="s-kicker"><i></i>{kicker}</div><h1 class="s-title">{title}</h1>{sub_html}</div>'


def bullets(items: list[str], cls: str = "") -> str:
    return f'<ul class="bullets {cls}">' + "".join(
        f'<li><span class="bic">&#10003;</span><span>{item}</span></li>' for item in items
    ) + "</ul>"


def callout(text: str, kind: str = "") -> str:
    return f'<div class="callout {kind}"><span class="cic">!</span><div>{text}</div></div>'


def bar_rows(rows: list[tuple[str, str, float]], color: str, rgb: str) -> str:
    out = ['<div style="display:grid;gap:8px;">']
    for label, value, width in rows:
        out.append(
            '<div>'
            f'<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:3px;">'
            f'<span style="font-family:\'JetBrains Mono\',monospace;font-size:11.5px;font-weight:600;color:#1f2a44;">{label}</span>'
            f'<span style="font-family:\'JetBrains Mono\',monospace;font-size:11px;font-weight:600;color:#334155;">{value}</span></div>'
            f'<div style="height:7px;border-radius:99px;background:#e9edf5;overflow:hidden;"><div style="height:100%;width:{max(3, width):.1f}%;border-radius:99px;background:{color};"></div></div>'
            '</div>'
        )
    out.append("</div>")
    return "".join(out)


def heat_matrix(columns: list[str], rows: list[tuple[str, list[int]]], rgb: str, max_value: int, zero_text: str = "0") -> str:
    head = "<tr><th></th>" + "".join(f"<th>{c}</th>" for c in columns) + "</tr>"
    body = []
    for label, values in rows:
        cells = []
        for value in values:
            if value == 0:
                cells.append(f'<td><span class="mcell zero">{zero_text}</span></td>')
            else:
                alpha = 0.22 + 0.68 * (value / max_value)
                color = "#fff" if alpha > 0.58 else "#1f2a44"
                cells.append(f'<td><span class="mcell" style="background:rgba({rgb}, {alpha:.2f});color:{color};">{value}</span></td>')
        body.append(f"<tr><th>{label}</th>{''.join(cells)}</tr>")
    return f'<table class="matrix"><thead>{head}</thead><tbody>{"".join(body)}</tbody></table>'


def url_row(num: str, title: str, path: str, hot: bool = False) -> str:
    href = path if path.startswith("http") else BASE_URL + path
    return f'<a class="url-row{" hot" if hot else ""}" href="{href}"><span class="un">{num}</span><span class="ut">{title}</span><span class="uu">{path}</span></a>'


SLIDES: list[dict] = []


def add(inner: str, *, accent: str | None = None, dark: bool = False, url: str | None = None,
        cls: str = "", footer: bool = True) -> None:
    classes = "slide" + (" dark" if dark else "") + (f" {cls}" if cls else "")
    SLIDES.append({"inner": inner, "classes": classes, "style": accent_style(accent), "url": url, "footer": footer})


# ===========================================================================
# 01 · Cover
# ===========================================================================
qr = qr_data_uri(REPO_URL)
qr_img = f'<img src="{qr}" alt="QR code to GitHub repository">' if qr else ""
cover_card = f'''
  <div class="cover-card">
    <div class="cc-label">Live practical · open in class</div>
    <div class="cc-url"><a href="{BASE_URL}/">{BASE_URL}/</a></div>
    <div class="cc-note">Flask app running locally: 10 interactive modules, Practical Lab, 20-question quiz, Teacher Mode and Presentation Mode.</div>
    <div class="cc-path">
      <span><b>01</b> One-Hot · /one-hot</span><span><b>06</b> GloVe · /glove</span>
      <span><b>02</b> Bag of Words · /bag-of-words</span><span><b>07</b> Analogy · /analogy</span>
      <span><b>03</b> Distributional · /distributional</span><span><b>08</b> Bias · /bias</span>
      <span><b>04</b> Embeddings · /embeddings</span><span><b>09</b> WordNet · /wordnet</span>
      <span><b>05</b> Word2Vec · /word2vec</span><span><b>10</b> Similarity · /similarity</span>
    </div>
    <div class="cc-repo">{qr_img}<div><b>Code, datasets &amp; these slides</b>{REPO_SHORT}</div></div>
  </div>
'''
add(
    f'''
    <div class="cover-grid"></div>
    <div class="cover-orb o1"></div><div class="cover-orb o2"></div><div class="cover-orb o3"></div>
    <div class="cover-inner">
      <div>
        <span class="cover-eyebrow"><i></i>NLP Learning Lab · Week 11</span>
        <h1>Words Have<br><em><span style="color:#fde68a;">M</span><span style="color:#fcd08a;">e</span><span style="color:#fbb98d;">a</span><span style="color:#f9a094;">n</span><span style="color:#f58fa1;">i</span><span style="color:#ee83b2;">n</span><span style="color:#d98bcb;">g</span><span style="color:#c4b5fd;">.</span></em></h1>
        <p class="cover-sub">Part C — From Meaning to Context to Large Language Models</p>
        <p class="cover-tag">From one-hot vectors to Word2Vec, GloVe, bias and cosine similarity — with live Python practicals at every step.</p>
        <div class="cover-chips"><span>10 interactive modules</span><span>Live Python practicals</span><span>Lab · Quiz · Teacher Mode</span></div>
      </div>
      {cover_card}
    </div>
    <div class="cover-foot">NLP Learning Lab · Week 11 · Words Have Meaning · classroom &amp; team deck</div>
    ''',
    dark=True, cls="cover", footer=False,
)

# ===========================================================================
# 02 · Learning journey roadmap
# ===========================================================================
phase_items = [
    ("Count &amp; compare", "#d97706", "Human-designed sparse representations", [
        ("01", "One-Hot Encoding", "/one-hot"),
        ("02", "Bag of Words", "/bag-of-words"),
        ("03", "Distributional Hypothesis", "/distributional"),
    ]),
    ("Learn vectors", "#7c3aed", "Prediction and statistics learn dense vectors", [
        ("04", "Word Embeddings", "/embeddings"),
        ("05", "Word2Vec · CBOW &amp; Skip-Gram", "/word2vec"),
        ("06", "GloVe", "/glove"),
    ]),
    ("Use vectors critically", "#e11d48", "Reason, question bias, and measure similarity", [
        ("07", "Analogy Reasoning", "/analogy"),
        ("08", "Bias in Embeddings", "/bias"),
        ("09", "WordNet", "/wordnet"),
        ("10", "Nearest Neighbours &amp; k-NN", "/similarity"),
    ]),
]
phases_html = ""
for title, color, subtitle, items in phase_items:
    rows = "".join(
        f'<div class="phase-item"><span class="pi-n">{n}</span><span class="pi-name">{name}</span><span class="pi-url">{url}</span></div>'
        for n, name, url in items
    )
    phases_html += f'<div class="phase" style="--ph:{color};"><h3>{title}</h3><div class="ph-sub">{subtitle}</div>{rows}</div>'
add(
    f'''
    <div class="pad">
      {s_head("The journey · Week 11", "Ten steps from counting words to using vectors critically", "Each step has a live practical URL — open it in class right after the concept.")}
      <div class="s-body">
        <div class="phases">{phases_html}</div>
        <div class="vcard" style="flex-direction:row;align-items:center;justify-content:space-between;padding:11px 15px;">
          <div style="font-size:12px;font-weight:700;color:#1c2740;">Live app base URL <span class="chip a" style="--a:#4f46e5;--a-rgb:79,70,229;margin-left:6px;">{BASE_URL}/</span></div>
          <div style="font-size:11px;color:#6b7890;">Port 5000 busy? The terminal prints the next free port (5001 here).</div>
        </div>
        {callout("Guiding question for every representation: <b>what does it keep, and what does it lose?</b>")}
      </div>
    </div>
    ''',
    accent="indigo", url="/",
)

# ===========================================================================
# 03 · One-Hot Encoding concept
# ===========================================================================
vec_header = "".join(f"<th>{w}</th>" for w in ["apple", "mango", "banana", "orange"])
vec_rows = "".join(
    f'<tr><th>{word}</th>' + "".join(
        f'<td><span class="vcell {"one" if i == active else "zero"}">{1 if i == active else 0}</span></td>'
        for i in range(4)
    ) + "</tr>"
    for active, word in enumerate(["apple", "mango", "banana", "orange"])
)
add(
    f'''
    <div class="pad">
      {s_head("Module 01 · Foundations", "One-Hot Encoding", "Give every word its own 0/1 identity badge of length V — the vocabulary size.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          <div class="stack" style="justify-content:center;">
            {bullets([
              "<b>Vocabulary V</b> = ordered list of unique words. Word w<sub>i</sub> gets index i.",
              "<b>Vector rule:</b> x<sub>k</sub> = δ(k, i) = 1 if k = i, else 0 → one 1 and V − 1 zeros.",
              "<b>Deterministic:</b> no weights, loss function or gradient descent — fixed vocabulary order gives fixed vectors.",
              "<b>No meaning:</b> different words have dot product 0 and cosine 0 — every pair is orthogonal.",
            ])}
            <div class="formula"><span class="flabel">Kronecker-delta definition</span>x<sub>k</sub> = δ(k, i) = <b>1</b> if k = i, else 0&nbsp;&nbsp;·&nbsp;&nbsp;dim(x) = V&nbsp;&nbsp;·&nbsp;&nbsp;X = I<sub>V</sub></div>
          </div>
          <div class="vcard">
            <div class="vtitle">Vocabulary of 4 fruits <b>V = 4 → 4 dimensions</b></div>
            <table class="vec-table"><thead><tr><th></th>{vec_header}</tr></thead><tbody>{vec_rows}</tbody></table>
            <div class="vcaption">One active position per word. With V = 4 every vector is <b>75% zeros</b>; with V = 1,000, <b>99.9% zeros</b>.</div>
          </div>
        </div>
        {callout("One-hot gives <b>identity, not meaning</b> — the baseline every later representation improves on.")}
      </div>
    </div>
    ''',
    accent="amber", url="/one-hot",
)

# ===========================================================================
# 04 · One-Hot worked example (easy walkthrough)
# ===========================================================================
id_rows = "".join(
    "<tr>" + "".join(
        f'<td><span class="mcell {"id1" if r == c else "zero"}">{1 if r == c else 0}</span></td>' for c in range(4)
    ) + "</tr>" for r in range(4)
)
id_head = "<tr>" + "".join(f"<th>{w}</th>" for w in ["apple", "mango", "banana", "orange"]) + "</tr>"
add(
    f'''
    <div class="pad">
      {s_head("Module 01 · Worked example — easy walkthrough", "From words to numbers, step by step", "Numbers below are produced by Python on the sample vocabulary [apple, mango, banana, orange].")}
      <div class="s-body">
        <div class="cols c-55 grow">
          <div class="stack" style="justify-content:center;">
            <div class="mini-card"><h4>1 · List unique words: V = 4</h4><p>apple = 0 · mango = 1 · banana = 2 · orange = 3. Each word gets one slot in the vector.</p></div>
            <div class="mini-card"><h4>2 · Apply the rule to “apple” (index 0)</h4><p>Write 1 in slot 0 and 0 in slots 1–3 → <b style="font-family:'JetBrains Mono';font-size:11px;">[1, 0, 0, 0]</b>. Check: sum = 1, L1 = 1, L2 = 1.</p></div>
            <div class="mini-card"><h4>3 · Zeros and sparsity</h4><p>Zeros = V − 1 = 3. Sparsity = 3 ÷ 4 = <b>0.75 = 75%</b>. Density = 1 ÷ 4 = <b>25%</b>.</p></div>
            <div class="mini-card"><h4>4 · Compare apple vs mango</h4><p>Dot product = (1×0) + (0×1) + 0 + 0 = <b>0</b>; cosine = 0. Difference = [1, −1, 0, 0] → Hamming 2, L1 = 2, L2 = √2 ≈ <b>1.4142</b>.</p></div>
          </div>
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Matrix view <b>X = I<sub>4</sub> (identity matrix)</b></div>
              <table class="matrix"><thead>{id_head}</thead><tbody>{id_rows}</tbody></table>
              <div class="vcaption">Rows are words; columns are the same words. Ones sit on the diagonal.</div>
            </div>
            <div class="metric-grid two">
              <div class="mtile accent"><span class="mlabel">Cells in X</span><span class="mvalue">16</span><span class="msub">V² = 4 × 4</span></div>
              <div class="mtile"><span class="mlabel">Ones / zeros</span><span class="mvalue">4 / 12</span><span class="msub">75% matrix sparsity</span></div>
              <div class="mtile"><span class="mlabel">Add a 5th word</span><span class="mvalue">25 cells</span><span class="msub">20 zeros · 100 bytes float32</span></div>
              <div class="mtile"><span class="mlabel">Estimation?</span><span class="mvalue">None</span><span class="msub">closed-form lookup</span></div>
            </div>
          </div>
        </div>
        {callout("In the live app, click any formula card to open this plain-English calculation for your own words.")}
      </div>
    </div>
    ''',
    accent="amber", url="/one-hot",
)

# ===========================================================================
# 05 · Bag of Words
# ===========================================================================
bow_matrix = heat_matrix(
    ["i", "karachi", "learning", "love", "nlp", "pakistan"],
    [("I love Pakistan.", [1, 0, 0, 1, 0, 1]), ("I love Karachi.", [1, 1, 0, 1, 0, 0]), ("I love learning NLP.", [1, 0, 1, 1, 1, 0])],
    "234,88,12", 1,
)
add(
    f'''
    <div class="pad">
      {s_head("Module 02 · Foundations", "Bag of Words", "CountVectorizer turns whole sentences into word-count vectors — keeping counts, forgetting order.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>Vocabulary</b> is collected across all sentences; every sentence becomes one row of counts.",
            "<b>Document-term matrix:</b> rows = documents, columns = terms, cell = count.",
            "<b>Sparse:</b> this 3 × 6 matrix has 18 cells — 10 non-zero, 8 zeros (<b>44.44% sparse</b>).",
            "<b>Blind spots:</b> ignores word order, grammar and meaning; “car” and “automobile” look unrelated.",
          ])}
          <div class="vcard">
            <div class="vtitle">Document-term matrix <b>CountVectorizer</b></div>
            {bow_matrix}
            <div class="vcaption">Rows: S1 “I love Pakistan.” · S2 “I love Karachi.” · S3 “I love learning NLP.” — word “love” appears in all 3 sentences.</div>
          </div>
        </div>
        {callout("Fast, sparse and order-blind — a strong baseline, but not semantics.")}
      </div>
    </div>
    ''',
    accent="orange", url="/bag-of-words",
)

# ===========================================================================
# 06 · One-Hot vs Bag of Words
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 02 · Compare", "One-Hot Encoding vs Bag of Words", "Both are sparse, human-designed vectors — they answer different questions.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          <div class="tbl-wrap">
            <table class="tbl">
              <thead><tr><th>Aspect</th><th>One-Hot Encoding</th><th>Bag of Words</th></tr></thead>
              <tbody>
                <tr><td>What is encoded?</td><td>A single <b>word</b></td><td>A whole <b>document</b> or sentence</td></tr>
                <tr><td>Vector length</td><td>Vocabulary size V</td><td>Vocabulary size V</td></tr>
                <tr><td>Entry values</td><td>Exactly one 1; rest 0</td><td>Non-negative counts: 0, 1, 2, …</td></tr>
                <tr><td>Word order</td><td>Not applicable (one word)</td><td>Ignored — counts only</td></tr>
                <tr><td>Similarity</td><td>0 for every pair of different words</td><td>Overlap when sentences share words; no synonym knowledge</td></tr>
                <tr><td>Typical use</td><td>Word identity / categorical input</td><td>Classification baselines, keyword counts</td></tr>
              </tbody>
            </table>
          </div>
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Order check <b>same words, different sentence</b></div>
              <div class="mini-grid">
                <div class="mini-card"><h4>“The student wrote the essay.”</h4><p>the ×2 · student · wrote · essay</p></div>
                <div class="mini-card"><h4>“The essay wrote the student.”</h4><p>the ×2 · essay · wrote · student</p></div>
              </div>
              <div class="vcaption">Identical count vectors — BoW cannot see that one sentence is about a student writing and the other about an essay writing.</div>
            </div>
            <div class="mini-card"><h4>What comes next?</h4><p>Stop asking only what words are inside one document. Ask: <b>what company does each word keep across sentences?</b> → Distributional Hypothesis.</p></div>
          </div>
        </div>
        {callout("Bag of Words counts documents; distributional methods describe words.")}
      </div>
    </div>
    ''',
    accent="orange", url="/bag-of-words",
)

# ===========================================================================
# 07 · Distributional Hypothesis
# ===========================================================================
context_groups = "".join(
    f'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;"><span style="min-width:86px;text-align:center;padding:6px 11px;border-radius:10px;background:rgba(2,132,199,.11);border:1px solid rgba(2,132,199,.28);font-family:\'Sora\';font-weight:700;font-size:13px;color:#075985;">{center}</span><div class="chips">'
    + "".join(f'<span class="chip a">{w}</span>' for w in words)
    + "</div></div>"
    for center, words in [
        ("doctor", ["treats", "patients", "hospital", "examines"]),
        ("nurse", ["works", "hospital", "patients"]),
        ("teacher", ["teaches", "students", "works", "school"]),
    ]
)
add(
    f'''
    <div class="pad">
      {s_head("Module 03 · Context", "Distributional Hypothesis", "“You shall know a word by the company it keeps.” — J. R. Firth (1957)")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>1 · Tokenize</b> each sentence and lower-case the words.",
            "<b>2 · Remove stop words</b> such as the, in, is — they appear everywhere.",
            "<b>3 · Take a window</b> of k content words on each side of the target (default k = 3).",
            "<b>4 · Count contexts</b> and compare context profiles with cosine similarity.",
          ])}
          <div class="vcard">
            <div class="vtitle">Who keeps the same company? <b>window = 3 content words</b></div>
            <div style="display:grid;gap:10px;">{context_groups}</div>
            <div class="vcaption">Shared contexts: <b>hospital</b> &amp; <b>patients</b> (doctor + nurse) · <b>works</b> (nurse + teacher).</div>
          </div>
        </div>
        {callout("Words in similar contexts tend to have similar meanings — <b>related</b>, not necessarily synonyms.")}
      </div>
    </div>
    ''',
    accent="sky", url="/distributional",
)

# ===========================================================================
# 08 · Distributional evidence
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 03 · Reading the evidence", "Shared contexts → related meanings", "Context profile of “doctor” in the five-sentence sample corpus (content words, window = 3).")}
      <div class="s-body">
        <div class="cols c-55 grow">
          <div class="vcard">
            <div class="vtitle">Context frequencies <b>target = doctor · 2 occurrences</b></div>
            {bar_rows([("patients ×2", "40%", 100), ("hospital ×1", "20%", 50), ("examines ×1", "20%", 50), ("treats ×1", "20%", 50)], "#0284c7", "2,132,199")}
            <div class="vcaption">2 occurrences · 4 unique context words · 5 context links.</div>
          </div>
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Words with similar context profiles <b>cosine of context counts</b></div>
              {bar_rows([("nurse — shares hospital", "0.267", 62), ("teacher — shares works with nurse", "0.354", 82)], "#0d9488", "13,148,136")}
              <div class="vcaption">Context profile = vector of counts of surrounding words. Compare two profiles with cosine similarity — the same math used later for embeddings.</div>
            </div>
            <div class="mini-card"><h4>Why this supports the hypothesis</h4><p>Doctor and nurse appear near <b>hospital</b> and <b>patients</b>; nurse and teacher appear near <b>works</b>. Shared company is evidence of related meaning — not proof of identical meaning.</p></div>
          </div>
        </div>
        {callout("Context becomes evidence for meaning; counts become vectors to compare.")}
      </div>
    </div>
    ''',
    accent="sky", url="/distributional",
)

# ===========================================================================
# 09 · Word Embeddings
# ===========================================================================
emb_svg = '''
<svg viewBox="0 0 470 300" style="width:100%;height:auto;display:block;" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#f59e0b"/></marker></defs>
  <g stroke="#e4e9f2" stroke-width="1">
    <line x1="44" y1="250" x2="450" y2="250"/><line x1="44" y1="205" x2="450" y2="205"/><line x1="44" y1="160" x2="450" y2="160"/><line x1="44" y1="115" x2="450" y2="115"/><line x1="44" y1="70" x2="450" y2="70"/><line x1="44" y1="25" x2="450" y2="25"/>
    <line x1="44" y1="20" x2="44" y2="250"/><line x1="142" y1="20" x2="142" y2="250"/><line x1="240" y1="20" x2="240" y2="250"/><line x1="338" y1="20" x2="338" y2="250"/><line x1="436" y1="20" x2="436" y2="250"/>
  </g>
  <line x1="36" y1="250" x2="454" y2="250" stroke="#cbd5e1" stroke-width="1.5"/><line x1="44" y1="256" x2="44" y2="20" stroke="#cbd5e1" stroke-width="1.5"/>
  <line x1="44" y1="250" x2="142" y2="70" stroke="rgba(79,70,229,.22)" stroke-width="1.2" stroke-dasharray="3 5"/><line x1="44" y1="250" x2="338" y2="70" stroke="rgba(79,70,229,.22)" stroke-width="1.2" stroke-dasharray="3 5"/><line x1="44" y1="250" x2="142" y2="160" stroke="rgba(79,70,229,.22)" stroke-width="1.2" stroke-dasharray="3 5"/><line x1="44" y1="250" x2="338" y2="160" stroke="rgba(79,70,229,.22)" stroke-width="1.2" stroke-dasharray="3 5"/>
  <line x1="156" y1="48" x2="318" y2="48" stroke="#f59e0b" stroke-width="2.5" marker-end="url(#ar)"/><line x1="156" y1="138" x2="318" y2="138" stroke="#f59e0b" stroke-width="2.2" marker-end="url(#ar)" opacity=".65"/>
  <text x="238" y="38" text-anchor="middle" font-family="Plus Jakarta Sans" font-size="10.5" font-weight="700" fill="#b45309">same step: − man + woman</text>
  <g font-family="JetBrains Mono" font-size="12" font-weight="600" fill="#101828">
    <circle cx="142" cy="70" r="6" fill="#4f46e5"/><text x="154" y="64">king</text><text x="154" y="77" font-size="9.5" font-weight="400" fill="#7b879d">(1, 4.5)</text>
    <circle cx="338" cy="70" r="6" fill="#4f46e5"/><text x="350" y="64">queen</text><text x="350" y="77" font-size="9.5" font-weight="400" fill="#7b879d">(3, 4.5)</text>
    <circle cx="142" cy="160" r="5" fill="#4f46e5"/><text x="154" y="156">man</text><text x="154" y="169" font-size="9.5" font-weight="400" fill="#7b879d">(1, 2)</text>
    <circle cx="338" cy="160" r="5" fill="#4f46e5"/><text x="350" y="156">woman</text><text x="350" y="169" font-size="9.5" font-weight="400" fill="#7b879d">(3, 2)</text>
    <circle cx="214" cy="106" r="4" fill="#818cf8"/><text x="224" y="103" font-size="10.5" font-weight="400" fill="#53617a">prince</text>
    <circle cx="280" cy="106" r="4" fill="#818cf8"/><text x="290" y="103" font-size="10.5" font-weight="400" fill="#53617a">princess</text>
  </g>
  <g font-family="Plus Jakarta Sans" font-size="10" font-weight="600" fill="#6b7890"><text x="247" y="278" text-anchor="middle">Dimension 1 (hand-chosen) →</text><text x="16" y="140" text-anchor="middle" transform="rotate(-90 16 140)">Dimension 2 →</text></g>
</svg>
'''
add(
    f'''
    <div class="pad">
      {s_head("Module 04 · Representation", "Word Embeddings", "Dense, learned vectors: words used in similar contexts end up close together in vector space.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>One-hot problem:</b> length = vocabulary size, mostly zeros, every pair of different words has cosine 0.",
            "<b>Embedding solution:</b> a fixed low dimension (50 in GloVe here); almost every value is non-zero.",
            "<b>Geometry carries meaning:</b> distance and direction reflect how words are used in context.",
            "<b>Latent axes:</b> dimensions are learned numbers — they do not have fixed human-readable labels.",
          ])}
          <div class="vcard">
            <div class="vtitle">Hand-crafted 2-D illustration <b>NOT trained embeddings</b></div>
            {emb_svg}
            <div class="vcaption">These coordinates were chosen by a teacher: king(1, 4.5) − man(1, 2) + woman(3, 2) = (3, 4.5) = queen.</div>
          </div>
        </div>
        {callout("Educational illustration vs real pretrained vectors: always check the label.")}
      </div>
    </div>
    ''',
    accent="indigo", url="/embeddings",
)

# ===========================================================================
# 10 · Real GloVe vector
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 04 · Measured from pretrained GloVe", "Inside a 50-dimensional GloVe vector", "glove-wiki-gigaword-50: 400,000 words × 50 learned numbers, loaded once with Gensim.")}
      <div class="s-body">
        <div class="cols c-45 grow">
          {bullets([
            "<b>Load once:</b> Python caches 400,000 × 50 vectors in memory and saves a fast local mmap cache.",
            "<b>Inspect a word:</b> see its 50 dimensions, L2 norm, first 10 values, bar chart of all 50 and 8 nearest neighbours.",
            "<b>Out-of-vocabulary:</b> unknown words return clear spelling suggestions instead of crashing.",
            "<b>Measured live:</b> every value is read from the loaded model — no similarity score is hard-coded.",
          ])}
          <div class="vcard">
            <div class="vtitle">Measured example <b>focus word: doctor</b></div>
            {bar_rows([("nurse", "0.798", 100), ("physician", "0.797", 100), ("patient", "0.761", 93), ("child", "0.756", 92), ("teacher", "0.754", 91)], "#4f46e5", "79,70,229")}
            <div class="vcaption">Cosine similarity in <b>glove-wiki-gigaword-50</b> · Wikipedia (2014) + Gigaword 5.</div>
          </div>
        </div>
        {callout("Embeddings encode usage patterns from a corpus — not dictionary definitions.")}
      </div>
    </div>
    ''',
    accent="indigo", url="/embeddings",
)

# ===========================================================================
# 11 · Word2Vec architectures
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 05 · Prediction", "Word2Vec: two architectures, one goal", "Learn dense vectors as a by-product of predicting words inside a sliding context window.")}
      <div class="s-body">
        <div class="cols c-50 grow">
          <div class="arch-card">
            <h4><span class="tag">CBOW</span> Continuous Bag of Words</h4>
            <div class="flow" style="--frgb:124,58,237;">
              <div class="flow-step"><span class="fl">Input · context words</span><div class="fn"><span>The</span><span>cat</span><span>is</span><span>drinking</span></div></div>
              <span class="flow-arrow">→</span>
              <div class="flow-step target"><span class="fl">Output · target</span><div class="fn"><span>milk</span></div></div>
            </div>
            <p><b>Context → target.</b> Several context words are combined and projected to predict the missing centre word.</p>
            <ul class="bullets tight"><li><span class="bic">✓</span><span>Many words in, <b>one word out</b>.</span></li><li><span class="bic">✓</span><span>Usually faster to train; tends to smooth over context.</span></li></ul>
            <div class="vcaption">Example: “The cat is drinking ___” → <b>milk</b></div>
          </div>
          <div class="arch-card">
            <h4><span class="tag">Skip-Gram</span> Target → context</h4>
            <div class="flow" style="--frgb:13,148,136;">
              <div class="flow-step target"><span class="fl">Input · target</span><div class="fn"><span>Doctor</span></div></div>
              <span class="flow-arrow">→</span>
              <div class="flow-step"><span class="fl">Output · context words</span><div class="fn"><span>Hospital</span><span>Patients</span><span>Medicine</span><span>Treatment</span></div></div>
            </div>
            <p><b>Target → context.</b> One target word is used to predict each surrounding context word separately.</p>
            <ul class="bullets tight"><li><span class="bic">✓</span><span>One word in, <b>many predictions out</b>.</span></li><li><span class="bic">✓</span><span>Works well for rare words; slower on very large corpora.</span></li></ul>
            <div class="vcaption">One target creates several training pairs.</div>
          </div>
        </div>
        {callout("CBOW = context → target. Skip-Gram = target → context. They are different training architectures.")}
      </div>
    </div>
    ''',
    accent="violet", url="/word2vec",
)

# ===========================================================================
# 12 · Word2Vec tiny training demo
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 05 · Live practical", "Train a tiny Word2Vec in class", "Gensim trains from scratch on the editable classroom corpus in under a second.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>Edit the corpus:</b> one sentence per line, up to 80 lines / 5,000 words; the sample has 47 lines.",
            "<b>Choose settings:</b> CBOW or Skip-Gram · dimensions 20–80 · window 1–5 · epochs 50–250 · focus word.",
            "<b>Train &amp; inspect:</b> training sentences, vocabulary, vector dimensions, first 10 values, nearest words and similarity scores.",
            "<b>Explore another word:</b> look up any word in the trained vocabulary and optionally compare two words.",
          ])}
          <div class="stack">
            <div class="metric-grid">
              <div class="mtile accent"><span class="mlabel">Sentences</span><span class="mvalue">47</span><span class="msub">sample corpus</span></div>
              <div class="mtile"><span class="mlabel">Tokens</span><span class="mvalue">296</span><span class="msub">total words</span></div>
              <div class="mtile"><span class="mlabel">Vocabulary</span><span class="mvalue">85</span><span class="msub">unique words</span></div>
              <div class="mtile"><span class="mlabel">Dimensions</span><span class="mvalue">40</span><span class="msub">vector size</span></div>
            </div>
            <div class="vcard">
              <div class="vtitle">Example measured run <b>Skip-Gram · 40 dims · 150 epochs · focus doctor</b></div>
              {bar_rows([("teacher", "0.791", 100), ("patients", "0.736", 93), ("students", "0.716", 90), ("nurse", "0.708", 89), ("engineer", "0.698", 88)], "#7c3aed", "124,58,237")}
              <div class="vcaption">Tiny classroom corpus: scores are noisy and mostly reflect this small set of sentence templates.</div>
            </div>
          </div>
        </div>
        {callout("A 47-line corpus is a microscope, not a dictionary — real embeddings train on billions of words.")}
      </div>
    </div>
    ''',
    accent="violet", url="/word2vec",
)

# ===========================================================================
# 13 · GloVe concept + co-occurrence matrix
# ===========================================================================
glove_matrix = heat_matrix(
    ["like", "drink", "apple", "mango", "juice"],
    [("apple", [1, 1, 0, 0, 2]), ("mango", [1, 1, 0, 0, 2]), ("juice", [2, 2, 2, 2, 0])],
    "13,148,136", 2,
)
add(
    f'''
    <div class="pad">
      {s_head("Module 06 · Statistics", "GloVe: global co-occurrence → dense vectors", "Global Vectors for Word Representation: count how often words appear near each other across the whole corpus.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>Global counts:</b> choose a window and count every word pair across all sentences; the matrix is symmetric.",
            "<b>Similar rows → similar context:</b> words that appear near the same words receive similar vectors.",
            "<b>Raw count matrix ≠ trained GloVe:</b> a small count table is only the starting intuition.",
            "<b>Real GloVe:</b> learns dense vectors by fitting weighted log co-occurrence statistics on a huge corpus.",
          ])}
          <div class="vcard">
            <div class="vtitle">Co-occurrence counts <b>window = 2 · sample sentences</b></div>
            {glove_matrix}
            <div class="vcaption">“I like apple juice.” · “I drink apple juice.” · “I like mango juice.” · “I drink mango juice.”<br><b>Apple and mango have identical rows — yet their direct co-occurrence is 0.</b></div>
          </div>
        </div>
        {callout("Apple and mango never share a sentence, yet both keep company with juice, like and drink.")}
      </div>
    </div>
    ''',
    accent="teal", url="/glove",
)

# ===========================================================================
# 14 · GloVe: count matrix vs pretrained model
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 06 · From classroom counts to real vectors", "Count matrix vs pretrained GloVe", "Same intuition, two very different levels of evidence.")}
      <div class="s-body">
        <div class="cols c-50 grow">
          <div class="stack">
            <div class="mini-card"><h4>Raw co-occurrence matrix · classroom</h4><p>Built live from a few sentences · integer counts, symmetric, diagonal 0 · <b>not a trained embedding</b> · perfect for seeing why similar rows matter, too small for real NLP.</p></div>
            <div class="mini-card"><h4>Pretrained GloVe · measured</h4><p>400,000 words × 50 dense dimensions · trained on Wikipedia (2014) + Gigaword 5 · real cosine similarity computed live by Python · reflects usage in that large corpus.</p></div>
            <div class="mini-card"><h4>Hands-on demo</h4><p>Build a count matrix from your own sentences, highlight related words, turn stop-word filtering on/off, then compare up to 8 words in the real pretrained model.</p></div>
          </div>
          <div class="vcard">
            <div class="vtitle">Measured in GloVe <b>apple, mango, drink, juice</b></div>
            {bar_rows([("mango ↔ juice", "0.759", 100), ("drink ↔ juice", "0.755", 99), ("apple ↔ juice", "0.653", 86), ("apple ↔ mango", "0.613", 81), ("apple ↔ drink", "0.527", 69), ("mango ↔ drink", "0.454", 60)], "#0d9488", "13,148,136")}
            <div class="vcaption">Pairwise cosine similarities measured from <b>glove-wiki-gigaword-50</b> — not typed in by hand.</div>
          </div>
        </div>
        {callout("Counts give intuition; pretrained GloVe gives measured similarity on a large corpus.")}
      </div>
    </div>
    ''',
    accent="teal", url="/glove",
)

# ===========================================================================
# 15 · Analogy reasoning
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 07 · Reasoning", "Analogy reasoning with vectors", "king − man + woman ≈ queen")}
      <div class="s-body">
        <div class="cols c-55 grow">
          <div class="stack" style="justify-content:center;">
            <div class="formula">
              <span class="flabel">Vector arithmetic in GloVe</span>vector(<b>king</b>) + vector(<b>woman</b>) − vector(<em>man</em>) ≈ vector(<b>queen</b>)
            </div>
            <div class="chips">
              <span class="chip a">+ positive 1 = king</span><span class="chip a">+ positive 2 = woman</span><span class="chip">− negative = man</span>
            </div>
            <div class="vcard">
              <div class="vtitle">How Gensim computes it <b>most_similar()</b></div>
              <ul class="bullets tight" style="gap:7px;">
                <li><span class="bic">1</span><span>Validate that all three words exist in the 400,000-word vocabulary.</span></li>
                <li><span class="bic">2</span><span>Add the two positive vectors and subtract the negative vector.</span></li>
                <li><span class="bic">3</span><span>Rank every vocabulary word by cosine similarity to the combined vector.</span></li>
                <li><span class="bic">4</span><span>Exclude the three input words and return the five nearest results.</span></li>
              </ul>
            </div>
          </div>
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Measured top 5 <b>glove-wiki-gigaword-50</b></div>
              {bar_rows([("queen", "0.852", 100), ("throne", "0.766", 90), ("prince", "0.759", 89), ("daughter", "0.747", 88), ("elizabeth", "0.746", 88)], "#c026d3", "192,38,211")}
              <div class="vcaption">Classroom presets: King − Man + Woman · Doctor − Hospital + School ≈ Teacher. Custom words welcome.</div>
            </div>
            <div class="mini-card"><h4>Read critically</h4><p>Analogy results are <b>approximate and corpus-dependent</b>. A high score is not logical proof; inspect all five results and the score gap. Capital-city analogies can look clever yet be unreliable.</p></div>
          </div>
        </div>
        {callout("Vector arithmetic finds a direction in meaning space — not a logical proof.")}
      </div>
    </div>
    ''',
    accent="fuchsia", url="/analogy",
)

# ===========================================================================
# 16 · Bias in embeddings
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 08 · Responsibility", "Bias in embeddings", "Models learn patterns from data — including stereotypes and uneven representation.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>Gender &amp; occupational stereotypes:</b> who is described as a doctor, nurse, engineer or secretary?",
            "<b>Cultural representation:</b> whose food, names, languages and places are treated as the default?",
            "<b>Language coverage:</b> a corpus dominated by one region or language serves other communities worse.",
            "<b>Training data → outputs:</b> historical text patterns and frequency imbalances become vector associations.",
            "<b>Harm:</b> skewed associations can shape search results, suggestions and high-stakes decisions.",
          ])}
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Measured example <b>cosine similarity in GloVe</b></div>
              {bar_rows([("nurse → woman / man", "0.716 / 0.572", 100), ("homemaker → woman / man", "0.573 / 0.397", 80), ("engineer → man / woman", "0.441 / 0.377", 62)], "#e11d48", "225,29,72")}
              <div class="vcaption">Actual measurements from <b>glove-wiki-gigaword-50</b>. Higher similarity means similar contexts in that corpus — <b>not</b> inherent traits of real people.</div>
            </div>
            <div class="mini-grid">
              <div class="mini-card" style="border-color:rgba(217,119,6,.3);background:#fff8e8;"><h4>Illustrative cards</h4><p>Hand-written for discussion. <b>Not measured from any real model.</b></p></div>
              <div class="mini-card" style="border-color:rgba(13,148,136,.3);background:#effbf8;"><h4>Measured results</h4><p>Computed live from pretrained GloVe vectors. <b>Evidence to interpret, not a verdict.</b></p></div>
            </div>
          </div>
        </div>
        {callout("Always separate an illustrative teaching example from a real model measurement.")}
      </div>
    </div>
    ''',
    accent="rose", url="/bias",
)

# ===========================================================================
# 17 · Bias discussion
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 08 · Discussion", "Can AI be fair if its training data is biased?", "There is no simple yes or no. Explore the tension, then decide what responsible practice looks like.")}
      <div class="s-body">
        <div class="cols c-50 grow">
          <div class="stack">
            <div class="mini-card"><h4>Technical lens</h4><p>Bias can be measured (association tests, error rates across groups), reduced with data curation, counterfactual tests and debiasing methods, then monitored after deployment.</p></div>
            <div class="mini-card"><h4>Sociotechnical lens</h4><p>“Fair” is contested: fairness for one group can trade off against another. Data reflects history and power; affected communities should help define harms.</p></div>
            <div class="mini-card"><h4>Practical stance</h4><p>Data is never perfectly neutral, so fairness is not a one-time certificate. It is an ongoing practice of measurement, transparency, inclusive data work and human oversight.</p></div>
          </div>
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Recommendations <b>evaluate &amp; mitigate</b></div>
              <ul class="bullets tight" style="gap:8px;">
                <li><span class="bic">✓</span><span><b>Evaluate:</b> measure group–occupation associations, error rates across groups, counterfactual name/pronoun swaps, and corpus coverage.</span></li>
                <li><span class="bic">✓</span><span><b>Mitigate:</b> curate and document data, add under-represented voices, apply debiasing methods carefully and re-test.</span></li>
                <li><span class="bic">✓</span><span><b>Govern:</b> include diverse teams and affected communities; keep a human in the loop; report limitations and monitor.</span></li>
              </ul>
            </div>
            <div class="mini-card"><h4>Discuss in class</h4><p>If a corpus is biased, can an algorithm still be fair? Is removing words like “man” and “woman” a good fix — or does it hide the problem? Which groups might a university tool disadvantage?</p></div>
          </div>
        </div>
        {callout("Fairness is an ongoing practice — measure, document, include affected communities, stay accountable.")}
      </div>
    </div>
    ''',
    accent="rose", url="/bias",
)

# ===========================================================================
# 18 · WordNet
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 09 · Lexical knowledge", "WordNet: curated meanings and relations", "A hand-curated lexical database of synsets linked by explicit relations written by lexicographers.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          {bullets([
            "<b>Synset</b> = a set of synonymous word senses, e.g. car.n.01.",
            "<b>Synonym:</b> another lemma in the same synset — car, auto, automobile, machine, motorcar.",
            "<b>Hypernym</b> = broader category: car → motor vehicle → self-propelled vehicle → … → vehicle → entity.",
            "<b>Hyponym</b> = narrower kind: taxi, jeep, electric, ambulance (31 hyponyms for car.n.01).",
            "<b>Antonym</b> = opposite meaning (hot ↔ cold), most common for adjectives and some verbs.",
          ])}
          <div class="vcard">
            <div class="vtitle">car.n.01 in WordNet <b>curated sense</b></div>
            <div style="font-size:13px;line-height:1.5;color:#1c2740;font-weight:600;">“a motor vehicle with four wheels; usually propelled by an internal combustion engine”</div>
            <div><div class="vtitle" style="margin-bottom:4px;">Synonyms</div><div class="chips"><span class="chip a">car</span><span class="chip a">auto</span><span class="chip a">automobile</span><span class="chip a">machine</span><span class="chip a">motorcar</span></div></div>
            <div><div class="vtitle" style="margin-bottom:4px;">Hypernym chain</div><div class="chips"><span class="chip a">car</span><span style="color:#8b97ad;">→</span><span class="chip">motor vehicle</span><span style="color:#8b97ad;">→</span><span class="chip">self-propelled vehicle</span><span style="color:#8b97ad;">→</span><span class="chip">wheeled vehicle</span><span style="color:#8b97ad;">→</span><span class="chip">vehicle</span><span style="color:#8b97ad;">→</span><span class="chip">… → entity</span></div></div>
            <div><div class="vtitle" style="margin-bottom:4px;">Hyponyms</div><div class="chips"><span class="chip">taxi</span><span class="chip">jeep</span><span class="chip">electric</span><span class="chip">ambulance</span><span class="chip">+ 27 more</span></div></div>
            <div class="vcaption">Antonyms: <b>none for the noun car</b>. Try “hot” to see hot ↔ cold.</div>
          </div>
        </div>
        {callout("WordNet is not a vector space — it is explicit, human-curated knowledge.")}
      </div>
    </div>
    ''',
    accent="emerald", url="/wordnet",
)

# ===========================================================================
# 19 · WordNet vs Word2Vec vs GloVe
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 09 · Compare", "WordNet vs Word2Vec vs GloVe", "Curated lexical knowledge and statistically learned embeddings answer different questions.")}
      <div class="s-body">
        <div class="tbl-wrap">
          <table class="tbl roomy">
            <thead><tr><th>Aspect</th><th>WordNet</th><th>Word2Vec</th><th>GloVe</th></tr></thead>
            <tbody>
              <tr><td>What it is</td><td>Curated lexical database of synsets and relations</td><td>Dense vectors learned by predicting words from context (CBOW / Skip-Gram)</td><td>Dense vectors learned from global co-occurrence statistics</td></tr>
              <tr><td>Source of knowledge</td><td>Lexicographers write senses, definitions and links</td><td>Patterns in a large unlabelled corpus</td><td>Aggregated co-occurrence patterns in a large unlabelled corpus</td></tr>
              <tr><td>Word relationships</td><td>Explicit: synonym, antonym, hypernym, hyponym, meronym</td><td>Implicit in geometry: similarity and approximate analogies</td><td>Implicit in geometry: similarity and approximate analogies</td></tr>
              <tr><td>Similarity scores</td><td>No native continuous score; relations are discrete</td><td>Graded cosine similarity between vectors</td><td>Graded cosine similarity between vectors</td></tr>
              <tr><td>Multiple senses</td><td>Separate synsets per sense: car.n.01 vs car.n.02</td><td>One vector per word form; senses are blended</td><td>One vector per word form; senses are blended</td></tr>
              <tr><td>Best for</td><td>Definitions, antonyms, explicit “is-a” reasoning, thesaurus lookup</td><td>Similar-word search, classifier features, small-corpus demos</td><td>Word similarity, analogies, semantic search features</td></tr>
              <tr><td>Main limitation</td><td>Expensive to maintain; limited slang, names and new words</td><td>Needs lots of text; inherits corpus bias; scores depend on corpus</td><td>Needs lots of text and memory; inherits bias; one vector per word form</td></tr>
            </tbody>
          </table>
        </div>
        {callout("Use WordNet for explicit relations; use embeddings for graded similarity learned from usage.")}
      </div>
    </div>
    ''',
    accent="emerald", url="/wordnet",
)

# ===========================================================================
# 20 · Nearest-neighbour similarity
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Module 10 · Similarity", "Nearest neighbours with cosine similarity", "cos(A, B) = (A · B) / (‖A‖ × ‖B‖) — it measures direction (angle), not vector length.")}
      <div class="s-body">
        <div class="cols c-55 grow">
          <div class="stack" style="justify-content:center;">
            <div class="formula">
              <span class="flabel">Cosine similarity · measured for doctor ↔ nurse</span>cos(doctor, nurse) = (A · B) / (‖A‖ × ‖B‖)
= 19.2885 / (4.9043 × 4.9301)
= 19.2885 / 24.1787 = <b>0.7977</b>
            </div>
            <div class="vcard">
              <div class="vtitle">Step by step <b>NumPy + GloVe</b></div>
              <ul class="bullets tight" style="gap:7px;">
                <li><span class="bic">1</span><span><b>Dot product A · B:</b> multiply matching dimensions and add → 19.2885.</span></li>
                <li><span class="bic">2</span><span><b>Vector lengths:</b> ‖A‖ = 4.9043, ‖B‖ = 4.9301 → product = 24.1787.</span></li>
                <li><span class="bic">3</span><span><b>Divide:</b> 19.2885 ÷ 24.1787 = 0.7977 (Gensim agrees).</span></li>
                <li><span class="bic">4</span><span><b>Read it:</b> cosine ∈ [−1, 1]; 1 = same direction, 0 = orthogonal, −1 = opposite.</span></li>
              </ul>
            </div>
          </div>
          <div class="vcard">
            <div class="vtitle">Measured top 5 <b>query word: doctor</b></div>
            {bar_rows([("nurse", "0.798", 100), ("physician", "0.797", 100), ("patient", "0.761", 95), ("child", "0.756", 94), ("teacher", "0.754", 94)], "#0891b2", "8,145,178")}
            <div class="vcaption">Top 5 or top 10 words, ranked by cosine similarity across all 400,000 GloVe vectors. Compare any two words with the formula worked out live.</div>
          </div>
        </div>
        {callout("Cosine ignores magnitude; nearest-neighbour search ranks unlabelled words by closeness.")}
      </div>
    </div>
    ''',
    accent="cyan", url="/similarity",
)

# ===========================================================================
# 21 · k-NN classification
# ===========================================================================
sports = [(5.5, 0.5), (4.5, 1.0), (6.0, 1.2), (4.2, 0.1), (5.0, 0.8)]
finance = [(0.6, 5.2), (1.0, 4.4), (0.4, 5.8), (1.2, 4.9), (0.8, 4.6), (1.5, 5.4)]
def sx(x): return 36 + (x / 7.0) * 436
def sy(y): return 270 - (y / 7.0) * 244
dots_s = "".join(f'<circle cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="5.5" fill="#0ea5e9" stroke="#fff" stroke-width="1.5"/>' for x, y in sports)
dots_f = "".join(f'<polygon points="{sx(x):.1f},{sy(y)-6:.1f} {sx(x)+5.5:.1f},{sy(y)+4.5:.1f} {sx(x)-5.5:.1f},{sy(y)+4.5:.1f}" fill="#8b5cf6" stroke="#fff" stroke-width="1.5"/>' for x, y in finance)
knn_svg = f'''
<svg viewBox="0 0 480 300" style="width:100%;height:auto;display:block;" xmlns="http://www.w3.org/2000/svg">
  <g stroke="#e4e9f2" stroke-width="1">
    <line x1="36" y1="270" x2="480" y2="270"/><line x1="36" y1="235" x2="480" y2="235"/><line x1="36" y1="200" x2="480" y2="200"/><line x1="36" y1="165" x2="480" y2="165"/><line x1="36" y1="130" x2="480" y2="130"/><line x1="36" y1="95" x2="480" y2="95"/><line x1="36" y1="60" x2="480" y2="60"/><line x1="36" y1="26" x2="480" y2="26"/>
    <line x1="36" y1="270" x2="36" y2="22"/><line x1="98" y1="270" x2="98" y2="22"/><line x1="161" y1="270" x2="161" y2="22"/><line x1="223" y1="270" x2="223" y2="22"/><line x1="286" y1="270" x2="286" y2="22"/><line x1="348" y1="270" x2="348" y2="22"/><line x1="411" y1="270" x2="411" y2="22"/><line x1="473" y1="270" x2="473" y2="22"/>
  </g>
  <line x1="28" y1="270" x2="484" y2="270" stroke="#cbd5e1" stroke-width="1.5"/><line x1="36" y1="278" x2="36" y2="20" stroke="#cbd5e1" stroke-width="1.5"/>
  {dots_s}{dots_f}
  <polygon points="{sx(3):.1f},{sy(3)-10:.1f} {sx(3)+9:.1f},{sy(3)+7:.1f} {sx(3)-9:.1f},{sy(3)+7:.1f}" fill="#f59e0b" stroke="#fff" stroke-width="2"/>
  <circle cx="{sx(3):.1f}" cy="{sy(3):.1f}" r="22" fill="none" stroke="rgba(245,158,11,.45)" stroke-width="1.4" stroke-dasharray="4 4"/>
  <text x="{sx(3)+22:.1f}" y="{sy(3)-10:.1f}" font-family="Plus Jakarta Sans" font-size="10.5" font-weight="700" fill="#b45309">query (3.0, 3.0)</text>
  <g font-family="JetBrains Mono" font-size="9.5" fill="#7b879d"><text x="260" y="290" text-anchor="middle">Sports-word count (illustrative feature) →</text><text x="15" y="150" text-anchor="middle" transform="rotate(-90 15 150)">Finance-word count →</text></g>
  <g font-family="Plus Jakarta Sans" font-size="10.5" font-weight="700"><circle cx="70" cy="16" r="5" fill="#0ea5e9"/><text x="80" y="20" fill="#334155">Sports (5)</text><polygon points="168,10 173,20 163,20" fill="#8b5cf6"/><text x="179" y="20" fill="#334155">Finance (6)</text><polygon points="268,8 276,22 260,22" fill="#f59e0b"/><text x="282" y="20" fill="#334155">Query</text></g>
</svg>
'''
add(
    f'''
    <div class="pad">
      {s_head("Module 10 · Supervised neighbours", "From nearest neighbours to k-NN classification", "The same distance idea — now with labelled training examples and a majority vote.")}
      <div class="s-body">
        <div class="cols c-45 grow">
          <div class="stack">
            <div class="tbl-wrap">
              <table class="tbl mini">
                <thead><tr><th>Aspect</th><th>Nearest-neighbour similarity</th><th>k-NN classification</th></tr></thead>
                <tbody>
                  <tr><td>Labels</td><td>None — unlabelled vocabulary</td><td>Labelled training examples</td></tr>
                  <tr><td>Task</td><td>Rank items by closeness to a query</td><td>Predict the class of a new item</td></tr>
                  <tr><td>Decision</td><td>Return the top-k nearest items</td><td>Majority vote among k nearest</td></tr>
                  <tr><td>Tuning</td><td>Top 5 or top 10 words</td><td>k = 1, 3, 5, 7 — affects ties &amp; smoothness</td></tr>
                  <tr><td>Example use</td><td>Semantic search, recommendations</td><td>Spam filtering, topic classification</td></tr>
                </tbody>
              </table>
            </div>
            <div class="mini-card"><h4>Playground scenario</h4><p>Query at (3.0, 3.0), k = 3: nearest labels are Finance, Sports, Finance → <b>majority vote predicts Finance (2 to 1)</b>. Move the point or change k — the prediction can flip or tie.</p></div>
          </div>
          <div class="vcard">
            <div class="vtitle">k-NN playground <b>illustrative 2-D dataset</b></div>
            {knn_svg}
            <div class="vcaption">Hand-crafted labelled points for learning k-NN — not real headlines or embeddings. Ringed points are the k nearest neighbours of the query.</div>
          </div>
        </div>
        {callout("Nearest-neighbour similarity is label-free retrieval; k-NN is supervised prediction.")}
      </div>
    </div>
    ''',
    accent="cyan", url="/similarity",
)

# ===========================================================================
# 22 · Comparison table
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Reference", "Five representations at a glance", "What each method keeps, needs and loses.")}
      <div class="s-body">
        <div class="tbl-wrap">
          <table class="tbl mini">
            <thead><tr><th>Aspect</th><th>One-Hot Encoding</th><th>Bag of Words</th><th>Word2Vec</th><th>GloVe</th><th>WordNet</th></tr></thead>
            <tbody>
              <tr><td>Representation</td><td>Sparse 0/1 vector, length V</td><td>Sparse count vector per document</td><td>Dense vectors learned by prediction (CBOW / Skip-Gram)</td><td>Dense vectors learned from global co-occurrence</td><td>Curated graph of synsets and relations</td></tr>
              <tr><td>Semantic similarity</td><td>None — all different words cosine 0</td><td>Weak: shared-word overlap only</td><td>Graded cosine similarity; approximate analogies</td><td>Graded cosine similarity; approximate analogies</td><td>Explicit relations; no native continuous score</td></tr>
              <tr><td>Training &amp; data</td><td>None — index lookup</td><td>None — fit counts on documents</td><td>Large unlabelled corpus + iterative training</td><td>Large corpus + co-occurrence matrix + optimisation</td><td>Years of manual curation by lexicographers</td></tr>
              <tr><td>Context &amp; order</td><td>Ignores context and order</td><td>Ignores order; document-level co-occurrence only</td><td>Local windows; one fixed vector per word form</td><td>Global windows; one fixed vector per word form</td><td>Senses separated into synsets; no sentence context</td></tr>
              <tr><td>Best for</td><td>Word identity / categorical input</td><td>Fast baselines, keyword counts, classification</td><td>Similar-word search, features, small-corpus demos</td><td>Word similarity, analogies, semantic search features</td><td>Definitions, antonyms, explicit “is-a” reasoning</td></tr>
              <tr><td>Main limitation</td><td>Huge, sparse, no meaning</td><td>Order-blind, no synonym knowledge</td><td>Bias from corpus; senses blended; needs data</td><td>Memory &amp; data needed; bias; senses blended</td><td>Costly to maintain; limited slang, names, new words</td></tr>
            </tbody>
          </table>
        </div>
        {callout("Choose by task and evidence: simple counts vs statistical similarity vs explicit curated knowledge.")}
      </div>
    </div>
    ''',
    accent="indigo", url="/comparison",
)

# ===========================================================================
# 23 · Live practical hub (dark)
# ===========================================================================
module_urls = "".join(url_row(n, title, path, hot=path in ("/one-hot", "/lab")) for n, title, path in [
    ("01", "One-Hot Encoding", "/one-hot"), ("02", "Bag of Words", "/bag-of-words"),
    ("03", "Distributional Hypothesis", "/distributional"), ("04", "Word Embeddings", "/embeddings"),
    ("05", "Word2Vec", "/word2vec"), ("06", "GloVe", "/glove"),
    ("07", "Analogy Reasoning", "/analogy"), ("08", "Bias in Embeddings", "/bias"),
    ("09", "WordNet", "/wordnet"), ("10", "Nearest Neighbours &amp; k-NN", "/similarity"),
])
add(
    f'''
    <div class="pad">
      {s_head("Live practical · in class", "Open the app: 10 modules, 10 URLs", "Start the Flask app once, then click through the journey live in the browser.")}
      <div class="s-body">
        <div class="cols c-45">
          <div class="stack">
            <div class="live-hero">
              <span class="lh-ic">URL</span>
              <div><div class="lh-url"><a href="{BASE_URL}/">{BASE_URL}/</a></div><div class="lh-note">Local Flask app. If port 5000 is busy, use the next free port printed in the terminal (5001 here).</div></div>
            </div>
            <div class="dark-card">
              <div class="vtitle"><b>Run it locally in 4 steps</b></div>
              <ol class="steps-dark">
                <li><span class="sn">1</span><span>Clone the repo: <code>git clone {REPO_URL}.git</code></span></li>
                <li><span class="sn">2</span><span>Create &amp; activate a venv, install: <code>pip install -r requirements.txt</code></span></li>
                <li><span class="sn">3</span><span>Download NLTK WordNet + GloVe: <code>python download_assets.py</code></span></li>
                <li><span class="sn">4</span><span>Start: <code>python app.py</code> (Windows shortcut: double-click <code>start_lab.bat</code>)</span></li>
              </ol>
            </div>
            <div class="qr-box">{qr_img}<div class="qt"><b>Repo, code &amp; PDF slides</b><span>{REPO_SHORT}</span></div></div>
          </div>
          <div class="dark-card">
            <div class="vtitle"><b>Open in class · module practicals</b><span class="tag teal">No login · no API keys</span></div>
            <div class="url-list" style="margin-top:9px;">{module_urls}</div>
            <div style="margin-top:9px;font-size:11px;line-height:1.5;color:rgba(203,213,225,.78);">Every module runs real Python (scikit-learn, Gensim, NLTK, NumPy, Pandas, Matplotlib) — all results are computed live in the browser session.</div>
          </div>
        </div>
        {callout("Classroom flow: 4 min concept → live URL demo → 4 min pair discussion → Practical Lab → quiz.")}
      </div>
    </div>
    ''',
    accent="teal", dark=True, url=None,
)

# ===========================================================================
# 24 · Practice, assessment & teaching tools
# ===========================================================================
add(
    f'''
    <div class="pad">
      {s_head("Live practical · practice &amp; teaching", "Lab, quiz, comparison, Teacher Mode &amp; slides", "Everything runs locally from the same Flask app — no login, no API keys, no database.")}
      <div class="s-body">
        <div class="cols c-50 grow">
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Apply &amp; assess <b>student-facing URLs</b></div>
              <div class="url-list" style="grid-template-columns:1fr;">{url_row("P1", "Practical Lab · 8 tracked tasks on your own corpus", "/lab", True)}{url_row("P2", "Knowledge Quiz · 20 random questions from 32 · all 14 topics · 60% pass", "/quiz", True)}{url_row("P3", "Comparison Table · 5 methods × 8 dimensions + quick practice", "/comparison", True)}</div>
              <div class="vcaption">Lab tasks: apply corpus · count vectors · contexts · co-occurrence · load embeddings · similar words · analogy · compare two words.</div>
            </div>
            <div class="mini-grid">
              <div class="mini-card"><h4>Session progress</h4><p>Completed modules, lab tasks and quiz best score update live on the <b>/</b> dashboard — saved for the browser session only.</p></div>
              <div class="mini-card"><h4>Downloads</h4><p>One-Hot CSV, nearest-neighbour Matplotlib PNG chart, and this PDF slide deck from the live app or the repo.</p></div>
            </div>
          </div>
          <div class="stack">
            <div class="vcard">
              <div class="vtitle">Teach &amp; present <b>instructor-facing URLs</b></div>
              <div class="url-list" style="grid-template-columns:1fr;">{url_row("T1", "Teacher Mode · notes, questions, expected answers, misconceptions", "/teacher", True)}{url_row("T2", "Presentation Mode · 24 interactive projector slides", "/presentation", True)}{url_row("T3", "PDF Slides · download", "/static/slides/NLP_Learning_Lab_Week11_Slides.pdf", True)}</div>
              <div class="vcaption">Presentation Mode: ← → navigate · F fullscreen · N speaker notes · O slide overview · reveal expected answers · deep link <b>?module=one-hot</b>.</div>
            </div>
            <div class="vcard" style="flex-direction:row;align-items:center;gap:14px;">
              <img src="{qr}" alt="QR code to GitHub repository" style="width:76px;height:76px;flex:0 0 auto;border:1px solid #dfe5ef;border-radius:10px;padding:4px;background:#fff;">
              <div style="font-size:11.5px;line-height:1.5;color:#4b5870;">
                <div style="font-family:'Sora';font-weight:700;font-size:13px;color:#101828;margin-bottom:2px;">Share with your team</div>
                <div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#4f46e5;margin-bottom:4px;">{REPO_SHORT}</div>
                Clone → install → <b>python app.py</b> → open the printed URL. Works on Windows 10/11 with Python 3.11+.
              </div>
            </div>
          </div>
        </div>
        {callout("Suggested class flow: 4 min concept → live URL demo → pair discussion → Practical Lab → 20-question quiz.")}
      </div>
    </div>
    ''',
    accent="indigo", url=None,
)

# ===========================================================================
# 25 · Key takeaways & exit ticket
# ===========================================================================
takeaways = [
    ("01", "Sparse identity → dense similarity: one-hot and bag-of-words encode identity and counts, not meaning."),
    ("02", "Two routes to vectors: Word2Vec learns by prediction (CBOW / Skip-Gram); GloVe learns from global co-occurrence statistics."),
    ("03", "Similarity as geometry: cosine measures direction, ignores length; k-NN adds labels and a majority vote."),
    ("04", "Curated vs learned: WordNet states senses and relations explicitly; embeddings give graded, usage-based similarity."),
    ("05", "Always question the data: embeddings inherit corpus patterns and biases — evaluate, document, mitigate, stay accountable."),
    ("06", "Live practice matters: run the lab, click formula cards, inspect real GloVe values, and train a tiny model yourself."),
]
take_html = "".join(f'<div class="close-item"><span class="cn">{n}</span><p>{text}</p></div>' for n, text in takeaways)
add(
    f'''
    <div class="pad">
      {s_head("Synthesis · Week 11", "What to remember from “Words Have Meaning”", "Meaning is in the representation — and in the choices behind it.")}
      <div class="s-body">
        <div class="closing-grid">{take_html}</div>
        <div class="vcard" style="border-color:rgba(79,70,229,.3);background:#eef2ff;">
          <div class="vtitle" style="color:#4f46e5;">Exit ticket <b>2-minute write · pair · share</b></div>
          <div style="font-size:15px;font-weight:600;line-height:1.5;color:#1c2740;">In two sentences: explain one difference between a one-hot vector and a GloVe vector, and one thing both can miss.</div>
        </div>
        {callout("Next step: open the Practical Lab (/lab) and the 20-question quiz (/quiz) to apply everything hands-on.")}
      </div>
    </div>
    ''',
    accent="indigo", url="/quiz",
)

# ===========================================================================
# 26 · Thank you / Q&A (dark)
# ===========================================================================
add(
    f'''
    <div class="cover-grid"></div>
    <div class="cover-orb o1"></div><div class="cover-orb o2"></div><div class="cover-orb o3"></div>
    <div class="pad" style="justify-content:center;">
      <div class="s-head" style="margin-bottom:10px;">
        <div class="s-kicker" style="color:#5eead4;"><i style="background:#5eead4;box-shadow:0 0 0 4px rgba(94,234,212,.16);"></i>Week 11 · Words Have Meaning</div>
        <h1 class="s-title" style="font-size:48px;color:#fff;max-width:900px;">Thank you — questions &amp; live demo</h1>
        <p class="s-sub" style="font-size:17px;max-width:860px;">Let’s open the lab and run it together. Every formula, vector, similarity score and bias measurement is computed by Python in front of the class.</p>
      </div>
      <div class="cols c-55" style="margin-top:8px;align-items:center;">
        <div class="stack">
          <div class="live-hero">
            <span class="lh-ic">URL</span>
            <div><div class="lh-url"><a href="{BASE_URL}/">{BASE_URL}/</a></div><div class="lh-note">Dashboard → module → Practical Lab → Quiz. Port 5000 busy? Use the printed port (5001 here).</div></div>
          </div>
          <div class="thanks-links">
            <a href="{BASE_URL}/one-hot">/one-hot</a><a href="{BASE_URL}/lab">/lab</a><a href="{BASE_URL}/quiz">/quiz</a><a href="{BASE_URL}/teacher">/teacher</a><a href="{BASE_URL}/presentation">/presentation</a><a href="{BASE_URL}/static/slides/NLP_Learning_Lab_Week11_Slides.pdf">PDF</a>
          </div>
          <div class="exit-box">
            <div class="xlabel">Exit ticket</div>
            <p>Explain one difference between a one-hot vector and a GloVe vector — and one thing both can miss.</p>
          </div>
          <div class="live-hero" style="padding:10px 14px;">
            <span class="lh-ic" style="background:linear-gradient(140deg,#f59e0b,#d97706);">PDF</span>
            <div><div class="lh-url" style="font-size:16px;">/static/slides/NLP_Learning_Lab_Week11_Slides.pdf</div><div class="lh-note">This deck is also downloadable from the live app and the GitHub repository.</div></div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
          <div class="cover-card" style="width:100%;align-items:center;text-align:center;padding:20px;">
            <div class="cc-label">Code · datasets · PDF slides</div>
            <img src="{qr}" alt="QR code to GitHub repository" style="width:150px;height:150px;border-radius:12px;background:#fff;padding:8px;">
            <div class="cc-url" style="font-size:13px;">{REPO_SHORT}</div>
            <div class="cc-note">Public repository · MIT License<br>Python 3.11+ · Windows 10/11 · Flask · Gensim · NLTK · scikit-learn</div>
          </div>
        </div>
      </div>
    </div>
    ''',
    dark=True, cls="cover", footer=False,
)


# ===========================================================================
# Render HTML / PDF
# ===========================================================================
def footer_html(slide: dict, number: int, total: int) -> str:
    live = ""
    if slide["url"]:
        live = f'<a class="live" href="{BASE_URL}{slide["url"]}"><b>Live practical</b> {BASE_URL}{slide["url"]}</a>'
    return (
        '<div class="s-footer">'
        '<span class="brand"><b>NLP Learning Lab</b> · Week 11 · Words Have Meaning</span>'
        f'{live}'
        f'<span class="s-num">{number:02d} / {total:02d}</span>'
        '</div>'
    )


def build_html() -> str:
    css = CSS_FILE.read_text(encoding="utf-8").replace("__FONT_DIR__", FONT_DIR)
    total = len(SLIDES)
    parts = []
    for index, slide in enumerate(SLIDES, start=1):
        footer = footer_html(slide, index, total) if slide["footer"] else ""
        parts.append(f'<section class="{slide["classes"]}"{slide["style"]}>{slide["inner"]}{footer}</section>')
    return (
        "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        "<title>NLP Learning Lab — Week 11: Words Have Meaning — Slides</title>"
        f"<style>{css}</style></head><body>{''.join(parts)}</body></html>"
    )


def main() -> int:
    html = build_html()
    TMP_HTML.parent.mkdir(parents=True, exist_ok=True)
    TMP_HTML.write_text(html, encoding="utf-8")
    OUT_PDF.parent.mkdir(parents=True, exist_ok=True)
    print(f"Built printable HTML: {TMP_HTML} ({len(SLIDES)} slides)")

    try:
        from playwright.sync_api import sync_playwright
    except Exception as exc:
        print("Playwright is needed to print the PDF. Install it with `pip install playwright` and run `playwright install chromium`.")
        print(f"Import error: {exc}")
        return 1

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.goto(TMP_HTML.as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(700)
        overflow = page.evaluate(
            """[...document.querySelectorAll('.slide')].map((s, i) => {
                const sr = s.getBoundingClientRect();
                const clipped = [...s.querySelectorAll('*')].some(el => {
                  const cs = getComputedStyle(el);
                  if (cs.position === 'absolute' || cs.position === 'fixed') return false;
                  const r = el.getBoundingClientRect();
                  return r.height > 0 && r.width > 0 && (r.bottom > sr.bottom + 1 || r.right > sr.right + 1);
                });
                return {slide: i + 1, scrollHeight: s.scrollHeight, clientHeight: s.clientHeight, clipped};
            })"""
        )
        bad = [row for row in overflow if row["clipped"]]
        if bad:
            print(f"[warn] {len(bad)} slide(s) may overflow their 720px canvas: {bad}")
        else:
            print("Geometry check: all slides fit within 1280 x 720 px.")
        page.pdf(
            path=str(OUT_PDF),
            width="13.333333in",
            height="7.5in",
            print_background=True,
            prefer_css_page_size=True,
            margin={"top": "0", "right": "0", "bottom": "0", "left": "0"},
            display_header_footer=False,
            outline=True,
            tagged=True,
        )
        browser.close()

    size_kb = OUT_PDF.stat().st_size / 1024
    print(f"Wrote PDF: {OUT_PDF} ({size_kb:.1f} KB)")
    try:
        from pypdf import PdfReader

        reader = PdfReader(str(OUT_PDF))
        print(f"PDF page count: {len(reader.pages)} (expected {len(SLIDES)})")
        print("First page text sample:", (reader.pages[0].extract_text() or "")[:120].replace("\n", " "))
    except Exception as exc:
        print(f"(pypdf inspection skipped: {exc})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
