// Deterministic identifiers for content rows.
//
// Every content entity gets a UUIDv5 derived from "<kind>:<natural key>" so that rebuilding the
// database from the repository always yields the same ids (unlike gen_random_uuid()).

import crypto from 'node:crypto'

/** Fixed namespace for PalabraBox content. Never change it: that would re-id every row. */
export const CONTENT_NAMESPACE = 'b0a7c5c2-5a54-4d1e-9a52-0b0c5f6f1e11'

export function uuidV5(name, namespace) {
  const ns = Buffer.from(namespace.replace(/-/g, ''), 'hex')
  const hash = crypto.createHash('sha1').update(ns).update(name, 'utf8').digest()
  hash[6] = (hash[6] & 0x0f) | 0x50 // version 5
  hash[8] = (hash[8] & 0x3f) | 0x80 // RFC 4122 variant
  const hex = hash.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** @param {string} kind e.g. 'lexeme' | 'sentence' | 'unit'   @param {string} key natural key */
export function contentId(kind, key) {
  return uuidV5(`${kind}:${key}`, CONTENT_NAMESPACE)
}
