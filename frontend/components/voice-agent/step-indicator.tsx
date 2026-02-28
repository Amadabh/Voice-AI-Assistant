"use client"

import { cn } from "@/lib/utils"
import { Mic, FileText, ScrollText, AudioWaveform, Phone } from "lucide-react"

const steps = [
  { id: 1, label: "CAPTURE", icon: Mic },
  { id: 2, label: "INGEST", icon: FileText },
  { id: 3, label: "SCRIPT", icon: ScrollText },
  { id: 4, label: "CLONE", icon: AudioWaveform },
  { id: 5, label: "DEPLOY", icon: Phone },
]

interface StepIndicatorProps {
  currentStep: number
}

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  return (
    <div className="flex items-center gap-1 md:gap-2">
      {steps.map((step, i) => {
        const Icon = step.icon
        const isActive = step.id === currentStep
        const isDone = step.id < currentStep

        return (
          <div key={step.id} className="flex items-center gap-1 md:gap-2">
            <div className="flex items-center gap-1.5 md:gap-2">
              <div
                className={cn(
                  "relative flex items-center justify-center w-8 h-8 md:w-9 md:h-9 rounded-lg border transition-all duration-500",
                  isActive &&
                    "border-primary bg-primary/10 shadow-[0_0_15px_oklch(0.72_0.19_165/0.3)]",
                  isDone && "border-primary/50 bg-primary/5",
                  !isActive && !isDone && "border-border bg-secondary/50"
                )}
              >
                {isActive && (
                  <div className="absolute inset-0 rounded-lg bg-primary/20 animate-pulse-ring" />
                )}
                <Icon
                  className={cn(
                    "w-3.5 h-3.5 md:w-4 md:h-4 relative z-10 transition-colors duration-300",
                    isActive && "text-primary",
                    isDone && "text-primary/70",
                    !isActive && !isDone && "text-muted-foreground"
                  )}
                />
              </div>
              <span
                className={cn(
                  "hidden lg:block text-[10px] font-mono tracking-[0.2em] transition-colors duration-300",
                  isActive && "text-primary",
                  isDone && "text-primary/60",
                  !isActive && !isDone && "text-muted-foreground/50"
                )}
              >
                {step.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={cn(
                  "w-4 md:w-8 lg:w-12 h-px transition-colors duration-500",
                  isDone ? "bg-primary/40" : "bg-border"
                )}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
