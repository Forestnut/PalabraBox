import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faVolumeHigh, faFeather } from '@fortawesome/free-solid-svg-icons'
import type { Speakable } from '../../course/exercises'
import { useSpeaker } from '../../course/useSpeaker'
import { cn } from '../../utils/cn'

interface SpeakButtonProps {
  speakable: Speakable
  label: string
  slow?: boolean
  size?: 'sm' | 'lg'
  className?: string
}

export function SpeakButton({
  speakable,
  label,
  slow = false,
  size = 'sm',
  className,
}: SpeakButtonProps) {
  const say = useSpeaker()
  return (
    <button
      type="button"
      onClick={() => say(speakable, slow)}
      aria-label={label}
      title={label}
      className={cn(
        'shrink-0 inline-flex items-center justify-center rounded-2xl cursor-pointer transition-transform active:scale-95',
        size === 'lg'
          ? 'w-20 h-20 text-3xl bg-linear-to-b from-[#3aa0ff] to-[#1c7ed6] text-white shadow-[0_4px_0_0_#1864ab]'
          : 'w-10 h-10 text-base bg-sky-50 text-sky-600 ring-1 ring-sky-200 hover:bg-sky-100',
        slow &&
          size === 'lg' &&
          'w-14 h-14 text-xl from-sky-100 to-sky-200 text-sky-700 shadow-[0_4px_0_0_#a5d8ff]',
        className,
      )}
    >
      <FontAwesomeIcon icon={slow ? faFeather : faVolumeHigh} />
    </button>
  )
}
