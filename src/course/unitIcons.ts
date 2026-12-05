import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faBagShopping,
  faBox,
  faCalendarDays,
  faClock,
  faClockRotateLeft,
  faCloudSun,
  faDumbbell,
  faHand,
  faHeartPulse,
  faLightbulb,
  faMap,
  faPlane,
  faScaleBalanced,
  faStar,
  faSuitcaseRolling,
  faUser,
  faUsers,
  faUtensils,
} from '@fortawesome/free-solid-svg-icons'

/** Unit `icon_key` (content) -> icon. Moves to lucide/custom SVGs with the stage 4 icon refresh. */
const icons: Record<string, IconDefinition> = {
  wave: faHand,
  user: faUser,
  box: faBox,
  users: faUsers,
  clock: faClock,
  utensils: faUtensils,
  map: faMap,
  'shopping-bag': faBagShopping,
  dumbbell: faDumbbell,
  'cloud-sun': faCloudSun,
  'clock-rotate-left': faClockRotateLeft,
  'calendar-days': faCalendarDays,
  plane: faPlane,
  'scale-balanced': faScaleBalanced,
  'suitcase-rolling': faSuitcaseRolling,
  lightbulb: faLightbulb,
  'heart-pulse': faHeartPulse,
}

export function unitIcon(key: string | null | undefined): IconDefinition {
  return (key && icons[key]) || faStar
}
