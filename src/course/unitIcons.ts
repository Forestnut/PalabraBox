import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faBagShopping,
  faBox,
  faClock,
  faHand,
  faMap,
  faStar,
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
}

export function unitIcon(key: string | null | undefined): IconDefinition {
  return (key && icons[key]) || faStar
}
