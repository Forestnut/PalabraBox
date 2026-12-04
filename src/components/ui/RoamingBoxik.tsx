import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useAnimationControls } from 'motion/react'
import { Mascot, type MascotMood, type MascotSize } from './Mascot'

type Trick = 'wink' | 'close' | 'hop' | 'walk'
const TRICKS: Trick[] = ['wink', 'close', 'hop', 'walk', 'wink', 'hop']

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Boxik with a life of his own: every so often he winks, hops, shuts and reopens his flaps or takes a
 * little stroll to one side and back. Poking him does a trick right away. Children (his speech bubble)
 * travel with him.
 */
export function RoamingBoxik({
  mood,
  size,
  onPoke,
  children,
}: {
  mood?: MascotMood
  size?: MascotSize
  onPoke?: () => void
  children?: ReactNode
}) {
  const controls = useAnimationControls()
  const [gesture, setGesture] = useState<{ kind: 'wink' | 'close' | 'hop'; id: number } | null>(
    null,
  )
  const busy = useRef(false)
  const nextId = useRef(1)

  const play = useCallback(
    async (trick: Trick) => {
      if (busy.current) return
      busy.current = true
      try {
        if (trick === 'walk') {
          const dir = Math.random() < 0.5 ? -1 : 1
          const dist = dir * (36 + Math.random() * 40)
          await controls.start({
            x: dist,
            rotate: [0, -4, 4, -4, 4, 0],
            transition: { duration: 1.4, ease: 'easeInOut' },
          })
          await new Promise((r) => setTimeout(r, 900))
          await controls.start({
            x: 0,
            rotate: [0, 4, -4, 4, -4, 0],
            transition: { duration: 1.4, ease: 'easeInOut' },
          })
        } else {
          setGesture({ kind: trick, id: nextId.current++ })
          await new Promise((r) => setTimeout(r, trick === 'close' ? 1700 : 1300))
        }
      } finally {
        busy.current = false
      }
    },
    [controls],
  )

  useEffect(() => {
    if (reducedMotion()) return
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          if (!document.hidden) void play(TRICKS[Math.floor(Math.random() * TRICKS.length)])
          schedule()
        },
        7000 + Math.random() * 6000,
      )
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [play])

  return (
    <motion.div
      animate={controls}
      className="relative"
      onClick={() => {
        onPoke?.()
        void play(Math.random() < 0.5 ? 'hop' : 'wink')
      }}
    >
      <Mascot mood={mood} size={size} gesture={gesture} />
      {children}
    </motion.div>
  )
}
