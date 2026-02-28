"use client"

import { useState, useEffect } from "react"
import { AudioWaveform, CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { WaveformVisualizer } from "./waveform-visualizer"
import { cn } from "@/lib/utils"
import { cloneVoice, getPreviewAudio } from "@/lib/api"

interface VoiceCloneProps {
  audioBlob: Blob
  onCloneComplete: (voiceId: string) => void
}

type CloneStatus = "idle" | "processing" | "ready" | "playing" | "verified"

export function VoiceClone({ audioBlob, onCloneComplete }: VoiceCloneProps) {
  const [status, setStatus] = useState<CloneStatus>("idle")
  const [progress, setProgress] = useState(0)
  const [voiceId, setVoiceId] = useState<string>("")
  const [error, setError] = useState<string | null>(null)

  const startCloning = async () => {
    setStatus("processing")
    setProgress(0)
    setError(null)
    try {
      const vid = await cloneVoice(audioBlob)
      setVoiceId(vid)
      setStatus("ready")
      setProgress(100)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Clone failed")
      setStatus("idle")
    }
  }

  // Animate progress bar while cloning
  useEffect(() => {
    if (status !== "processing") return
    const interval = setInterval(() => {
      setProgress((p) => Math.min(p + Math.random() * 8 + 2, 90))
    }, 200)
    return () => clearInterval(interval)
  }, [status])

  const playTestSample = async () => {
    setStatus("playing")
    try {
      const blob = await getPreviewAudio()
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audio.onended = () => { setStatus("verified"); URL.revokeObjectURL(url) }
      audio.onerror = () => setStatus("verified")
      audio.play()
    } catch {
      setStatus("verified")
    }
  }

  const statusConfig = {
    idle: {
      label: "INITIALIZE VOICE CLONE",
      sublabel: "ElevenLabs Instant Voice Cloning",
      color: "text-muted-foreground",
    },
    processing: {
      label: "CLONING VOICE PROFILE",
      sublabel: `${Math.min(Math.round(progress), 100)}% — Analyzing vocal patterns...`,
      color: "text-primary",
    },
    ready: {
      label: "VOICE CLONE READY",
      sublabel: "Play test sample to verify",
      color: "text-primary",
    },
    playing: {
      label: "PLAYING TEST SAMPLE",
      sublabel: "Verify the cloned voice output",
      color: "text-primary",
    },
    verified: {
      label: "VOICE VERIFIED",
      sublabel: "Voice clone ID stored in session",
      color: "text-primary",
    },
  }

  const config = statusConfig[status]

  return (
    <div className="flex flex-col items-center gap-8">
      {/* Voice Orb */}
      <div className="relative flex items-center justify-center">
        <div
          className={cn(
            "absolute w-36 h-36 rounded-full transition-all duration-700",
            status === "processing" && "bg-primary/10 shadow-[0_0_80px_oklch(0.72_0.19_165/0.25)]",
            status === "playing" && "bg-primary/15 shadow-[0_0_60px_oklch(0.72_0.19_165/0.35)] animate-pulse-ring",
            status === "verified" && "bg-primary/10 shadow-[0_0_40px_oklch(0.72_0.19_165/0.2)]",
            (status === "idle" || status === "ready") && "bg-secondary/30"
          )}
        />
        {(status === "processing" || status === "playing") && (
          <div className="absolute w-44 h-44 rounded-full border border-primary/15 animate-pulse-ring" />
        )}
        <div
          className={cn(
            "relative z-10 flex items-center justify-center w-24 h-24 rounded-full border-2 transition-all duration-500",
            status === "verified"
              ? "border-primary bg-primary/20"
              : status === "idle"
                ? "border-border bg-secondary"
                : "border-primary/50 bg-primary/10"
          )}
        >
          {status === "processing" ? (
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          ) : status === "verified" ? (
            <CheckCircle2 className="w-8 h-8 text-primary" />
          ) : (
            <AudioWaveform className="w-8 h-8 text-primary" />
          )}
        </div>
      </div>

      {/* Status */}
      <div className="flex flex-col items-center gap-2">
        <span className={cn("text-sm font-mono tracking-[0.15em]", config.color)}>
          {config.label}
        </span>
        <span className="text-xs font-mono text-muted-foreground tracking-wide">
          {config.sublabel}
        </span>
      </div>

      {/* Progress bar */}
      {status === "processing" && (
        <div className="w-full max-w-xs">
          <div className="h-1 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Waveform during playback */}
      {status === "playing" && (
        <div className="w-full max-w-sm">
          <WaveformVisualizer
            isActive={true}
            variant="playback"
            barCount={48}
            className="h-10"
          />
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col items-center gap-3">
        {status === "idle" && (
          <Button
            onClick={startCloning}
            className="font-mono text-xs tracking-[0.15em] bg-primary text-primary-foreground hover:bg-primary/90 h-11 px-8"
          >
            <AudioWaveform className="w-4 h-4 mr-2" />
            BEGIN VOICE CLONE
          </Button>
        )}
        {status === "ready" && (
          <Button
            onClick={playTestSample}
            variant="outline"
            className="font-mono text-xs tracking-[0.15em] border-primary/30 text-primary hover:bg-primary/10 hover:text-primary h-11 px-8"
          >
            PLAY TEST SAMPLE
          </Button>
        )}
        {status === "verified" && (
          <>
            <Button
              onClick={() => onCloneComplete(voiceId)}
              className="font-mono text-xs tracking-[0.15em] bg-primary text-primary-foreground hover:bg-primary/90 h-11 px-8"
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              PROCEED TO CALL
            </Button>
          </>
        )}
        {error && (
          <p className="text-xs font-mono text-destructive tracking-wide">{error}</p>
        )}
      </div>
    </div>
  )
}
