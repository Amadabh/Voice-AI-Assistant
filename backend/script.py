"""
script.py — /generate-script route: Mixtral 8x7B streaming script generation with RAG context.
"""
import os
import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from mistralai import Mistral

from ingest import query_qdrant, get_latest_transcript

router = APIRouter()


class ScriptRequest(BaseModel):
    transcript: str | None = None  # if not provided, uses last ingested transcript


@router.post("/generate-script")
async def generate_script(req: ScriptRequest):
    api_key = os.getenv("MISTRAL_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="MISTRAL_API_KEY not set")

    transcript = req.transcript or get_latest_transcript()
    if not transcript:
        raise HTTPException(
            status_code=422,
            detail="No transcript available. Call /ingest first.",
        )

    # ── RAG: top 3 chunks ────────────────────────────────────────────────────
    rag_chunks = query_qdrant(transcript, top_k=3)
    context_str = "\n---\n".join(rag_chunks) if rag_chunks else "(no document context)"

    prompt = f"""You are an expert sales and communication coach.

Document context:
{context_str}

What the user wants to communicate (from their voice recording):
{transcript}

Write a professional phone call script with the following sections:
1. GOAL — what this call needs to achieve
2. OPENING LINE — how to greet and introduce
3. KEY POINTS — 3-5 bullet points to cover
4. OBJECTION HANDLING — likely pushbacks and how to respond
5. CLOSING — how to end the call and next steps

Be concise, natural-sounding, and conversational."""

    client = Mistral(api_key=api_key)

    async def event_stream():
        try:
            stream = await client.chat.stream_async(
                model="mistral-small-latest",
                messages=[{"role": "user", "content": prompt}],
            )
            async for chunk in stream:
                delta = chunk.data.choices[0].delta
                if delta and delta.content:
                    payload = json.dumps({"token": delta.content})
                    yield f"data: {payload}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
