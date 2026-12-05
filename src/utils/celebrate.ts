import confetti from 'canvas-confetti'

const COLORS = ['#FBBF24', '#34D399', '#F87171', '#60A5FA']

/** Two cannons of confetti from the lower corners. Does nothing when the person prefers reduced motion. */
export function fireConfetti(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const common = { particleCount: 70, spread: 70, startVelocity: 48, colors: COLORS, zIndex: 60 }
  void confetti({ ...common, angle: 60, origin: { x: 0, y: 0.85 } })
  void confetti({ ...common, angle: 120, origin: { x: 1, y: 0.85 } })
}
