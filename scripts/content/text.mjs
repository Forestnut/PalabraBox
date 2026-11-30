// Small, dependency-free text helpers shared by the content linter and SQL builder.

const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu

/** Word tokens of a sentence — punctuation is dropped (it is rendered separately in the UI). */
export function tokenize(text) {
  return text.match(WORD) ?? []
}

/** Comparison key: lowercase, no punctuation, single spaces. Accents are kept (está ≠ esta). */
export function normalizeText(text) {
  return tokenize(text).join(' ').toLowerCase()
}

// Characters that signal text written in the wrong language. Deliberately narrow: English accepts
// loanwords such as café/naïve, Polish uses ó, Spanish uses ó.
const FOREIGN = {
  en: /[¿¡ñąćęłńóśźżáíú]/u,
  es: /[ąćęłńśźż]/u,
  pl: /[¿¡ñáéíúü]/u,
}

/** @returns {string|null} a description of the first offending character, or null when clean */
export function foreignScriptIssue(text, lang) {
  const pattern = FOREIGN[lang]
  if (!pattern) return null
  const match = text.match(pattern)
  return match ? `contains "${match[0]}", which does not belong to "${lang}"` : null
}
