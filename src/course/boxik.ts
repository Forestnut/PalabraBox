import type { MascotMood } from '../components/ui/Mascot'
import type { BoxikMood } from './types'

/** Content moods (DB) -> the moods the current Boxik SVG can draw. Dedicated art comes in stage 4. */
const moods: Record<BoxikMood, MascotMood> = {
  happy: 'happy',
  thinking: 'idle',
  cheering: 'celebrate',
  sad: 'sad',
  sleeping: 'sleeping',
  surprised: 'happy',
  proud: 'celebrate',
}

export function mascotMood(mood: BoxikMood): MascotMood {
  return moods[mood]
}
