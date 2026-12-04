import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  enqueueReport,
  flushQueue,
  loadQueue,
  pendingCount,
  reportLessonQueued,
} from './reportQueue'

const verdict = {
  stamp: 'gold',
  accuracy: 1,
  correct: 1,
  total: 1,
  coins_awarded: 10,
  first_completion: true,
}
const db = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient
const ok = { data: verdict, error: null, status: 200 }
const answers = [{ exercise_id: 'e1', answer: 'hello' }]

beforeEach(() => localStorage.clear())

describe('reportLessonQueued', () => {
  it('does not queue a delivered report', async () => {
    expect(
      await reportLessonQueued(db(vi.fn().mockResolvedValue(ok)), 'u1', 'l1', answers),
    ).toEqual(verdict)
    expect(loadQueue()).toEqual([])
  })

  it('queues a report when the network call throws', async () => {
    await reportLessonQueued(
      db(vi.fn().mockRejectedValue(new Error('offline'))),
      'u1',
      'l1',
      answers,
    )
    expect(loadQueue()).toMatchObject([{ userId: 'u1', lessonId: 'l1', answers }])
  })

  it('queues on a server error but not on a refusal', async () => {
    const e500 = { data: null, error: { message: 'boom' }, status: 503 }
    await reportLessonQueued(db(vi.fn().mockResolvedValue(e500)), 'u1', 'l1', answers)
    expect(pendingCount('u1')).toBe(1)
    const e400 = { data: null, error: { message: 'bad answers' }, status: 400 }
    await reportLessonQueued(db(vi.fn().mockResolvedValue(e400)), 'u1', 'l2', answers)
    expect(pendingCount('u1')).toBe(1)
  })

  it('keeps only the newest run of the same lesson', () => {
    enqueueReport({ userId: 'u1', lessonId: 'l1', answers, queuedAt: 1 })
    enqueueReport({ userId: 'u1', lessonId: 'l1', answers: [], queuedAt: Date.now() })
    expect(loadQueue()).toHaveLength(1)
    expect(loadQueue()[0].answers).toEqual([])
  })
})

describe('flushQueue', () => {
  const entry = (userId: string, lessonId: string) =>
    enqueueReport({ userId, lessonId, answers, queuedAt: Date.now() })

  it('delivers this user’s reports and leaves other users’ alone', async () => {
    entry('u1', 'l1')
    entry('u1', 'l2')
    entry('u2', 'l3')
    const rpc = vi.fn().mockResolvedValue(ok)
    expect(await flushQueue(db(rpc), 'u1')).toBe(2)
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(loadQueue().map((e) => e.lessonId)).toEqual(['l3'])
  })

  it('stops at the first report that still cannot be sent and keeps the rest', async () => {
    entry('u1', 'l1')
    entry('u1', 'l2')
    const rpc = vi.fn().mockRejectedValue(new Error('offline'))
    expect(await flushQueue(db(rpc), 'u1')).toBe(0)
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(pendingCount('u1')).toBe(2)
  })

  it('drops a report the server refuses for good', async () => {
    entry('u1', 'l1')
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'no' }, status: 400 })
    expect(await flushQueue(db(rpc), 'u1')).toBe(0)
    expect(pendingCount('u1')).toBe(0)
  })

  it('ignores corrupt or expired storage', () => {
    localStorage.setItem('palabrabox-report-queue', '{nope')
    expect(loadQueue()).toEqual([])
    enqueueReport({ userId: 'u1', lessonId: 'old', answers, queuedAt: Date.now() - 31 * 864e5 })
    expect(loadQueue()).toEqual([])
  })
})
