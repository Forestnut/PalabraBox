// Outfits drawn in the mascot's own SVG space (front face x 20..100, y 60..130; eyes at y 95).

const LINE = '#4A1E00'
const common = {
  stroke: LINE,
  strokeWidth: 4,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

function PartyHat() {
  return (
    <g>
      <path d="M 52 48 L 66 8 L 80 48 Z" fill="#EC4899" {...common} />
      <path d="M 58 32 L 74 32" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
      <path d="M 55 42 L 77 42" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
      <circle cx="66" cy="8" r="5" fill="#FDE047" {...common} strokeWidth={3} />
    </g>
  )
}

function Cap() {
  return (
    <g>
      <path d="M 46 48 Q 48 22 68 22 Q 86 22 88 48 Z" fill="#3B82F6" {...common} />
      <path d="M 84 44 L 108 50 Q 104 56 84 52 Z" fill="#2563EB" {...common} />
      <circle cx="67" cy="22" r="3" fill="#2563EB" stroke={LINE} strokeWidth="2.5" />
    </g>
  )
}

function Crown() {
  return (
    <g>
      <path
        d="M 46 48 L 46 22 L 58 34 L 67 14 L 76 34 L 88 22 L 88 48 Z"
        fill="#FBBF24"
        {...common}
      />
      <circle cx="67" cy="40" r="3.5" fill="#EF4444" stroke={LINE} strokeWidth="2" />
      <circle cx="54" cy="42" r="2.5" fill="#3B82F6" stroke={LINE} strokeWidth="1.5" />
      <circle cx="80" cy="42" r="2.5" fill="#10B981" stroke={LINE} strokeWidth="1.5" />
    </g>
  )
}

function Glasses() {
  return (
    <g fill="white" fillOpacity="0.35" stroke={LINE} strokeWidth="3.5">
      <circle cx="45" cy="95" r="12" />
      <circle cx="75" cy="95" r="12" />
      <path d="M 57 94 L 63 94" fill="none" strokeLinecap="round" />
    </g>
  )
}

function Sunglasses() {
  return (
    <g fill="#1F2937" stroke={LINE} strokeWidth="3" strokeLinejoin="round">
      <rect x="31" y="85" width="26" height="17" rx="6" />
      <rect x="63" y="85" width="26" height="17" rx="6" />
      <path d="M 57 91 L 63 91" fill="none" strokeLinecap="round" strokeWidth="4" />
      <path
        d="M 37 89 L 43 89"
        stroke="white"
        strokeOpacity="0.5"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 69 89 L 75 89"
        stroke="white"
        strokeOpacity="0.5"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  )
}

function Bowtie() {
  return (
    <g fill="#EF4444" stroke={LINE} strokeWidth="3.5" strokeLinejoin="round">
      <path d="M 60 120 L 42 111 L 42 129 Z" />
      <path d="M 60 120 L 78 111 L 78 129 Z" />
      <circle cx="60" cy="120" r="5" fill="#DC2626" />
    </g>
  )
}

const PARTS: Record<string, () => React.JSX.Element> = {
  party_hat: PartyHat,
  cap: Cap,
  crown: Crown,
  glasses: Glasses,
  sunglasses: Sunglasses,
  bowtie: Bowtie,
}

/** Draws the given outfit ids; ids this version does not know are skipped. */
export function OutfitLayer({ ids }: { ids: readonly string[] }) {
  return (
    <g data-testid="outfits">
      {ids.map((id) => {
        const Part = PARTS[id]
        return Part ? <Part key={id} /> : null
      })}
    </g>
  )
}
