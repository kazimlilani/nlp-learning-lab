"""NLP Learning Lab — Words Have Meaning (Week 11 Flask application)."""

from __future__ import annotations

import logging
import os
import socket

from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException

from modules import (
    analogy,
    bag_of_words,
    bias,
    comparison,
    distributional,
    embeddings,
    glove,
    meta,
    one_hot,
    progress,
    quiz,
    similarity,
    teacher,
    word2vec,
    wordnet,
)
from modules.catalog import (
    APP_NAME,
    APP_TAGLINE,
    COURSE_PART,
    ICONS,
    JOURNEY,
    LAB_TASKS,
    LEARNING_OBJECTIVES,
    MODULE_BY_ID,
    MODULES,
    TOTAL_LAB_TASKS,
    TOTAL_MODULES,
    WEEK_LABEL,
    load_samples,
)
from modules.embeddings import MODEL_DISPLAY, MODEL_NAME, model_status, start_background_warmup
from modules.errors import APIError
from modules.progress import progress_snapshot


def create_app():
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.environ.get("NLP_LAB_SECRET_KEY", "nlp-learning-lab-local-session-key"),
        SESSION_COOKIE_NAME="nlp_lab_session",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        MAX_CONTENT_LENGTH=128 * 1024,
        JSON_SORT_KEYS=False,
        TEMPLATES_AUTO_RELOAD=True,
    )
    app.jinja_env.trim_blocks = True
    app.jinja_env.lstrip_blocks = True

    if not app.logger.handlers:
        logging.basicConfig(level=logging.INFO, format="[%(asctime)s] %(levelname)s %(name)s: %(message)s")

    # ------------------------------------------------------------------
    # API blueprints
    # ------------------------------------------------------------------
    for blueprint in (
        meta.bp,
        progress.bp,
        one_hot.bp,
        bag_of_words.bp,
        distributional.bp,
        embeddings.bp,
        word2vec.bp,
        glove.bp,
        analogy.bp,
        bias.bp,
        wordnet.bp,
        similarity.bp,
        quiz.bp,
        comparison.bp,
        teacher.bp,
    ):
        app.register_blueprint(blueprint)

    # ------------------------------------------------------------------
    # Template context
    # ------------------------------------------------------------------
    @app.context_processor
    def inject_globals():
        try:
            initial_progress = progress_snapshot()
        except Exception:  # pragma: no cover - defensive only
            initial_progress = None
        try:
            initial_model = model_status()
        except Exception:  # pragma: no cover
            initial_model = None
        return {
            "icons": ICONS,
            "modules": MODULES,
            "module_by_id": MODULE_BY_ID,
            "total_modules": TOTAL_MODULES,
            "lab_tasks": LAB_TASKS,
            "total_lab_tasks": TOTAL_LAB_TASKS,
            "learning_objectives": LEARNING_OBJECTIVES,
            "journey": JOURNEY,
            "app_name": APP_NAME,
            "app_tagline": APP_TAGLINE,
            "week_label": WEEK_LABEL,
            "course_part": COURSE_PART,
            "samples": load_samples(),
            "initial_progress": initial_progress,
            "initial_model": initial_model,
            "model_name": MODEL_NAME,
            "model_display": MODEL_DISPLAY,
            "active_nav": None,
            "page_title": "",
        }

    # ------------------------------------------------------------------
    # Page routes
    # ------------------------------------------------------------------
    def render_module(template, module_id, **extra):
        module = MODULE_BY_ID[module_id]
        index = MODULES.index(module)
        prev_module = MODULES[index - 1] if index > 0 else None
        next_module = MODULES[index + 1] if index < len(MODULES) - 1 else None
        return render_template(
            template,
            active_nav=module_id,
            page_title=module["title"],
            module=module,
            prev_module=prev_module,
            next_module=next_module,
            **extra,
        )

    @app.get("/")
    def dashboard():
        return render_template(
            "dashboard.html",
            active_nav="dashboard",
            page_title="Dashboard",
        )

    @app.get("/one-hot")
    def one_hot_page():
        return render_module("one_hot.html", "one-hot")

    @app.get("/bag-of-words")
    def bag_of_words_page():
        return render_module("bag_of_words.html", "bag-of-words")

    @app.get("/distributional")
    def distributional_page():
        return render_module("distributional.html", "distributional")

    @app.get("/embeddings")
    def embeddings_page():
        return render_module("embeddings.html", "embeddings")

    @app.get("/word2vec")
    def word2vec_page():
        return render_module("word2vec.html", "word2vec")

    @app.get("/glove")
    def glove_page():
        return render_module("glove.html", "glove")

    @app.get("/analogy")
    def analogy_page():
        return render_module("analogy.html", "analogy")

    @app.get("/bias")
    def bias_page():
        return render_module("bias.html", "bias")

    @app.get("/wordnet")
    def wordnet_page():
        return render_module("wordnet.html", "wordnet")

    @app.get("/similarity")
    def similarity_page():
        return render_module("similarity.html", "similarity")

    @app.get("/comparison")
    def comparison_page():
        return render_template(
            "comparison.html",
            active_nav="comparison",
            page_title="Comparison",
            methods=comparison.METHODS,
            dimensions=comparison.DIMENSIONS,
            quick_matches=comparison.QUICK_MATCHES,
        )

    @app.get("/lab")
    def lab_page():
        return render_template(
            "lab.html",
            active_nav="lab",
            page_title="Practical Lab",
        )

    @app.get("/quiz")
    def quiz_page():
        bank = quiz.load_bank()
        return render_template(
            "quiz.html",
            active_nav="quiz",
            page_title="Knowledge Quiz",
            quiz_meta={
                "quiz_size": quiz.QUIZ_SIZE,
                "bank_size": len(bank),
                "topic_count": len({question["topic"] for question in bank}),
                "topics": [quiz.TOPIC_LABELS[topic] for topic in quiz._topic_list(bank)],
            },
        )

    @app.get("/teacher")
    def teacher_page():
        return render_template(
            "teacher.html",
            active_nav="teacher",
            page_title="Teacher Mode",
            slide_count=len(teacher.load_slides()),
        )

    @app.get("/presentation")
    def presentation_page():
        return render_template(
            "presentation.html",
            active_nav="presentation",
            page_title="Presentation Mode",
        )

    # ------------------------------------------------------------------
    # Error handling
    # ------------------------------------------------------------------
    def _api_error(status, code, message, details=None):
        return (
            jsonify(
                {
                    "success": False,
                    "error": {"code": code, "message": message, "details": details or {}},
                }
            ),
            status,
        )

    @app.errorhandler(APIError)
    def handle_api_error(error):
        if request.path.startswith("/api/"):
            return _api_error(error.status_code, error.code, error.message, error.details)
        return render_template(
            "error.html",
            code=error.status_code,
            title="Something went wrong",
            message=error.message,
        ), error.status_code

    @app.errorhandler(404)
    def handle_not_found(error):
        if request.path.startswith("/api/"):
            return _api_error(404, "NOT_FOUND", "API endpoint not found. Check the URL and HTTP method.")
        return render_template(
            "error.html",
            code=404,
            title="Page not found",
            message="The page you are looking for does not exist. Use the sidebar to return to the learning journey.",
        ), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(error):
        if request.path.startswith("/api/"):
            return _api_error(405, "METHOD_NOT_ALLOWED", "This HTTP method is not allowed for that API endpoint.")
        return render_template(
            "error.html",
            code=405,
            title="Method not allowed",
            message="That request method is not supported for this page.",
        ), 405

    @app.errorhandler(413)
    def handle_too_large(error):
        message = "The request is too large. Keep input text under the limits shown in each module."
        if request.path.startswith("/api/"):
            return _api_error(413, "PAYLOAD_TOO_LARGE", message)
        return render_template("error.html", code=413, title="Request too large", message=message), 413

    @app.errorhandler(Exception)
    def handle_unexpected(error):
        if isinstance(error, HTTPException):
            if request.path.startswith("/api/"):
                return _api_error(error.code or 500, error.name.upper().replace(" ", "_"), error.description)
            return render_template(
                "error.html", code=error.code or 500, title=error.name, message=error.description
            ), error.code or 500
        app.logger.exception("Unhandled error while processing %s", request.path)
        if request.path.startswith("/api/"):
            return _api_error(
                500,
                "INTERNAL_ERROR",
                "Something went wrong while processing your request. Check your input and try again.",
            )
        return render_template(
            "error.html",
            code=500,
            title="Something went wrong",
            message="An unexpected error occurred. Please go back and try again.",
        ), 500

    return app


app = create_app()


def _find_free_port(preferred, host="127.0.0.1", attempts=20):
    """Use the preferred port (5000) unless another program on this PC already owns it."""
    for port in range(preferred, preferred + attempts):
        probe = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            probe.bind((host, port))
            return port, port != preferred
        except OSError:
            continue
        finally:
            probe.close()
    return preferred, False


if __name__ == "__main__":
    preferred_port = int(os.environ.get("PORT", "5000"))
    port, changed = _find_free_port(preferred_port)
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    print("=" * 68)
    print("  NLP Learning Lab - Words Have Meaning (Week 11)")
    if changed:
        print(f"  Port {preferred_port} is already in use on this PC, so the lab is using port {port}.")
    print(f"  Open: http://127.0.0.1:{port}")
    print("  Press Ctrl+C to stop the server.")
    print("=" * 68)
    # Warm the pretrained model in the background while students explore early modules.
    start_background_warmup()
    app.run(host="127.0.0.1", port=port, debug=debug, use_reloader=False, threaded=True)
