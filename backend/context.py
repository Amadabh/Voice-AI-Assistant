"""
context.py — In-memory script store + message manipulation helpers.
"""
from typing import List, Dict, Any

# Single-session in-memory store
_store: Dict[str, str] = {}


def set_script(agent_id: str, script: str) -> None:
    _store[agent_id] = script


def get_script(agent_id: str) -> str | None:
    return _store.get(agent_id)


def get_latest_script() -> str | None:
    """Return most recently stored script (single-session convenience)."""
    if not _store:
        return None
    return list(_store.values())[-1]


def inject_script(messages: List[Dict[str, Any]], script: str) -> List[Dict[str, Any]]:
    """
    Prepend or replace the first system message with the confirmed call script.
    Any existing system message is extended rather than dropped, so ElevenLabs
    built-in instructions are preserved.
    """
    system_content = (
        f"You are an AI voice agent on a live phone call. "
        f"Follow this confirmed call script:\n\n{script}\n\n"
        f"Be natural, concise, and adapt to what the other person says."
    )

    result = list(messages)
    if result and result[0].get("role") == "system":
        existing = result[0].get("content", "")
        result[0] = {
            "role": "system",
            "content": f"{system_content}\n\n---\nAdditional context:\n{existing}",
        }
    else:
        result.insert(0, {"role": "system", "content": system_content})

    return result


def trim_history(
    messages: List[Dict[str, Any]], limit: int = 10
) -> List[Dict[str, Any]]:
    """
    Keep the system message (if present) + the last `limit` non-system turns.
    """
    system_msgs = [m for m in messages if m.get("role") == "system"]
    non_system = [m for m in messages if m.get("role") != "system"]
    trimmed = non_system[-limit:]
    return system_msgs + trimmed
