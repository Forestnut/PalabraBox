import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faBookOpen,
  faHouse,
  faLayerGroup,
  faShirt,
  faUser,
} from '@fortawesome/free-solid-svg-icons'
import { useUiLang } from '../../course/useUiLang'
import type { StringKey } from '../../course/strings'
import { cn } from '../../utils/cn'

const TABS: { to: string; label: StringKey; icon: IconDefinition; match: string[] }[] = [
  { to: '/menu', label: 'tabHome', icon: faHouse, match: ['/menu'] },
  { to: '/learn', label: 'tabLearn', icon: faBookOpen, match: ['/learn'] },
  { to: '/cards', label: 'tabCards', icon: faLayerGroup, match: ['/cards'] },
  { to: '/shop', label: 'tabShop', icon: faShirt, match: ['/shop'] },
  { to: '/profile', label: 'tabProfile', icon: faUser, match: ['/profile', '/settings'] },
]

/**
 * Bottom navigation for phones and tablets: the five places people actually go. Hidden from `lg` up,
 * where the main menu and the page headers are enough. The page height already leaves room for it
 * (see `--pb-tabbar` in index.css), so it never covers content.
 */
export function TabBar({ pathname }: { pathname: string }) {
  const { t } = useUiLang()
  return (
    <nav
      aria-label={t('tabsNav')}
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t-2 border-pb-line pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto max-w-xl h-17 grid grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.match.includes(pathname)
          return (
            <li key={tab.to} className="min-w-0">
              <NavLink
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className="relative h-full flex flex-col items-center justify-center gap-1 px-1"
              >
                {active && (
                  <motion.span
                    layoutId="tab-active"
                    className="absolute inset-x-3 top-1.5 bottom-1.5 rounded-2xl bg-pb-amber/12"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <motion.span
                  className="relative"
                  animate={{ y: active ? -1 : 0, scale: active ? 1.12 : 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                >
                  <FontAwesomeIcon
                    icon={tab.icon}
                    className={cn('text-xl', active ? 'text-pb-amber-ink' : 'text-pb-text-light')}
                  />
                </motion.span>
                <span
                  className={cn(
                    'relative text-[11px] font-extrabold leading-none truncate max-w-full',
                    active ? 'text-pb-dark' : 'text-pb-text-light',
                  )}
                >
                  {t(tab.label)}
                </span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
