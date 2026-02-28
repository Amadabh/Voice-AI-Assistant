"use client"

import { useState, useRef, useCallback } from "react"
import { FileText, Upload, X, CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"

interface DocUploadProps {
  onFileSelected: (file: File | null) => void
  file: File | null
}

export function DocUpload({ onFileSelected, file }: DocUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback(
    (f: File) => {
      const allowed = [
        "application/pdf",
        "text/plain",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]
      if (allowed.includes(f.type) || f.name.endsWith(".txt") || f.name.endsWith(".pdf")) {
        onFileSelected(f)
      }
    },
    [onFileSelected]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const f = e.dataTransfer.files[0]
      if (f) handleFile(f)
    },
    [handleFile]
  )

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1048576).toFixed(1)} MB`
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      onClick={() => !file && inputRef.current?.click()}
      className={cn(
        "relative flex flex-col items-center justify-center gap-4 p-8 rounded-xl border-2 border-dashed transition-all duration-300 cursor-pointer",
        isDragging && "border-primary bg-primary/5 shadow-[0_0_30px_oklch(0.72_0.19_165/0.15)]",
        file
          ? "border-primary/40 bg-primary/5"
          : "border-border hover:border-primary/30 hover:bg-secondary/30"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.txt,.doc,.docx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFile(f)
        }}
      />

      {file ? (
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10 border border-primary/30">
            <CheckCircle2 className="w-6 h-6 text-primary" />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-sm font-mono text-foreground tracking-wide truncate max-w-[200px]">
              {file.name}
            </span>
            <span className="text-xs font-mono text-muted-foreground">
              {formatSize(file.size)}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onFileSelected(null)
              if (inputRef.current) inputRef.current.value = ""
            }}
            className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
            REMOVE
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div
            className={cn(
              "flex items-center justify-center w-14 h-14 rounded-xl border transition-all duration-300",
              isDragging
                ? "border-primary bg-primary/10"
                : "border-border bg-secondary/50"
            )}
          >
            {isDragging ? (
              <Upload className="w-6 h-6 text-primary" />
            ) : (
              <FileText className="w-6 h-6 text-muted-foreground" />
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-sm font-mono text-foreground tracking-wide">
              DROP DOCUMENT HERE
            </span>
            <span className="text-xs font-mono text-muted-foreground">
              PDF, TXT, DOC — Up to 10MB
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
