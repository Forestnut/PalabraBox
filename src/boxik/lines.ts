import type { StringKey } from '../course/strings'

export interface SpeechContext {
  /** Local hour, 0-23. */
  hour: number
  streak: number
  name: string | null
  account: boolean
}

export interface Line {
  key: StringKey
  vars?: Record<string, string | number>
}

/** What Boxik might say right now, depending on the time of day, the streak and whether there is a name. */
export function linePool(ctx: SpeechContext): Line[] {
  const pool: Line[] = [
    { key: 'boxikHello' },
    { key: 'boxikLineSmall' },
    { key: 'boxikLineCards' },
    { key: 'boxikLineJoke' },
  ]
  if (ctx.hour >= 5 && ctx.hour < 12) pool.push({ key: 'boxikLineMorning' })
  if (ctx.hour >= 18 || ctx.hour < 4) pool.push({ key: 'boxikLineEvening' })
  if (ctx.streak > 0) pool.push({ key: 'boxikStreak', vars: { n: ctx.streak } })
  if (ctx.name) pool.push({ key: 'profileHello', vars: { name: ctx.name } })
  if (ctx.account) pool.push({ key: 'boxikLineQuests' }, { key: 'boxikLineShop' })
  return pool
}

/** What Boxik says when poked. */
export const POKE_LINES: Line[] = [
  { key: 'boxikPoke1' },
  { key: 'boxikPoke2' },
  { key: 'boxikPoke3' },
]

/** A random entry that is not the one shown last (when there is a choice). */
export function pickLine(pool: readonly Line[], previous: Line | null, random: () => number): Line {
  const choices = pool.length > 1 && previous ? pool.filter((l) => l.key !== previous.key) : pool
  return choices[Math.floor(random() * choices.length)]
}
