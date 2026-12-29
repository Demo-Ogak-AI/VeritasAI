"""
main.py — Veritas AI FastAPI backend (In-Memory, Stateless)
"""
import datetime
import os
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, BackgroundTasks, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── In-memory stores ───────────────────────────────────────────────────────────
ARTICLES:         list[dict] = []
SOURCES:          list[dict] = []
PIPELINE_RUNNING: bool       = False
_pipeline_lock = threading.Lock()

LEGACY_SEED_ARTICLE_IDS = set(range(9990, 10000))
SEED_ARTICLE_IDS = LEGACY_SEED_ARTICLE_IDS

CACHE_FILE = "/tmp/veritas_cache.json"
import json


def _is_legacy_seed(article: dict) -> bool:
    return article.get("id") in LEGACY_SEED_ARTICLE_IDS

def _load_cache():
    global ARTICLES, SOURCES
    has_generated_articles = False
    try:
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, "r") as f:
                data = json.load(f)
                ARTICLES.clear()
                ARTICLES.extend(
                    article for article in data.get("articles", [])
                    if article.get("id") not in LEGACY_SEED_ARTICLE_IDS
                )
                SOURCES.clear()
                SOURCES.extend(data.get("sources", []))
                has_generated_articles = any(
                    article.get("id") not in LEGACY_SEED_ARTICLE_IDS
                    for article in ARTICLES
                )

        return has_generated_articles
    except Exception as exc:
        print(f"[Boot] Cache load failed: {exc}")
    return False

# Initialize cache synchronously on module load so SSR fetch never gets empty array
_load_cache()

def _save_cache():
    try:
        with open(CACHE_FILE, "w") as f:
            json.dump({"articles": ARTICLES, "sources": SOURCES}, f)
        print("[Pipeline] State cached to disk.")
    except Exception as exc:
        print(f"[Pipeline] Cache save failed: {exc}")

def _boot_pipeline():
    """Refresh the feed on startup, including when cached articles already exist."""
    if not os.getenv("GROQ_API_KEY", "").strip():
        return
    try:
        _run_full_pipeline()
    except Exception as exc:
        print(f"[Boot] Refresh failed: {exc!r}")


def _scheduled_pipeline_loop(stop_event: threading.Event) -> None:
    """Periodically ingest RSS and publish articles from newly discovered sources."""
    try:
        interval = int(os.getenv("NEWS_REFRESH_INTERVAL_SECONDS", "900"))
        if interval < 60:
            print("[Scheduler] NEWS_REFRESH_INTERVAL_SECONDS must be at least 60; using 900.")
            interval = 900
    except ValueError:
        print("[Scheduler] Invalid NEWS_REFRESH_INTERVAL_SECONDS; using 900.")
        interval = 900

    while not stop_event.wait(interval):
        if os.getenv("GROQ_API_KEY", "").strip():
            print(f"[Scheduler] Starting scheduled refresh (interval: {interval}s).")
            try:
                _run_full_pipeline()
            except Exception as exc:
                print(f"[Scheduler] Refresh failed: {exc!r}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    stop_event = threading.Event()
    threading.Thread(target=_boot_pipeline, daemon=True).start()
    scheduler = threading.Thread(
        target=_scheduled_pipeline_loop,
        args=(stop_event,),
        daemon=True,
    )
    scheduler.start()
    try:
        yield
    finally:
        stop_event.set()


app = FastAPI(
    title="Veritas AI — Intelligence Wire API",
    version="2.0.0",
    description="AI-native journalism with radical editorial transparency.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── API Key Guard ─────────────────────────────────────────────────────────────
@app.middleware("http")
async def require_api_key(request: Request, call_next):
    """Block all /api/* requests if GROQ_API_KEY is not configured."""
    if request.url.path.startswith("/api"):
        if not os.getenv("GROQ_API_KEY", "").strip():
            return JSONResponse(
                status_code=400,
                content={
                    "error": "missing_api_key",
                    "detail": (
                        "GROQ_API_KEY is not configured. "
                        "Add your free Groq API key to the backend .env file "
                        "(GROQ_API_KEY=...) and restart the server. "
                        "Get a free key at https://console.groq.com/keys"
                    ),
                },
            )
    return await call_next(request)


# ── Health — handles both GET (browser) and HEAD (UptimeRobot) ────────────────
@app.api_route("/", methods=["GET", "HEAD"])
def root():
    return {
        "status": "ok",
        "service": "Veritas AI — Intelligence Wire",
        "version": "2.0.0",
    }

@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    return {"status": "ok"}


# ── Articles ───────────────────────────────────────────────────────────────────
@app.get("/api/articles")
def get_articles(category: str = None):
    filtered = [
        article for article in ARTICLES
        if not _is_legacy_seed(article)
    ]
    if category and category != "all":
        filtered = [a for a in filtered if a.get("category") == category]

    sorted_articles = sorted(filtered, key=lambda x: x.get("id", 0), reverse=True)

    return [
        {
            "id":                   a["id"],
            "title":                a["title"],
            "dateline":             a.get("dateline", ""),
            "lede":                 a["lede"],
            "digest":               a["digest"],
            "pull_quote":           a.get("pull_quote", ""),
            "word_count":           a.get("word_count", 0),
            "aggregate_confidence": a["aggregate_confidence"],
            "depth_meter":          a["depth_meter"],
            "bias_score":           a["bias_score"],
            "readability_score":    a["readability_score"],
            "category":             a["category"],
            "created_at":           a["created_at"],
        }
        for a in sorted_articles
    ]


@app.get("/api/articles/{article_id}")
def get_article(article_id: int):
    article = next((
        a for a in ARTICLES
        if a["id"] == article_id and a.get("id") not in LEGACY_SEED_ARTICLE_IDS
    ), None)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    return article


class OverrideRequest(BaseModel):
    human_confidence: float
    editorial_note: str

@app.patch("/api/articles/{article_id}/override")
def override_article(article_id: int, body: OverrideRequest):
    """Allows a human editor to override the LLM's confidence scores."""
    article = next((
        a for a in ARTICLES
        if a["id"] == article_id and not _is_legacy_seed(a)
    ), None)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    if "provenance_metadata" not in article:
        article["provenance_metadata"] = {}

    article["provenance_metadata"]["human_override"] = {
        "confidence": body.human_confidence,
        "note": body.editorial_note,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }
    
    # Overwrite the aggregate scores to reflect human editorial judgment
    article["aggregate_confidence"] = body.human_confidence
    
    _save_cache()
    return {"status": "success", "article": article}


# ── Article Q&A ────────────────────────────────────────────────────────────────
class QARequest(BaseModel):
    question: str


@app.post("/api/articles/{article_id}/qa")
def article_qa(article_id: int, body: QARequest):
    """Ask the AI reporter a question about a specific article."""
    article = next((
        a for a in ARTICLES
        if a["id"] == article_id and not _is_legacy_seed(a)
    ), None)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    question = body.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    if not os.getenv("GROQ_API_KEY", "").strip():
        raise HTTPException(
            status_code=400,
            detail="GROQ_API_KEY required for Q&A"
        )

    import pipeline as pl
    client = pl._get_llm_client()
    if not client:
        raise HTTPException(status_code=500, detail="LLM client unavailable")

    content_snippet = str(article.get("content", ""))[:3000]
    messages = [
        {
            "role": "system",
            "content": (
                "You are the senior correspondent who reported and wrote this article. "
                "Answer the reader's question concisely, factually, and only based on "
                "what is in the article. Do not speculate or add external information. "
                "If the article does not address the question, say so briefly."
            )
        },
        {
            "role": "user",
            "content": (
                f"Article title: {article.get('title')}\n\n"
                f"Article content:\n{content_snippet}\n\n"
                f"Reader question: {question}\n\n"
                "Answer in 2–4 sentences:"
            )
        }
    ]

    try:
        response = client.chat.completions.create(
            model=pl.MODEL_UTILS,
            messages=messages,
            max_tokens=400,
            temperature=0.2,
        )
        answer = response.choices[0].message.content.strip()
        return {"answer": answer}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)[:120]}")


# ── Global Feed Q&A ────────────────────────────────────────────────────────────
@app.post("/api/feed/qa")
def global_feed_qa(body: QARequest):
    """Ask the AI reporter a question about the current state of global news."""
    question = body.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    if not os.getenv("GROQ_API_KEY", "").strip():
        raise HTTPException(status_code=400, detail="GROQ_API_KEY required for Q&A")

    live_articles = [
        article for article in ARTICLES
        if not _is_legacy_seed(article)
    ]
    if not live_articles:
        return {"answer": "I haven't reported on any news yet. Wait for the feed to populate."}

    import pipeline as pl
    client = pl._get_llm_client()
    if not client:
        raise HTTPException(status_code=500, detail="LLM client unavailable")

    # Build a context from the digest of current articles
    context_lines = []
    for a in sorted(live_articles, key=lambda x: x.get("id", 0), reverse=True)[:15]:
        context_lines.append(f"[{a.get('category', '').upper()}] {a.get('title')}: {a.get('digest')}")
    
    feed_context = "\n".join(context_lines)

    messages = [
        {
            "role": "system",
            "content": (
                "You are the senior editor at Veritas AI looking at the live news desk. "
                "Answer the reader's question comprehensively but concisely (2–3 sentences) "
                "based ONLY on the current headlines context provided. "
                "Do not speculate or hallucinate outside the given feed."
            )
        },
        {
            "role": "user",
            "content": (
                f"CURRENT FEED HEADLINES:\n{feed_context}\n\n"
                f"Reader question: {question}\n\n"
                "Answer:"
            )
        }
    ]

    try:
        response = client.chat.completions.create(
            model=pl.MODEL_UTILS,
            messages=messages,
            max_tokens=400,
            temperature=0.3,
        )
        answer = response.choices[0].message.content.strip()
        return {"answer": answer}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)[:120]}")

# ── Virlo Orbit Proxy ────────────────────────────────────────────────────────────
@app.get("/api/orbit/{orbit_id}")
def proxy_orbit_status(orbit_id: str):
    import virlo
    data = virlo.get_orbit_status(orbit_id)
    if not data:
        raise HTTPException(status_code=404, detail="Orbit request not found or not ready.")
    return data


# ── Digest ─────────────────────────────────────────────────────────────────────
@app.get("/api/digest")
def get_digest():
    sorted_articles = sorted(
        (
            article for article in ARTICLES
            if article.get("id") not in LEGACY_SEED_ARTICLE_IDS
        ),
        key=lambda x: x.get("id", 0),
        reverse=True,
    )
    return [
        {
            "id":                   a["id"],
            "title":                a["title"],
            "digest":               a["digest"],
            "category":             a["category"],
            "aggregate_confidence": a["aggregate_confidence"],
        }
        for a in sorted_articles[:5]
    ]


# ── Pipeline Status ────────────────────────────────────────────────────────────
@app.get("/api/pipeline/status")
def pipeline_status():
    global PIPELINE_RUNNING
    return {
        "article_count": sum(
            article.get("id") not in LEGACY_SEED_ARTICLE_IDS
            for article in ARTICLES
        ),
        "source_count":  len(SOURCES),
        "status":        "running" if PIPELINE_RUNNING else "ready",
        "timestamp":     datetime.datetime.utcnow().isoformat(),
    }

# ── Autonomous Cron Trigger (Verified Autonomy) ─────────────────────────
@app.api_route("/api/cron", methods=["GET", "POST"])
def cron_trigger(background_tasks: BackgroundTasks):
    """
    Unified endpoint for GitHub Actions / External Pingers to trigger newsroom scans.
    Satisfaction of 'Wakes up autonomously' claim.
    """
    global PIPELINE_RUNNING
    if PIPELINE_RUNNING:
        return {"status": "skipped", "message": "Pipeline already running"}
    
    print("[Cron] Scheduled scan triggered externally.")
    background_tasks.add_task(_run_full_pipeline)
    return {
        "status": "triggered",
        "message": "Autonomous newsroom scan dispatched",
        "timestamp": datetime.datetime.utcnow().isoformat()
    }

# ── Ingestion ──────────────────────────────────────────────────────────────────
@app.post("/api/ingest")
def trigger_ingest(background_tasks: BackgroundTasks):
    import ingestion
    background_tasks.add_task(ingestion.ingest_all, SOURCES)
    return {"status": "started", "message": "RSS ingestion running in background"}


# ── Pipeline (articles only) ───────────────────────────────────────────────────
def _run_articles_only():
    global PIPELINE_RUNNING
    if not _pipeline_lock.acquire(blocking=False):
        print("[Pipeline] Another pipeline run is already active.")
        return
    PIPELINE_RUNNING = True
    try:
        import pipeline
        pipeline.run_pipeline(SOURCES, ARTICLES, SEED_ARTICLE_IDS)
        _save_cache()
    finally:
        PIPELINE_RUNNING = False
        _pipeline_lock.release()

@app.post("/api/pipeline/run")
def trigger_pipeline(background_tasks: BackgroundTasks):
    if not os.getenv("GROQ_API_KEY", "").strip():
        raise HTTPException(
            status_code=400,
            detail="GROQ_API_KEY is required to run the AI editorial pipeline."
        )
    background_tasks.add_task(_run_articles_only)
    return {
        "status": "started",
        "message": "Article generation running — refresh in ~60s"
    }


# ── Full Pipeline (ingest + generate) — single click ──────────────────────────
def _run_full_pipeline():
    global PIPELINE_RUNNING
    if not _pipeline_lock.acquire(blocking=False):
        print("[Pipeline] Another pipeline run is already active.")
        return
    PIPELINE_RUNNING = True
    try:
        import ingestion, pipeline
        print("\n[Full Pipeline] Phase 1: RSS ingestion...")
        ingestion.ingest_all(SOURCES)
        print("[Full Pipeline] Phase 2: AI editorial pipeline...")
        pipeline.run_pipeline(SOURCES, ARTICLES, SEED_ARTICLE_IDS)
        _save_cache()
        print("[Full Pipeline] Complete.")
    finally:
        PIPELINE_RUNNING = False
        _pipeline_lock.release()


@app.post("/api/pipeline/full")
def trigger_full_pipeline(background_tasks: BackgroundTasks):
    if not os.getenv("GROQ_API_KEY", "").strip():
        raise HTTPException(
            status_code=400,
            detail="GROQ_API_KEY is required to run the pipeline."
        )
    background_tasks.add_task(_run_full_pipeline)
    return {
        "status": "started",
        "message": "Full pipeline started (ingest → generate) — articles will appear in ~90s"
    }
