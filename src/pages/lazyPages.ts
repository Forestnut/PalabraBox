import { lazy } from 'react'

// Heavier screens are code-split so they are not needed for the first paint. Once the app is idle
// every chunk is fetched in the background (preloadPages), so tapping a tab never waits for a download.
const loaders = {
  GameScreen: () => import('./GameScreen'),
  CardsHub: () => import('./CardsHub'),
  CardsDeck: () => import('./CardsDeck'),
  ResultsScreen: () => import('./ResultsScreen'),
  SettingsScreen: () => import('./SettingsScreen'),
  CoursePath: () => import('./CoursePath'),
  LessonScreen: () => import('./LessonScreen'),
  PracticeScreen: () => import('./PracticeScreen'),
  LegalPage: () => import('./LegalPage'),
  ProfilePage: () => import('./ProfilePage'),
  AdminPanel: () => import('./AdminPanel'),
  ShopPage: () => import('./ShopPage'),
  FriendsPage: () => import('./FriendsPage'),
}

export const GameScreen = lazy(loaders.GameScreen)
export const CardsHub = lazy(loaders.CardsHub)
export const CardsDeck = lazy(loaders.CardsDeck)
export const ResultsScreen = lazy(loaders.ResultsScreen)
export const SettingsScreen = lazy(loaders.SettingsScreen)
export const CoursePath = lazy(loaders.CoursePath)
export const LessonScreen = lazy(loaders.LessonScreen)
export const PracticeScreen = lazy(loaders.PracticeScreen)
export const LegalPage = lazy(loaders.LegalPage)
export const ProfilePage = lazy(loaders.ProfilePage)
export const AdminPanel = lazy(loaders.AdminPanel)
export const ShopPage = lazy(loaders.ShopPage)
export const FriendsPage = lazy(loaders.FriendsPage)

/** The screens people reach from the menu and tab bar first, then the rest. Failures are ignored: the route will retry on demand. */
export function preloadPages(): void {
  const order = [
    loaders.CoursePath,
    loaders.CardsHub,
    loaders.ShopPage,
    loaders.ProfilePage,
    loaders.CardsDeck,
    loaders.LessonScreen,
    loaders.FriendsPage,
    loaders.SettingsScreen,
    loaders.GameScreen,
    loaders.ResultsScreen,
  ]
  let i = 0
  const next = () => {
    if (i >= order.length) return
    void order[i++]().catch(() => undefined)
    schedule(next)
  }
  next()
}

function schedule(fn: () => void) {
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void) => number })
    .requestIdleCallback
  if (ric) ric(fn)
  else window.setTimeout(fn, 200)
}
