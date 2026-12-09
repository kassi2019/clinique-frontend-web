/**
 * Lecture des codes-barres scannés à la douchette (étiquettes médicaments).
 *
 * Une douchette USB « tape » le code comme un clavier. Réglée en clavier
 * américain (QWERTY, réglage d'usine) sur un PC en AZERTY, elle produit
 * « ?EDààà&é" » au lieu de « MED000123 ». On essaie donc le code tel quel,
 * puis sa traduction AZERTY → QWERTY.
 */

// Caractère obtenu en AZERTY → caractère que la douchette voulait taper
const AZERTY_VERS_QWERTY = {
  '&': '1', 'é': '2', '"': '3', "'": '4', '(': '5',
  '-': '6', 'è': '7', '_': '8', 'ç': '9', 'à': '0',
  '?': 'M', ',': 'M',
  A: 'Q', Q: 'A', Z: 'W', W: 'Z',
}

/** Codes possibles pour une saisie de douchette (du plus probable au moins probable). */
export function codesCandidats(brut) {
  const direct = String(brut ?? '').trim().toUpperCase()
  if (!direct) return []
  const traduit = [...String(brut).trim()]
    .map((c) => AZERTY_VERS_QWERTY[c] ?? AZERTY_VERS_QWERTY[c.toUpperCase()] ?? c.toUpperCase())
    .join('')
  return traduit !== direct ? [direct, traduit] : [direct]
}

/** Médicament du catalogue correspondant au code scanné, ou null. */
export function trouverParCode(catalogue, brut) {
  for (const code of codesCandidats(brut)) {
    const m = catalogue.find((x) => (x.code || '').toUpperCase() === code)
    if (m) return m
  }
  return null
}
