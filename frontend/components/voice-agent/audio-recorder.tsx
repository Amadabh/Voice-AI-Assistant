"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { Mic, Square, RotateCcw, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { WaveformVisualizer } from "./waveform-visualizer"
import { cn } from "@/lib/utils"

interface AudioRecorderProps {
  onRecordingComplete: (blob: Blob) => void
  hasRecording: boolean
}

export function AudioRecorder({ onRecordingComplete, hasRecording }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [duration, setDuration] = useState(0)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const MIN_DURATION = 30

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const audioContext = new AudioContext()
      const source = audioContext.createMediaStreamSource(stream)
      const analyserNode = audioContext.createAnalyser()
      analyserNode.fftSize = 256
      source.connect(analyserNode)
      setAnalyser(analyserNode)

      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" })
        onRecordingComplete(blob)
        stream.getTracks().forEach((t) => t.stop())
        setAnalyser(null)
      }

      mediaRecorder.start()
      setIsRecording(true)
      setDuration(0)

      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1)
      }, 1000)
    } catch {
      console.error("Microphone access denied")
    }
  }, [onRecordingComplete])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop()
    }
    if (timerRef.current) clearInterval(timerRef.current)
    setIsRecording(false)
  }, [])

  const resetRecording = useCallback(() => {
    setDuration(0)
    chunksRef.current = []
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
    }
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Orb */}
      <div className="relative flex items-center justify-center">
        <div
          className={cn(
            "absolute w-32 h-32 rounded-full transition-all duration-700",
            isRecording
              ? "bg-primary/10 shadow-[0_0_60px_oklch(0.72_0.19_165/0.3)] scale-110"
              : hasRecording
                ? "bg-primary/5 shadow-[0_0_30px_oklch(0.72_0.19_165/0.15)]"
                : "bg-secondary/50"
          )}
        />
        {isRecording && (
          <>
            <div className="absolute w-40 h-40 rounded-full border border-primary/20 animate-pulse-ring" />
            <div className="absolute w-48 h-48 rounded-full border border-primary/10 animate-pulse-ring [animation-delay:0.5s]" />
          </>
        )}
        <button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={hasRecording && !isRecording}
          className={cn(
            "relative z-10 flex items-center justify-center w-20 h-20 rounded-full border-2 transition-all duration-500 cursor-pointer",
            isRecording
              ? "border-primary bg-primary/20 hover:bg-primary/30"
              : hasRecording
                ? "border-primary/50 bg-primary/10"
                : "border-border bg-secondary hover:border-primary/50 hover:bg-secondary/80"
          )}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
        >
          {isRecording ? (
            <Square className="w-6 h-6 text-primary" />
          ) : hasRecording ? (
            <CheckCircle2 className="w-7 h-7 text-primary" />
          ) : (
            <Mic className="w-7 h-7 text-foreground" />
          )}
        </button>
      </div>

      {/* Timer */}
      <div className="flex flex-col items-center gap-2">
        <span className="font-mono text-2xl tracking-wider text-foreground tabular-nums">
          {formatTime(duration)}
        </span>
        {isRecording && duration < MIN_DURATION && (
          <span className="text-xs font-mono text-muted-foreground tracking-wide">
            {"MIN 0:30 REQUIRED"}
          </span>
        )}
        {isRecording && duration >= MIN_DURATION && (
          <span className="text-xs font-mono text-primary tracking-wide">
            {"READY TO CAPTURE"}
          </span>
        )}
        {hasRecording && !isRecording && (
          <span className="text-xs font-mono text-primary tracking-wide">
            {"VOICE SAMPLE CAPTURED"}
          </span>
        )}
      </div>

      {/* Waveform */}
      <div className="w-full max-w-sm">
        <WaveformVisualizer
          isActive={isRecording}
          analyserNode={analyser}
          variant="recording"
          barCount={64}
          className="h-12"
        />
      </div>

      {/* Status labels */}
      <div className="flex items-center gap-4">
        {!isRecording && !hasRecording && (
          <p className="text-sm text-muted-foreground font-mono tracking-wide">
            TAP TO BEGIN VOICE CAPTURE
          </p>
        )}
        {isRecording && (
          <Button
            variant="outline"
            size="sm"
            onClick={stopRecording}
            disabled={duration < MIN_DURATION}
            className="font-mono text-xs tracking-wider border-primary/30 text-primary hover:bg-primary/10 hover:text-primary"
          >
            <Square className="w-3 h-3 mr-2" />
            STOP RECORDING
          </Button>
        )}
        {hasRecording && !isRecording && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetRecording()
              onRecordingComplete(new Blob())
            }}
            className="font-mono text-xs tracking-wider text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="w-3 h-3 mr-2" />
            RE-RECORD
          </Button>
        )}
      </div>
    </div>
  )
}
