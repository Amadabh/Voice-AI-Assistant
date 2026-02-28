"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

interface WaveformVisualizerProps {
  isActive: boolean
  analyserNode?: AnalyserNode | null
  className?: string
  barCount?: number
  variant?: "recording" | "playback" | "ambient"
}

export function WaveformVisualizer({
  isActive,
  analyserNode,
  className,
  barCount = 48,
  variant = "ambient",
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const width = rect.width
    const height = rect.height
    const barWidth = width / barCount
    const gap = 2

    let dataArray: Uint8Array | null = null
    if (analyserNode) {
      dataArray = new Uint8Array(analyserNode.frequencyBinCount)
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < barCount; i++) {
        let barHeight: number

        if (analyserNode && dataArray && isActive) {
          analyserNode.getByteFrequencyData(dataArray)
          const index = Math.floor((i / barCount) * dataArray.length)
          barHeight = (dataArray[index] / 255) * height * 0.8
        } else if (isActive && variant === "recording") {
          const time = Date.now() / 1000
          const wave1 = Math.sin(time * 3 + i * 0.3) * 0.5 + 0.5
          const wave2 = Math.sin(time * 2 + i * 0.5) * 0.3 + 0.5
          const wave3 = Math.sin(time * 5 + i * 0.2) * 0.2 + 0.5
          barHeight = (wave1 * wave2 + wave3) * height * 0.6
        } else {
          const time = Date.now() / 2000
          const wave = Math.sin(time + i * 0.15) * 0.3 + 0.5
          barHeight = wave * height * 0.15
        }

        barHeight = Math.max(barHeight, 2)

        const x = i * barWidth + gap / 2
        const y = (height - barHeight) / 2

        const colorMap = {
          recording: isActive
            ? "oklch(0.72 0.19 165)"
            : "oklch(0.72 0.19 165 / 0.2)",
          playback: isActive
            ? "oklch(0.65 0.18 200)"
            : "oklch(0.65 0.18 200 / 0.2)",
          ambient: "oklch(0.72 0.19 165 / 0.15)",
        }

        ctx.fillStyle = colorMap[variant]
        ctx.beginPath()
        ctx.roundRect(x, y, barWidth - gap, barHeight, 1)
        ctx.fill()
      }

      animationRef.current = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animationRef.current)
    }
  }, [isActive, analyserNode, barCount, variant])

  return (
    <canvas
      ref={canvasRef}
      className={cn("w-full h-16", className)}
    />
  )
}
