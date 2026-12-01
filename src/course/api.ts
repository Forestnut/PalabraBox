// Schema v2 reads. The legacy generated types (src/types/db.ts) do not know these tables/RPCs yet,
// so the client is used untyped here and every response is validated with zod instead.

import type { SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase, SUPABASE_CONFIG_ERROR } from '../lib/supabase'
import { courseTreeSchema, lessonSchema, type CourseTree, type Lesson } from './types'

/** The course the app opens. Course choice arrives with profiles/enrollments (stage 2). */
export const DEFAULT_COURSE_SLUG = 'es-en'
/** UI language until profiles store one (stage 2): the source language of the default course. */
export const DEFAULT_UI_LANG = 'es'

const db = supabase as unknown as SupabaseClient

const treeCache = new Map<string, Promise<CourseTree>>()
const lessonCache = new Map<string, Promise<Lesson>>()

function ensureConfigured() {
  if (!isSupabaseConfigured) throw new Error(SUPABASE_CONFIG_ERROR)
}

function remember<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>) {
  const hit = cache.get(key)
  if (hit) return hit
  const promise = load()
  cache.set(key, promise)
  promise.catch(() => cache.delete(key)) // let a retry fetch again
  return promise
}

async function loadCourseTree(slug: string, uiLang: string): Promise<CourseTree> {
  ensureConfigured()
  const { data: course, error } = await db
    .from('courses')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  if (!course) throw new Error(`Course "${slug}" is not published.`)
  const { data, error: rpcError } = await db.rpc('get_course_tree', {
    p_course_id: (course as { id: string }).id,
    p_ui_lang: uiLang,
  })
  if (rpcError) throw rpcError
  return courseTreeSchema.parse(data)
}

async function loadLesson(lessonId: string, uiLang: string): Promise<Lesson> {
  ensureConfigured()
  const { data, error } = await db.rpc('get_lesson', { p_lesson_id: lessonId, p_ui_lang: uiLang })
  if (error) throw error
  if (!data) throw new Error('Lesson not found.')
  return lessonSchema.parse(data)
}

export function fetchCourseTree(slug: string, uiLang: string): Promise<CourseTree> {
  return remember(treeCache, `${slug}:${uiLang}`, () => loadCourseTree(slug, uiLang))
}

export function fetchLesson(lessonId: string, uiLang: string): Promise<Lesson> {
  return remember(lessonCache, `${lessonId}:${uiLang}`, () => loadLesson(lessonId, uiLang))
}

/** Warm the cache for the lesson the learner will most likely open next. */
export function prefetchLesson(lessonId: string, uiLang: string): void {
  fetchLesson(lessonId, uiLang).catch(() => undefined)
}
