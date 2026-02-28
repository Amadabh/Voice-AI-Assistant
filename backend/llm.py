"""
llm.py — /v1/chat/completions: OpenAI-compatible SSE endpoint consumed by ElevenLabs during calls.

Key behaviours:
  1. Immediately stream a filler chunk so the call never goes silent during tool calls.
  2. Inject confirmed call script into system message.
  3. Trim conversation history to last 10 turns.
  4. Call Mistral Small with tools (custom + ElevenLabs system tools passed through).
  5. Handle tool calls: execute, inject result, continue streaming.
  6. End every response with `data: [DONE]`.
"""
import os
import json
import uuid
import asyncio
from typing import List, Any

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from mistralai import Mistral
from mistralai.models import (
    AssistantMessage,
    ToolMessage,
    UserMessage,
    SystemMessage,
)

from context import get_latest_script, inject_script, trim_history
from tools import TOOL_DEFINITIONS, execute_tool

router = APIRouter()


# ─── Request / Response schemas ───────────────────────────────────────────────

class Message(BaseModel):
    role: str
    content: str | list | None = None
    tool_calls: list | None = None
    tool_call_id: str | None = None
    name: str | None = None


class ChatCompletionRequest(BaseModel):
    model: str = "mistral-small-latest"
    messages: List[Message]
    stream: bool = True
    tools: List[Any] | None = None       # ElevenLabs passes its own system tools
    temperature: float | None = 0.7
    max_tokens: int | None = 512


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _make_sse_chunk(content: str, finish_reason: str | None = None) -> str:
    """Build a single SSE data line matching OpenAI streaming format."""
    chunk_id = f"chatcmpl-{uuid.uuid4().hex[:8]}"
    delta = {"role": "assistant", "content": content}
    choice = {
        "index": 0,
        "delta": delta,
        "finish_reason": finish_reason,
    }
    payload = {
        "id": chunk_id,
        "object": "chat.completion.chunk",
        "choices": [choice],
    }
    return f"data: {json.dumps(payload)}\n\n"


def _messages_to_mistral(messages: List[Message]) -> list:
    """Convert Pydantic Message list to Mistral SDK message dicts."""
    out = []
    for m in messages:
        content = m.content or ""
        if isinstance(content, list):
            # Flatten content blocks to plain text
            content = " ".join(
                block.get("text", "") if isinstance(block, dict) else str(block)
                for block in content
            )
        role = m.role
        if role == "system":
            out.append({"role": "system", "content": content})
        elif role == "user":
            out.append({"role": "user", "content": content})
        elif role == "assistant":
            entry: dict = {"role": "assistant", "content": content}
            if m.tool_calls:
                entry["tool_calls"] = m.tool_calls
            out.append(entry)
        elif role == "tool":
            out.append({
                "role": "tool",
                "content": content,
                "tool_call_id": m.tool_call_id or "",
            })
    return out


# ─── Main endpoint ────────────────────────────────────────────────────────────

@router.post("/v1/chat/completions")
async def chat_completions(request: ChatCompletionRequest):
    api_key = os.getenv("MISTRAL_API_KEY")

    async def event_stream():
        # ── 0. Filler — prevents silent calls during processing ───────────────
        yield _make_sse_chunk("Let me check on that... ")
        await asyncio.sleep(0)  # flush

        if not api_key:
            yield _make_sse_chunk("[Error: MISTRAL_API_KEY not set]", finish_reason="stop")
            yield "data: [DONE]\n\n"
            return

        try:
            # ── 1. Convert + inject script + trim ─────────────────────────────
            raw_messages = _messages_to_mistral(request.messages)
            script = get_latest_script()
            if script:
                raw_messages = inject_script(raw_messages, script)
            raw_messages = trim_history(raw_messages, limit=10)

            # ── 2. Merge ElevenLabs system tools + custom tools ───────────────
            el_tools = request.tools or []
            all_tools = list(el_tools) + TOOL_DEFINITIONS  # pass both through

            client = Mistral(api_key=api_key)

            # ── 3. Agentic loop (handles one round of tool calling) ───────────
            for _round in range(3):  # max 3 tool call rounds
                stream = await client.chat.stream_async(
                    model="mistral-small-latest",
                    messages=raw_messages,
                    tools=all_tools if all_tools else None,
                    temperature=request.temperature or 0.7,
                    max_tokens=request.max_tokens or 512,
                )

                full_content = ""
                tool_calls_acc = []

                async for chunk in stream:
                    choice = chunk.data.choices[0]
                    delta = choice.delta

                    # Stream text tokens
                    if delta and delta.content:
                        full_content += delta.content
                        yield _make_sse_chunk(delta.content)
                        await asyncio.sleep(0)

                    # Accumulate tool calls
                    if delta and delta.tool_calls:
                        for tc in delta.tool_calls:
                            tool_calls_acc.append(tc)

                    if choice.finish_reason == "stop":
                        yield _make_sse_chunk("", finish_reason="stop")
                        yield "data: [DONE]\n\n"
                        return

                    if choice.finish_reason == "tool_calls":
                        break

                # ── Execute tool calls and loop ───────────────────────────────
                if not tool_calls_acc:
                    yield _make_sse_chunk("", finish_reason="stop")
                    yield "data: [DONE]\n\n"
                    return

                # Append assistant turn with tool calls
                raw_messages.append({
                    "role": "assistant",
                    "content": full_content,
                    "tool_calls": [
                        {
                            "id": tc.id if hasattr(tc, "id") else str(uuid.uuid4()),
                            "type": "function",
                            "function": {
                                "name": tc.function.name if hasattr(tc, "function") else tc.get("function", {}).get("name", ""),
                                "arguments": tc.function.arguments if hasattr(tc, "function") else tc.get("function", {}).get("arguments", "{}"),
                            },
                        }
                        for tc in tool_calls_acc
                    ],
                })

                # Execute each tool call
                for tc in tool_calls_acc:
                    fn = tc.function if hasattr(tc, "function") else tc.get("function", {})
                    fn_name = fn.name if hasattr(fn, "name") else fn.get("name", "")
                    fn_args_raw = fn.arguments if hasattr(fn, "arguments") else fn.get("arguments", "{}")
                    try:
                        fn_args = json.loads(fn_args_raw) if isinstance(fn_args_raw, str) else fn_args_raw
                    except json.JSONDecodeError:
                        fn_args = {}

                    tool_result = execute_tool(fn_name, fn_args)
                    tc_id = tc.id if hasattr(tc, "id") else str(uuid.uuid4())
                    raw_messages.append({
                        "role": "tool",
                        "content": tool_result,
                        "tool_call_id": tc_id,
                    })

            # If we exhausted rounds, close
            yield _make_sse_chunk("", finish_reason="stop")
            yield "data: [DONE]\n\n"

        except Exception as e:
            yield _make_sse_chunk(f"[Error: {e}]", finish_reason="stop")
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
