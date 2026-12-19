"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"

const ONE_AT_A_TIME = "gw:audio-play"
const BARS = 28

/** Stable pseudo-random bar heights per clip (decorative waveform). */
function heights(seed: string) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return Array.from({ length: BARS }, (_, i) => {
    h = (h * 1103515245 + 12345 + i) >>> 0
    return 30 + (h % 70)
  })
}

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00")

/**
 * A client's voice note: round play button, animated waveform that fills
 * with progress, and the time. Only one clip plays at a time on the page.
 */
export function AudioNote({ id, src, label, pauseLabel }: { id: string; src: string; label: string; pauseLabel: string }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [d, setD] = useState(0)
  const bars = heights(id)

  // Metadata may load before hydration attaches onLoadedMetadata: read the duration once mounted.
  useEffect(() => {
    const a = ref.current
    if (a && a.readyState >= 1 && Number.isFinite(a.duration)) setD(a.duration)
  }, [])

  useEffect(() => {
    const stopIfOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) ref.current?.pause()
    }
    window.addEventListener(ONE_AT_A_TIME, stopIfOther)
    return () => window.removeEventListener(ONE_AT_A_TIME, stopIfOther)
  }, [id])

  const toggle = () => {
    const a = ref.current
    if (!a) return
    if (a.paused) {
      window.dispatchEvent(new CustomEvent(ONE_AT_A_TIME, { detail: id }))
      void a.play()
    } else a.pause()
  }

  const progress = d ? t / d : 0
  return (
    <div data-playing={playing} className="flex items-center gap-3 rounded-2xl bg-mk-canvas px-3 py-2.5 ring-1 ring-mk-line">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? pauseLabel : label}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cta text-white shadow-[0_8px_18px_-8px_rgba(59,103,214,0.7)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60 focus-visible:ring-offset-2"
      >
        {playing ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5 translate-x-px fill-current" aria-hidden />}
      </button>
      {/* Waveform: bars fill (right → left, RTL) as the clip plays. */}
      <div aria-hidden className="flex h-9 flex-1 items-center gap-[3px]">
        {bars.map((h, i) => (
          <span
            key={i}
            className={cn("gw-bar w-full max-w-[4px] origin-center rounded-full transition-colors", i / BARS < progress ? "bg-cta" : "bg-mk-line")}
            style={{ height: `${h}%`, ["--bar-i" as string]: i }}
          />
        ))}
      </div>
      <span className="w-10 shrink-0 text-end text-xs font-semibold tabular-nums text-mk-muted" dir="ltr">
        {fmt(playing || t ? t : d)}
      </span>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setT(0)
        }}
        onTimeUpdate={(e) => {
          setT(e.currentTarget.currentTime)
          if (Number.isFinite(e.currentTarget.duration)) setD(e.currentTarget.duration)
        }}
        onLoadedMetadata={(e) => setD(e.currentTarget.duration)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setD(e.currentTarget.duration)}
      />
    </div>
  )
}
