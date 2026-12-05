import { useEffect, useRef, useState } from 'react'

const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Counts from what is shown now to `target`, so a changed number visibly moves. Jumps straight there when motion is reduced. */
export function useCountUp(target: number, ms = 700): number {
  const [shown, setShown] = useState(() => (reduced() ? target : 0))
  const current = useRef(shown)

  useEffect(() => {
    if (reduced()) {
      current.current = target
      const id = window.setTimeout(() => setShown(target), 0)
      return () => window.clearTimeout(id)
    }
    const from = current.current
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms)
      const value = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)))
      current.current = value
      setShown(value)
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])

  return shown
}
