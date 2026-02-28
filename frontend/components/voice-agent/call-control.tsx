"use client"

import { useState, useEffect, useRef } from "react"
import { Phone, PhoneOff, Loader2, Signal, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { WaveformVisualizer } from "./waveform-visualizer"
import { cn } from "@/lib/utils"
import { startCall as apiStartCall } from "@/lib/api"

type CallStatus = "ready" | "dialing" | "connected" | "ended"

interface TranscriptEntry {
  role: "agent" | "ai"
  text: string
  timestamp: string
}

const MOCK_CONVERSATION: Omit<TranscriptEntry, "timestamp">[] = [
  { role: "ai", text: "Hi, this is Alex from Vox Technologies. I'm reaching out because I noticed your team recently published a blog post about scaling your microservices architecture..." },
  { role: "agent", text: "Oh hey, yeah we did. How did you come across that?" },
  { role: "ai", text: "We follow engineering blogs in the infrastructure space. Your approach to service mesh was really interesting. I think our platform could help streamline some of those deployment challenges you mentioned." },
  { role: "agent", text: "We're actually pretty happy with our current setup. We use Kubernetes with ArgoCD for deployments." },
  { role: "ai", text: "That's a solid stack. Most of our customers were running similar setups before switching. What we've found is that teams save an average of 12 hours per week on deployment overhead. Would it be worth 15 minutes to see if that applies to your setup?" },
  { role: "agent", text: "12 hours? That's a big claim. What exactly does your platform do differently?" },
  { role: "ai", text: "Let me check on that... Great question. We handle three things: automated infrastructure provisioning with zero-config scaling, native Git integration so deploys happen on push, and intelligent traffic routing that handles spikes without manual intervention." },
  { role: "agent", text: "That does sound interesting. I'd need to loop in our VP of Engineering though." },
  { role: "ai", text: "Absolutely, that makes sense. Would Tuesday or Thursday afternoon work better for a quick 15-minute walkthrough with your team?" },
  { role: "agent", text: "Thursday at 2pm works for us. Can you send over a calendar invite?" },
  { role: "ai", text: "Perfect, I'll send that right over. Thursday at 2pm it is. Thank you for your time, and I look forward to showing you what we've built." },
]

interface CallControlProps {
  script?: string
  voiceId?: string
}

export function CallControl({ script = "", voiceId }: CallControlProps) {
  const [status, setStatus] = useState<CallStatus>("ready")
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [callDuration, setCallDuration] = useState(0)
  const [phoneNumber, setPhoneNumber] = useState("")
  const [callError, setCallError] = useState<string | null>(null)
  const transcriptRef = useRef<HTMLDivElement>(null)

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`
  }

  const getNow = () => {
    const d = new Date()
    return d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" })
  }

  const startCall = async () => {
    if (!phoneNumber.trim()) return
    setCallError(null)
    setStatus("dialing")
    setTranscript([])
    setCallDuration(0)
    try {
      await apiStartCall(script, phoneNumber.trim(), voiceId)
      setStatus("connected")
    } catch (e) {
      setCallError(e instanceof Error ? e.message : "Call failed")
      setStatus("ready")
    }
  }

  const endCall = () => {
    setStatus("ended")
  }

  // Call duration timer
  useEffect(() => {
    if (status !== "connected") return
    const interval = setInterval(() => setCallDuration((d) => d + 1), 1000)
    return () => clearInterval(interval)
  }, [status])

  // Simulate transcript entries
  useEffect(() => {
    if (status !== "connected") return
    let i = 0
    const addEntry = () => {
      if (i >= MOCK_CONVERSATION.length) {
        setTimeout(() => setStatus("ended"), 2000)
        return
      }
      const entry = MOCK_CONVERSATION[i]
      const delay = entry.text.length * 25 + Math.random() * 1500 + 1000
      setTimeout(() => {
        setTranscript((prev) => [
          ...prev,
          { ...entry, timestamp: getNow() },
        ])
        i++
        addEntry()
      }, delay)
    }
    addEntry()
  }, [status])

  // Auto-scroll
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [transcript])

  return (
    <div className="flex flex-col gap-6 h-full">
      {/* Call header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex items-center justify-center w-10 h-10 rounded-xl border transition-all duration-300",
              status === "connected"
                ? "border-primary bg-primary/10 shadow-[0_0_20px_oklch(0.72_0.19_165/0.2)]"
                : status === "dialing"
                  ? "border-primary/50 bg-primary/5"
                  : "border-border bg-secondary/50"
            )}
          >
            {status === "dialing" ? (
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
            ) : (
              <Phone className={cn("w-4 h-4", status === "connected" ? "text-primary" : "text-muted-foreground")} />
            )}
          </div>
          <div>
            <p className="text-sm font-mono text-foreground tracking-wide">{phoneNumber}</p>
            <div className="flex items-center gap-2">
              {status === "connected" && (
                <>
                  <Signal className="w-3 h-3 text-primary" />
                  <span className="text-xs font-mono text-primary tracking-wider">LIVE</span>
                  <span className="text-xs font-mono text-muted-foreground">|</span>
                </>
              )}
              <span className={cn(
                "text-xs font-mono tracking-wider",
                status === "connected" ? "text-primary" : "text-muted-foreground"
              )}>
                {status === "ready" && "READY TO DEPLOY"}
                {status === "dialing" && "ESTABLISHING CONNECTION..."}
                {status === "connected" && (
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    {formatDuration(callDuration)}
                  </span>
                )}
                {status === "ended" && "CALL TERMINATED"}
              </span>
            </div>
          </div>
        </div>

        {status === "connected" && (
          <Button
            onClick={endCall}
            variant="destructive"
            size="sm"
            className="font-mono text-xs tracking-wider"
          >
            <PhoneOff className="w-3.5 h-3.5 mr-1.5" />
            END CALL
          </Button>
        )}
      </div>

      {/* Waveform */}
      {(status === "connected" || status === "dialing") && (
        <div className="px-2">
          <WaveformVisualizer
            isActive={status === "connected"}
            variant={status === "connected" ? "playback" : "ambient"}
            barCount={96}
            className="h-8"
          />
        </div>
      )}

      {/* Transcript */}
      <div
        ref={transcriptRef}
        className={cn(
          "flex-1 min-h-0 overflow-y-auto rounded-xl border p-4 space-y-3",
          status === "connected"
            ? "border-primary/20 bg-secondary/20"
            : "border-border bg-secondary/10"
        )}
      >
        {transcript.length === 0 && status !== "connected" && status !== "dialing" && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <Phone className="w-8 h-8 text-muted-foreground/30" />
            <p className="text-sm font-mono text-muted-foreground/50 tracking-wide">
              {status === "ready" ? "TRANSCRIPT WILL APPEAR HERE" : "CALL COMPLETE"}
            </p>
          </div>
        )}

        {status === "dialing" && transcript.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse [animation-delay:0.3s]" />
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse [animation-delay:0.6s]" />
            </div>
            <p className="text-xs font-mono text-muted-foreground tracking-wider">
              RINGING...
            </p>
          </div>
        )}

        {transcript.map((entry, i) => (
          <div
            key={i}
            className={cn(
              "flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300",
            )}
          >
            <div className="flex flex-col items-center gap-1 pt-0.5">
              <div
                className={cn(
                  "w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-mono font-bold shrink-0",
                  entry.role === "ai"
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "bg-secondary text-muted-foreground border border-border"
                )}
              >
                {entry.role === "ai" ? "AI" : "TG"}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className={cn(
                  "text-[10px] font-mono tracking-wider",
                  entry.role === "ai" ? "text-primary" : "text-muted-foreground"
                )}>
                  {entry.role === "ai" ? "YOU (AI)" : "AGENT"}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground/50">
                  {entry.timestamp}
                </span>
              </div>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {entry.text}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Start call */}
      {status === "ready" && (
        <div className="flex flex-col gap-2">
          <input
            type="tel"
            placeholder="+1 (555) 000-0000 — E.164 format"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className="w-full h-11 px-4 bg-secondary/50 border border-border rounded-xl font-mono text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50"
          />
          {callError && (
            <p className="text-xs font-mono text-destructive tracking-wide">{callError}</p>
          )}
          <Button
            onClick={startCall}
            disabled={!phoneNumber.trim()}
            className="w-full font-mono text-xs tracking-[0.15em] bg-primary text-primary-foreground hover:bg-primary/90 h-12 disabled:opacity-50"
          >
            <Phone className="w-4 h-4 mr-2" />
            INITIATE OUTBOUND CALL
          </Button>
        </div>
      )}

      {/* Call ended summary */}
      {status === "ended" && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-secondary/30 border border-border">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-mono text-muted-foreground tracking-wider">CALL DURATION</span>
            <span className="text-sm font-mono text-foreground">{formatDuration(callDuration)}</span>
          </div>
          <div className="flex flex-col gap-0.5 text-right">
            <span className="text-xs font-mono text-muted-foreground tracking-wider">MESSAGES</span>
            <span className="text-sm font-mono text-foreground">{transcript.length}</span>
          </div>
        </div>
      )}
    </div>
  )
}
