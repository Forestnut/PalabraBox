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

/** Rounded cartoon speaker: a chunky cone and two soft sound waves, drawn to match Boxik's outlines. */
function SpeakerIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path
        d="M5 12.5h4.2L15.5 7.4a1 1 0 0 1 1.6.8v15.6a1 1 0 0 1-1.6.8L9.2 19.5H5a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5Z"
        fill="currentColor"
      />
      <path d="M21.5 12.2a5.2 5.2 0 0 1 0 7.6" />
      <path d="M25 8.6a10 10 0 0 1 0 14.8" />
    </svg>
  )
}

export function SpeakButton({
  speakable,
  label,
  slow = false,
  size = 'sm',
  className,
}: SpeakButtonProps) {
  const say = useSpeaker()
  const large = size === 'lg'
  return (
    <button
      type="button"
      onClick={() => say(speakable, slow)}
      aria-label={label}
      title={label}
      className={cn(
        'shrink-0 inline-flex flex-col items-center justify-center cursor-pointer transition-transform active:translate-y-1',
        large
          ? slow
            ? 'w-16 h-16 rounded-2xl bg-white text-pb-emerald border-2 border-pb-line shadow-[0_4px_0_0_#e6dfd2] active:shadow-none'
            : 'w-20 h-20 rounded-3xl bg-pb-emerald text-white shadow-[0_5px_0_0_#0f5440] active:shadow-none'
          : 'w-10 h-10 rounded-full bg-white text-pb-emerald border-2 border-pb-line shadow-[0_2px_0_0_#e6dfd2] hover:border-pb-emerald/40 active:shadow-none',
        className,
      )}
    >
      <SpeakerIcon className={large ? (slow ? 'w-6 h-6' : 'w-9 h-9') : 'w-5 h-5'} />
      {slow && large && <span className="text-[11px] font-black leading-none mt-0.5">0.5×</span>}
    </button>
  )
}
