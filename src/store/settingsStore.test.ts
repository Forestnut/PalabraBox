import { describe, expect, it } from 'vitest'
import { detectUiLang } from './settingsStore'

describe('detectUiLang', () => {
  it('uses Polish and Spanish (any region) when the browser asks for them', () => {
    expect(detectUiLang(['pl-PL', 'en'])).toBe('pl')
    expect(detectUiLang(['es-MX'])).toBe('es')
    expect(detectUiLang(['es-ES', 'en'])).toBe('es')
  })
  it('falls back to English for everything else', () => {
    expect(detectUiLang(['de-DE', 'fr'], 'Europe/Berlin')).toBe('en')
    expect(detectUiLang([], 'UTC')).toBe('en')
  })
  it('finds Polish or Spanish anywhere in the list, not only first', () => {
    expect(detectUiLang(['en-US', 'pl'])).toBe('pl')
    expect(detectUiLang(['en-GB', 'es-ES'])).toBe('es')
  })
  it('falls back to the time zone', () => {
    expect(detectUiLang(['en-US'], 'Europe/Warsaw')).toBe('pl')
    expect(detectUiLang(['en-US'], 'Europe/Madrid')).toBe('es')
    expect(detectUiLang(['en-US'], 'America/Mexico_City')).toBe('es')
    expect(detectUiLang(['en-US'], 'America/Chihuahua')).toBe('es')
    expect(detectUiLang(['en-US'], 'America/Mazatlan')).toBe('es')
    expect(detectUiLang(['en-US'], 'America/New_York')).toBe('en')
  })
  it('respects the browser order', () => {
    expect(detectUiLang(['de', 'pl', 'es'])).toBe('pl')
  })
})
