"""
call.py — /start-call route: Creates ElevenLabs agent + initiates outbound Twilio call.
"""
import os
import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from context import set_script
from clone import get_latest_voice_id

router = APIRouter()


class StartCallRequest(BaseModel):
    script: str
    voice_id: str | None = None          # falls back to cloned voice in memory
    to_number: str                        # E.164 format, e.g. +14155551234
    custom_llm_url: str = "http://localhost:8000/v1/chat/completions"


@router.post("/start-call")
async def start_call(req: StartCallRequest):
    api_key = os.getenv("ELEVENLABS_API_KEY")
    phone_number_id = os.getenv("ELEVENLABS_PHONE_NUMBER_ID")

    if not api_key:
        raise HTTPException(status_code=500, detail="ELEVENLABS_API_KEY not set")
    if not phone_number_id:
        raise HTTPException(status_code=500, detail="ELEVENLABS_PHONE_NUMBER_ID not set")

    voice_id = req.voice_id or get_latest_voice_id()
    if not voice_id:
        raise HTTPException(
            status_code=422,
            detail="No voice_id available. Call /clone-voice first or pass voice_id in body.",
        )

    headers = {
        "xi-api-key": api_key,
        "Content-Type": "application/json",
    }

    # ── 1. Create ElevenLabs Conversational AI agent ─────────────────────────
    agent_payload = {
        "name": "VoiceAgentCall",
        "conversation_config": {
            "agent": {
                "prompt": {
                    "prompt": req.script,
                },
                "first_message": "Hello, this is an AI assistant calling on behalf of the user. How can I help you today?",
                "language": "en",
            },
            "tts": {
                "voice_id": voice_id,
                "model_id": "eleven_turbo_v2_5",
            },
            "llm": {
                "type": "custom_llm",
                "custom_llm": {
                    "url": req.custom_llm_url,
                    "request_timeout_secs": 30,
                },
                "temperature": 0.7,
                "max_tokens": 512,
            },
        },
        "platform_settings": {
            "auth": {"enable_auth": False},
        },
    }

    async with httpx.AsyncClient(timeout=30) as client:
        agent_resp = await client.post(
            "https://api.elevenlabs.io/v1/convai/agents/create",
            headers=headers,
            json=agent_payload,
        )

    if agent_resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=502,
            detail=f"ElevenLabs agent creation error: {agent_resp.text}",
        )

    agent_id = agent_resp.json().get("agent_id")
    if not agent_id:
        raise HTTPException(status_code=502, detail="No agent_id returned from ElevenLabs")

    # Store script keyed by agent_id so the /v1/chat/completions endpoint can use it
    set_script(agent_id, req.script)

    # ── 2. Initiate outbound call via Twilio ──────────────────────────────────
    call_payload = {
        "agent_id": agent_id,
        "agent_phone_number_id": phone_number_id,
        "to_number": req.to_number,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        call_resp = await client.post(
            "https://api.elevenlabs.io/v1/convai/twilio/outbound-call",
            headers=headers,
            json=call_payload,
        )

    if call_resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=502,
            detail=f"ElevenLabs outbound call error: {call_resp.text}",
        )

    call_data = call_resp.json()
    return JSONResponse(
        {
            "agent_id": agent_id,
            "call_sid": call_data.get("callSid") or call_data.get("call_sid"),
            "status": "call_initiated",
        }
    )
