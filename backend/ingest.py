"""
ingest.py — /ingest route: ElevenLabs STT + LangChain chunking + FastEmbed + Qdrant in-memory.
"""
import os
import io
import uuid
import httpx
from fastapi import APIRouter, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from langchain_text_splitters import RecursiveCharacterTextSplitter
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct
from fastembed import TextEmbedding

router = APIRouter()

# ─── Globals (in-memory, single-session) ─────────────────────────────────────
_qdrant: QdrantClient | None = None
_embedder: TextEmbedding | None = None
_collection = "docs"
_transcript_store: dict[str, str] = {}

EMBED_DIM = 384  # fastembed default-model dimension


def _get_qdrant() -> QdrantClient:
    global _qdrant
    if _qdrant is None:
        _qdrant = QdrantClient(":memory:")
        _qdrant.recreate_collection(
            collection_name=_collection,
            vectors_config=VectorParams(size=EMBED_DIM, distance=Distance.COSINE),
        )
    return _qdrant


def _get_embedder() -> TextEmbedding:
    global _embedder
    if _embedder is None:
        _embedder = TextEmbedding()  # defaults to BAAI/bge-small-en-v1.5 (384-dim)
    return _embedder


def get_latest_transcript() -> str | None:
    if not _transcript_store:
        return None
    return list(_transcript_store.values())[-1]


def query_qdrant(query: str, top_k: int = 3) -> list[str]:
    """Embed query and return top-k chunk texts."""
    qdrant = _get_qdrant()
    embedder = _get_embedder()
    query_vec = list(embedder.embed([query]))[0].tolist()
    hits = qdrant.search(
        collection_name=_collection,
        query_vector=query_vec,
        limit=top_k,
    )
    return [hit.payload.get("text", "") for hit in hits]


@router.post("/ingest")
async def ingest(
    audio: UploadFile = File(...),
    document: UploadFile = File(...),
):
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="ELEVENLABS_API_KEY not set")

    # ── 1. STT via ElevenLabs ────────────────────────────────────────────────
    audio_bytes = await audio.read()
    async with httpx.AsyncClient(timeout=60) as client:
        stt_resp = await client.post(
            "https://api.elevenlabs.io/v1/speech-to-text",
            headers={"xi-api-key": api_key},
            files={"audio": (audio.filename, io.BytesIO(audio_bytes), audio.content_type)},
            data={"model_id": "scribe_v1"},
        )
    if stt_resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"ElevenLabs STT error: {stt_resp.text}",
        )
    transcript = stt_resp.json().get("text", "")
    session_id = str(uuid.uuid4())
    _transcript_store[session_id] = transcript

    # ── 2. Parse document ────────────────────────────────────────────────────
    doc_bytes = await document.read()
    filename = document.filename or ""
    if filename.lower().endswith(".pdf"):
        try:
            import pypdf
            reader = pypdf.PdfReader(io.BytesIO(doc_bytes))
            doc_text = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"PDF parse error: {e}")
    else:
        doc_text = doc_bytes.decode("utf-8", errors="replace")

    # ── 3. Chunk ─────────────────────────────────────────────────────────────
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
    chunks = splitter.split_text(doc_text)
    if not chunks:
        raise HTTPException(status_code=422, detail="Document produced no text chunks.")

    # ── 4. Embed + upsert into Qdrant ────────────────────────────────────────
    embedder = _get_embedder()
    qdrant = _get_qdrant()
    # Recreate collection fresh for each ingest
    qdrant.recreate_collection(
        collection_name=_collection,
        vectors_config=VectorParams(size=EMBED_DIM, distance=Distance.COSINE),
    )
    embeddings = list(embedder.embed(chunks))
    points = [
        PointStruct(
            id=i,
            vector=emb.tolist(),
            payload={"text": chunk},
        )
        for i, (chunk, emb) in enumerate(zip(chunks, embeddings))
    ]
    qdrant.upsert(collection_name=_collection, points=points)

    return JSONResponse(
        {
            "session_id": session_id,
            "transcript": transcript,
            "chunks_indexed": len(chunks),
        }
    )
