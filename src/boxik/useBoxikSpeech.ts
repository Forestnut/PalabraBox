import { useCallback, useEffect, useRef, useState } from 'react'
import { POKE_LINES, linePool, pickLine, type Line, type SpeechContext } from './lines'

const FIRST_DELAY_MS = 900
const SHOWN_MS = 5200
const GAP_MIN_MS = 20000
const GAP_MAX_MS = 36000

/**
 * What Boxik says on the main menu: a line soon after arriving, then a new one now and then (never the
 * same twice in a row), and a quick reply whenever he is poked. Between lines the bubble is gone.
 */
export function useBoxikSpeech(ctx: SpeechContext): { line: Line | null; poke: () => void } {
  const [line, setLine] = useState<Line | null>(null)
  const last = useRef<Line | null>(null)
  const ctxRef = useRef(ctx)
  const timers = useRef<{ hide?: number; next?: number }>({})

  useEffect(() => {
    ctxRef.current = ctx
  })

  const show = useCallback((l: Line) => {
    last.current = l
    setLine(l)
    window.clearTimeout(timers.current.hide)
    timers.current.hide = window.setTimeout(() => setLine(null), SHOWN_MS)
  }, [])

  useEffect(() => {
    const t = timers.current
    const schedule = (delay: number) => {
      t.next = window.setTimeout(() => {
        if (!document.hidden) show(pickLine(linePool(ctxRef.current), last.current, Math.random))
        schedule(GAP_MIN_MS + Math.random() * (GAP_MAX_MS - GAP_MIN_MS))
      }, delay)
    }
    schedule(FIRST_DELAY_MS)
    return () => {
      window.clearTimeout(t.next)
      window.clearTimeout(t.hide)
    }
  }, [show])

  const poke = useCallback(() => show(pickLine(POKE_LINES, last.current, Math.random)), [show])
  return { line, poke }
}
