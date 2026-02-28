"use client"

import { useState, useEffect, useRef } from "react"
import { Sparkles, Check, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { generateScript } from "@/lib/api"

interface ScriptEditorProps {
  onConfirm: (script: string) => void
}


export function ScriptEditor({ onConfirm }: ScriptEditorProps) {
  const [script, setScript] = useState("")
  const [isStreaming, setIsStreaming] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [genError, setGenError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const displayRef = useRef<HTMLDivElement>(null)

  // Real SSE streaming from backend
  useEffect(() => {
    if (!isStreaming) return
    generateScript(
      (token) => setScript((prev) => prev + token),
      () => setIsStreaming(false),
      (err) => { setGenError(err); setIsStreaming(false) }
    )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Auto-scroll during streaming
  useEffect(() => {
    if (displayRef.current && isStreaming) {
      displayRef.current.scrollTop = displayRef.current.scrollHeight
    }
  }, [script, isStreaming])

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/30">
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-mono text-foreground tracking-wide">
              GENERATED SCRIPT
            </h3>
            <p className="text-xs font-mono text-muted-foreground">
              {isStreaming ? "STREAMING FROM MISTRAL SMALL..." : genError ? "GENERATION ERROR" : "GENERATION COMPLETE"}
            </p>
          </div>
        </div>
        {!isStreaming && !confirmed && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setIsEditing(!isEditing)
              if (!isEditing) {
                setTimeout(() => textareaRef.current?.focus(), 100)
              }
            }}
            className="font-mono text-xs tracking-wider text-muted-foreground hover:text-foreground"
          >
            <Pencil className="w-3 h-3 mr-1.5" />
            {isEditing ? "PREVIEW" : "EDIT"}
          </Button>
        )}
      </div>

      {/* Script display */}
      <div className="relative flex-1 min-h-0">
        {isStreaming && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] font-mono text-primary tracking-wider">LIVE</span>
          </div>
        )}

        {isEditing ? (
          <textarea
            ref={textareaRef}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="w-full h-full min-h-[350px] p-4 bg-secondary/50 border border-border rounded-xl font-mono text-sm text-foreground leading-relaxed resize-none focus:outline-none focus:border-primary/50 focus:shadow-[0_0_15px_oklch(0.72_0.19_165/0.1)]"
          />
        ) : (
          <div
            ref={displayRef}
            className={cn(
              "w-full h-full min-h-[350px] max-h-[450px] overflow-y-auto p-4 bg-secondary/30 border border-border rounded-xl font-mono text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap",
              isStreaming && "border-primary/20"
            )}
          >
            {script}
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-0.5 bg-primary animate-pulse" />
            )}
          </div>
        )}
      </div>

      {/* Error */}
      {genError && (
        <p className="text-xs font-mono text-destructive tracking-wide">{genError}</p>
      )}

      {/* Confirm */}
      {!isStreaming && !confirmed && !genError && (
        <Button
          onClick={() => {
            setConfirmed(true)
            setIsEditing(false)
            onConfirm(script)
          }}
          className="w-full font-mono text-xs tracking-[0.15em] bg-primary text-primary-foreground hover:bg-primary/90 h-11"
        >
          <Check className="w-4 h-4 mr-2" />
          CONFIRM SCRIPT
        </Button>
      )}
      {confirmed && (
        <div className="flex items-center justify-center gap-2 py-3 rounded-xl bg-primary/10 border border-primary/30">
          <Check className="w-4 h-4 text-primary" />
          <span className="text-xs font-mono text-primary tracking-wider">SCRIPT LOCKED IN</span>
        </div>
      )}
    </div>
  )
}
