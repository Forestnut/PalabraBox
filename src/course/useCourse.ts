import { courseFor, type CourseInfo } from './courses'
import { useSettingsStore } from '../store/settingsStore'

/** The course the learner is playing (always a playable one). */
export function useCourse(): CourseInfo {
  return courseFor(useSettingsStore((s) => s.courseSlug))
}
