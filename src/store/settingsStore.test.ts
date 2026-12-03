import { describe, expect, it } from 'vitest'
import { detectUiLang } from './settingsStore'

describe('detectUiLang', () => {
  it('uses Polish and Spanish (any region) when the browser asks for them', () => {
    expect(detectUiLang(['pl-PL', 'en'])).toBe('pl')
    expect(detectUiLang(['es-MX'])).toBe('es')
    expect(detectUiLang(['es-ES', 'en'])).toBe('es')
  })
  it('falls back to English for everything else', () => {
    expect(detectUiLang(['de-DE', 'fr'])).toBe('en')
    expect(detectUiLang([])).toBe('en')
  })
  it('respects the browser order', () => {
    expect(detectUiLang(['de', 'pl', 'es'])).toBe('pl')
  })
})
