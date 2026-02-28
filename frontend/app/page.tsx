"use client"

import { useState, useEffect } from "react"
import { StepIndicator } from "@/components/voice-agent/step-indicator"
import { AudioRecorder } from "@/components/voice-agent/audio-recorder"
import { DocUpload } from "@/components/voice-agent/doc-upload"
import { ScriptEditor } from "@/components/voice-agent/script-editor"
import { VoiceClone } from "@/components/voice-agent/voice-clone"
import { CallControl } from "@/components/voice-agent/call-control"
import { WaveformVisualizer } from "@/components/voice-agent/waveform-visualizer"
import { Button } from "@/components/ui/button"
import { ArrowRight, Zap, Shield, Radio, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { ingestAudio } from "@/lib/api"

export default function VoiceAgentPage() {
  const [step, setStep] = useState(1)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [docFile, setDocFile] = useState<File | null>(null)
  const [currentTime, setCurrentTime] = useState("")
  const [confirmedScript, setConfirmedScript] = useState("")
  const [clonedVoiceId, setClonedVoiceId] = useState<string | undefined>(undefined)
  const [isIngesting, setIsIngesting] = useState(false)
  const [ingestError, setIngestError] = useState<string | null>(null)

  useEffect(() => {
    const update = () => {
      const d = new Date()
      setCurrentTime(
        d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" })
      )
    }
    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [])

  const hasAudio = audioBlob && audioBlob.size > 0
  const hasDoc = docFile !== null
  const canProceed = step === 1 ? hasAudio : step === 2 ? hasDoc && !isIngesting : false

  const handleGenerateScript = async () => {
    if (!audioBlob || !docFile) return
    setIsIngesting(true)
    setIngestError(null)
    try {
      await ingestAudio(audioBlob, docFile)
      setStep(3)
    } catch (e) {
      setIngestError(e instanceof Error ? e.message : "Ingest failed")
    } finally {
      setIsIngesting(false)
    }
  }

  const stepTitles: Record<number, { title: string; subtitle: string }> = {
    1: { title: "VOICE CAPTURE", subtitle: "Record a minimum 30-second voice sample for AI cloning" },
    2: { title: "DOCUMENT INGEST", subtitle: "Upload the reference document for RAG context extraction" },
    3: { title: "SCRIPT REVIEW", subtitle: "AI-generated call script from your voice and document" },
    4: { title: "VOICE CLONING", subtitle: "Creating your AI voice twin via ElevenLabs" },
    5: { title: "MISSION CONTROL", subtitle: "Live outbound call with real-time transcript" },
  }

  const currentStepInfo = stepTitles[step]

  return (
    <div className="relative min-h-screen flex flex-col bg-background overflow-hidden">
      {/* Background grid + scanline */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.72 0.19 165 / 0.5) 1px, transparent 1px), linear-gradient(90deg, oklch(0.72 0.19 165 / 0.5) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
        <div className="scanline absolute inset-0" />
        {/* Top glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-primary/[0.04] rounded-full blur-[100px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-4 md:px-8 py-4 border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/30">
            <Radio className="w-4 h-4 text-primary" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-mono font-bold tracking-[0.2em] text-foreground">
              VOXAI
            </span>
            <span className="text-[10px] font-mono text-muted-foreground tracking-wider hidden md:block">
              VOICE AGENT COMMAND CENTER
            </span>
          </div>
        </div>

        <StepIndicator currentStep={step} />

        <div className="hidden md:flex items-center gap-4 text-[10px] font-mono text-muted-foreground tracking-wider">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span>SYSTEM ONLINE</span>
          </div>
          <span>{currentTime}</span>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex flex-col items-center px-4 md:px-8 py-8 md:py-12">
        {/* Step title */}
        <div className="flex flex-col items-center gap-2 mb-8 md:mb-12">
          <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground tracking-[0.3em]">
            <span>STEP {step.toString().padStart(2, "0")}</span>
            <span className="text-border">/</span>
            <span>05</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-mono font-bold tracking-[0.1em] text-foreground text-center text-balance">
            {currentStepInfo.title}
          </h1>
          <p className="text-sm font-mono text-muted-foreground tracking-wide text-center max-w-lg text-pretty">
            {currentStepInfo.subtitle}
          </p>
        </div>

        {/* Step content */}
        <div className="w-full max-w-2xl flex-1">
          <div
            className={cn(
              "relative rounded-2xl border bg-card/50 backdrop-blur-sm p-6 md:p-8 transition-all duration-500",
              step <= 2 ? "border-border" : "border-primary/20"
            )}
          >
            {/* Corner decorations */}
            <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-primary/30 rounded-tl-lg" />
            <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-primary/30 rounded-tr-lg" />
            <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-primary/30 rounded-bl-lg" />
            <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-primary/30 rounded-br-lg" />

            {/* Step 1: Record */}
            {step === 1 && (
              <AudioRecorder
                onRecordingComplete={(blob) => setAudioBlob(blob)}
                hasRecording={!!hasAudio}
              />
            )}

            {/* Step 2: Upload */}
            {step === 2 && (
              <div className="flex flex-col gap-6">
                <DocUpload onFileSelected={setDocFile} file={docFile} />
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-secondary/30 border border-border">
                  <Shield className="w-4 h-4 text-muted-foreground shrink-0" />
                  <p className="text-xs font-mono text-muted-foreground leading-relaxed">
                    Your document is chunked locally via LangChain, embedded with FastEmbed, and stored in an in-memory Qdrant instance. Nothing leaves the session.
                  </p>
                </div>
              </div>
            )}

            {/* Step 3: Script */}
            {step === 3 && (
              <ScriptEditor onConfirm={(s) => { setConfirmedScript(s); setStep(4) }} />
            )}

            {/* Step 4: Clone */}
            {step === 4 && (
              <VoiceClone audioBlob={audioBlob!} onCloneComplete={(vid) => { setClonedVoiceId(vid); setStep(5) }} />
            )}

            {/* Step 5: Call */}
            {step === 5 && (
              <div className="min-h-[450px] flex flex-col">
                <CallControl script={confirmedScript} voiceId={clonedVoiceId} />
              </div>
            )}
          </div>

          {/* Navigation */}
          {step <= 2 && (
            <div className="flex flex-col items-center gap-2 mt-6">
              <Button
                disabled={!canProceed}
                onClick={step === 1 ? () => setStep(2) : handleGenerateScript}
                className={cn(
                  "font-mono text-xs tracking-[0.15em] h-11 px-8 transition-all duration-300",
                  canProceed
                    ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_20px_oklch(0.72_0.19_165/0.25)]"
                    : "bg-secondary text-muted-foreground"
                )}
              >
                {isIngesting ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />INGESTING...</>
                ) : (
                  <>{step === 1 ? "PROCEED TO INGEST" : "GENERATE SCRIPT"}<ArrowRight className="w-4 h-4 ml-2" /></>
                )}
              </Button>
              {ingestError && (
                <p className="text-xs font-mono text-destructive tracking-wide">{ingestError}</p>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border/50">
        {/* Ambient waveform */}
        <div className="opacity-30">
          <WaveformVisualizer
            isActive={false}
            variant="ambient"
            barCount={120}
            className="h-6"
          />
        </div>
        <div className="flex items-center justify-between px-4 md:px-8 py-3">
          <div className="flex items-center gap-4 md:gap-6 text-[10px] font-mono text-muted-foreground/50 tracking-wider">
            <span className="flex items-center gap-1.5">
              <Zap className="w-3 h-3" />
              POWERED BY ELEVENLABS + MISTRAL
            </span>
            <span className="hidden md:inline">|</span>
            <span className="hidden md:inline">TWILIO TELEPHONY</span>
            <span className="hidden md:inline">|</span>
            <span className="hidden md:inline">QDRANT RAG</span>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground/30 tracking-wider">
            v1.0.0
          </span>
        </div>
      </footer>
    </div>
  )
}
