"""
clone.py — /clone-voice and /preview-voice routes: ElevenLabs Instant Voice Clone.
"""
import os
import io
import httpx
from fastapi import APIRouter, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

router = APIRouter()

# In-memory store for this session's cloned voice_id
_voice_store: dict[str, str] = {}


def get_latest_voice_id() -> str | None:
    if not _voice_store:
        return None
    return list(_voice_store.values())[-1]


@router.post("/clone-voice")
async def clone_voice(audio: UploadFile = File(...)):
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="ELEVENLABS_API_KEY not set")

    audio_bytes = await audio.read()

    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.elevenlabs.io/v1/voices/add",
            headers={"xi-api-key": api_key},
            data={
                "name": "UserClonedVoice",
                "description": "Instant voice clone from user recording",
            },
            files={
                "files": (audio.filename, io.BytesIO(audio_bytes), audio.content_type),
            },
        )

    if resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=502,
            detail=f"ElevenLabs voice clone error: {resp.text}",
        )

    voice_id = resp.json().get("voice_id")
    if not voice_id:
        raise HTTPException(status_code=502, detail="No voice_id returned from ElevenLabs")

    _voice_store["current"] = voice_id
    return JSONResponse({"voice_id": voice_id})


@router.get("/preview-voice")
async def preview_voice():
    """Generate a short TTS sentence using the cloned voice and return audio bytes."""
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="ELEVENLABS_API_KEY not set")

    voice_id = get_latest_voice_id()
    if not voice_id:
        raise HTTPException(
            status_code=422, detail="No cloned voice available. Call /clone-voice first."
        )

    preview_text = (
        "Hello! This is a preview of your cloned voice. "
        "If it sounds like you, you're ready to make the call."
    )

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
            headers={
                "xi-api-key": api_key,
                "Content-Type": "application/json",
            },
            json={
                "text": preview_text,
                "model_id": "eleven_turbo_v2_5",
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.8},
            },
        )

    if resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"ElevenLabs TTS error: {resp.text}",
        )

    return StreamingResponse(
        io.BytesIO(resp.content),
        media_type="audio/mpeg",
        headers={"Content-Disposition": "inline; filename=preview.mp3"},
    )
