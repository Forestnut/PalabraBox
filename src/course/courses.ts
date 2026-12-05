// The 3x3 language matrix: which courses exist and which can already be played. A course is announced
// here before it is playable; flip `available` once its content is synced and reviewed.

export type CourseLang = 'es' | 'en' | 'pl'

export interface CourseInfo {
  slug: string
  /** The language the learner speaks (also the interface language of the course). */
  source: CourseLang
  /** The language being learned. */
  target: CourseLang
  available: boolean
}

export const COURSES: readonly CourseInfo[] = [
  { slug: 'es-en', source: 'es', target: 'en', available: true },
  { slug: 'pl-en', source: 'pl', target: 'en', available: false },
  { slug: 'en-es', source: 'en', target: 'es', available: false },
  { slug: 'pl-es', source: 'pl', target: 'es', available: false },
  { slug: 'en-pl', source: 'en', target: 'pl', available: false },
  { slug: 'es-pl', source: 'es', target: 'pl', available: false },
]

export const DEFAULT_COURSE_SLUG = 'es-en'

/** The course for a slug; an unknown or no-longer-playable slug falls back to the default course. */
export function courseFor(slug: string | null | undefined): CourseInfo {
  const found = COURSES.find((c) => c.slug === slug && c.available)
  return found ?? COURSES.find((c) => c.slug === DEFAULT_COURSE_SLUG)!
}
