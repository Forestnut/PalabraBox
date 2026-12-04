// What the profile header shows, derived from data the app already has.

import { stampFor, type Stamp } from '../course/progressSync'
import type { LessonProgress } from '../store/courseProgressStore'

export type StampCounts = Record<Stamp, number>

/** How many lessons hold each stamp, by best accuracy (same thresholds as the database). */
export function countStamps(lessons: Record<string, LessonProgress>): StampCounts {
  const counts: StampCounts = { bronze: 0, silver: 0, gold: 0 }
  for (const l of Object.values(lessons)) counts[stampFor(l.bestAccuracy)] += 1
  return counts
}

/** Name to greet someone with: their display name, else the part of their e-mail before the @. */
export function greetingName(displayName: string | null, email: string | null): string | null {
  const name = displayName?.trim()
  if (name) return name
  const local = email?.split('@')[0]?.trim()
  return local ? local : null
}
