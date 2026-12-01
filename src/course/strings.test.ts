import { describe, expect, it } from 'vitest'
import { languageName, translate } from './strings'

describe('course UI strings', () => {
  it('fills placeholders in the requested UI language', () => {
    expect(translate('es', 'typeIn', { lang: languageName('es', 'en') })).toBe('Escribe en inglés')
    expect(translate('pl', 'unit', { n: 3 })).toBe('Rozdział 3')
  })

  it('falls back to English for an unknown UI language', () => {
    expect(translate('de', 'check')).toBe('Check')
    expect(languageName('de', 'es')).toBe('Spanish')
  })
})
