import { useEffect, useRef, useState } from 'react'

type Props = { label: string; holdMs?: number; onActivate: () => void; hint: string }

/**
 * Hold-to-activate SOS button (Master Instruction 10.5): press and hold for 2 seconds with a
 * progress ring; letting go early cancels. Keyboard users hold Space/Enter the same way.
 */
export function HoldButton({ label, holdMs = 2000, onActivate, hint }: Props) {
  const [progress, setProgress] = useState(0)
  const start = useRef<number | null>(null)
  const frame = useRef<number | null>(null)
  const done = useRef(false)

  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    start.current = null
    if (!done.current) setProgress(0)
  }

  const tick = (now: number) => {
    if (start.current === null) start.current = now
    const p = Math.min(1, (now - start.current) / holdMs)
    setProgress(p)
    if (p >= 1) {
      done.current = true
      frame.current = null
      onActivate()
      return
    }
    frame.current = requestAnimationFrame(tick)
  }

  const begin = () => {
    if (frame.current !== null) return
    done.current = false
    frame.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => stop(), []) // eslint-disable-line react-hooks/exhaustive-deps

  const r = 70
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        aria-describedby="sos-hint"
        onPointerDown={(e) => {
          e.preventDefault()
          begin()
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault()
            begin()
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') stop()
        }}
        className="relative flex h-44 w-44 touch-none select-none items-center justify-center rounded-full bg-danger text-2xl font-bold text-soft-white shadow-lg"
      >
        <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="8" />
          <circle
            cx="80"
            cy="80"
            r={r}
            fill="none"
            stroke="#ffffff"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
          />
        </svg>
        <span className="relative">{label}</span>
      </button>
      <p id="sos-hint" className="text-center text-sm text-muted">
        {hint}
      </p>
    </div>
  )
}
