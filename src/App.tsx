import { AnimatePresence } from 'motion/react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Suspense, useEffect, useState } from 'react'
import { sfxService } from './services/sfxService'
import { runMigrations } from './services/migrationService'
import { useCardsSync } from './auth/useCardsSync'
import { useMistakesSync } from './auth/useMistakesSync'
import { useProgressSync } from './auth/useProgressSync'
import { useWardrobeSync } from './auth/useWardrobeSync'

import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { TabBar } from './components/layout/TabBar'
import { TAB_PATHS } from './components/layout/tabPaths'
import { LoaderOverlay } from './components/ui/LoaderOverlay'
import { Mascot } from './components/ui/Mascot'
import MainMenu from './pages/MainMenu'
import LanguageSelect from './pages/LanguageSelect'
import LevelSelect from './pages/LevelSelect'
import ScenarioSelect from './pages/ScenarioSelect'
import {
  AdminPanel,
  CardsDeck,
  CardsHub,
  CoursePath,
  FriendsPage,
  GameScreen,
  LegalPage,
  LessonScreen,
  PracticeScreen,
  ProfilePage,
  ResultsScreen,
  SettingsScreen,
  ShopPage,
  preloadPages,
} from './pages/lazyPages'
import { warmDeck } from './cards/useDeck'
import { useUiLang } from './course/useUiLang'

function RouteLoader() {
  const { t } = useUiLang()
  return (
    <div className="h-dvh w-full flex flex-col items-center justify-center gap-4">
      <Mascot mood="idle" size="lg" />
      <p className="text-sm font-bold text-pb-text-light animate-pulse">{t('loading')}</p>
    </div>
  )
}

function AppRoutes() {
  const location = useLocation()
  const showTabs = TAB_PATHS.includes(location.pathname)
  // Pages read --pb-tabbar (index.css) to leave room for the bar.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-tabs', showTabs)
    return () => document.documentElement.removeAttribute('data-tabs')
  }, [showTabs])

  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteLoader />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<Navigate to="/menu" replace />} />
            <Route path="/menu" element={<MainMenu />} />
            <Route path="/learn" element={<CoursePath />} />
            <Route path="/lesson/:lessonId" element={<LessonScreen />} />
            <Route path="/practice" element={<PracticeScreen />} />
            <Route path="/scenarios" element={<ScenarioSelect />} />
            <Route path="/game/:scenarioId" element={<GameScreen />} />
            <Route path="/cards" element={<CardsHub />} />
            <Route path="/cards/review" element={<CardsDeck />} />
            <Route path="/cards/set/:unitId" element={<CardsDeck />} />
            <Route path="/results" element={<ResultsScreen />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/friends" element={<FriendsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/privacy" element={<LegalPage kind="privacy" />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />
            <Route path="/settings" element={<SettingsScreen />} />
            <Route path="/language" element={<LanguageSelect />} />
            <Route path="/level" element={<LevelSelect />} />
            <Route path="*" element={<Navigate to="/menu" replace />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
      {showTabs && <TabBar pathname={location.pathname} />}
    </ErrorBoundary>
  )
}

export default function App() {
  useProgressSync()
  useCardsSync()
  useMistakesSync()
  useWardrobeSync()
  const [isInitializing, setIsInitializing] = useState(true)

  useEffect(() => {
    // Versioned, non-destructive local state migrations (never wipes progress)
    runMigrations()
    sfxService.preload()

    // Brief splash so the LoaderOverlay can act as the loading screen
    const timeout = window.setTimeout(() => setIsInitializing(false), 1600)
    // While the splash plays, start fetching the other screens and the flashcard deck.
    const warm = window.setTimeout(() => {
      preloadPages()
      warmDeck()
    }, 300)
    return () => {
      window.clearTimeout(timeout)
      window.clearTimeout(warm)
    }
  }, [])

  return (
    <>
      <LoaderOverlay isLoading={isInitializing} />
      {!isInitializing && <AppRoutes />}
    </>
  )
}
