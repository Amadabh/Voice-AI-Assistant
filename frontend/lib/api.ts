const API_BASE = "http://localhost:8000"

export async function ingestAudio(audio: Blob, document: File) {
    const form = new FormData()
    form.append("audio", audio, "recording.webm")
    form.append("document", document)
    const res = await fetch(`${API_BASE}/ingest`, { method: "POST", body: form })
    if (!res.ok) throw new Error(await res.text())
    return res.json() as Promise<{ session_id: string; transcript: string; chunks_indexed: number }>
}

export async function generateScript(
    onToken: (t: string) => void,
    onDone: () => void,
    onError: (e: string) => void
) {
    const res = await fetch(`${API_BASE}/generate-script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
    })
    if (!res.ok || !res.body) { onError("generate-script failed"); return }
    const reader = res.body.getReader()
    const dec = new TextDecoder()
    let buf = ""
    while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split("\n")
        buf = lines.pop() ?? ""
        for (const line of lines) {
            if (!line.startsWith("data: ")) continue
            const raw = line.slice(6).trim()
            if (raw === "[DONE]") { onDone(); return }
            try {
                const obj = JSON.parse(raw)
                if (obj.token) onToken(obj.token)
                if (obj.error) onError(obj.error)
            } catch { /* ignore */ }
        }
    }
    onDone()
}

export async function cloneVoice(audio: Blob): Promise<string> {
    const form = new FormData()
    form.append("audio", audio, "recording.webm")
    const res = await fetch(`${API_BASE}/clone-voice`, { method: "POST", body: form })
    if (!res.ok) throw new Error(await res.text())
    const data = await res.json()
    return data.voice_id as string
}

export async function getPreviewAudio(): Promise<Blob> {
    const res = await fetch(`${API_BASE}/preview-voice`)
    if (!res.ok) throw new Error(await res.text())
    return res.blob()
}

export async function startCall(script: string, toNumber: string, voiceId?: string) {
    const res = await fetch(`${API_BASE}/start-call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script, to_number: toNumber, voice_id: voiceId }),
    })
    if (!res.ok) throw new Error(await res.text())
    return res.json() as Promise<{ agent_id: string; call_sid: string; status: string }>
}
