import { useEffect } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { fetchMyOutfits } from '../economy/outfitApi'
import { useWardrobeStore } from '../economy/wardrobeStore'
import { useAuth } from './AuthProvider'

/** Loads what Boxik wears for a signed-in account; guests (and signing out) leave Boxik plain. */
export function useWardrobeSync() {
  const { status, userId } = useAuth()
  useEffect(() => {
    if (status !== 'account' || !userId) {
      useWardrobeStore.getState().clear()
      return
    }
    let alive = true
    void fetchMyOutfits(supabase as unknown as SupabaseClient).then((all) => {
      if (alive && all) useWardrobeStore.getState().setOutfits(all)
    })
    return () => {
      alive = false
    }
  }, [status, userId])
}
