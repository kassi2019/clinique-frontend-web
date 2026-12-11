/**
 * Lecture des codes-barres scannés à la douchette (étiquettes médicaments).
 *
 * Une douchette USB « tape » le code comme un clavier. Réglée en clavier
 * américain (QWERTY, réglage d'usine) sur un PC en AZERTY, elle produit
 * « éàààààé&é" » au lieu de « 200000123 ». On essaie donc le code tel quel,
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

const CHIFFRES_AZERTY = /[&é"'(\-è_çà]/
const CHIFFRES_AZERTY_TOUS = /[&é"'(\-è_çà]/g

/** Traduction AZERTY → QWERTY de toute la saisie (lettres A/Q et Z/W comprises). */
function traduire(brut) {
  return [...String(brut ?? '').trim()]
    .map((c) => AZERTY_VERS_QWERTY[c] ?? AZERTY_VERS_QWERTY[c.toUpperCase()] ?? c.toUpperCase())
    .join('')
}

/**
 * Champ « code-barres » (chiffres uniquement), appelé à chaque frappe :
 * remplace les « chiffres AZERTY » (& é " ' ( - è _ ç à) par les vrais chiffres
 * et retire tout le reste. La correction reste juste même appliquée plusieurs fois.
 */
export function corrigerCodeScanne(brut) {
  return [...String(brut ?? '')]
    .map((c) => (CHIFFRES_AZERTY.test(c) ? AZERTY_VERS_QWERTY[c] : c))
    .join('')
    .replace(/\D/g, '')
}

/**
 * Champ de recherche libre : ne corrige que si la saisie ressemble clairement à
 * un scan mal traduit (aucun espace, aucun vrai chiffre, au moins 4 « chiffres
 * AZERTY »). « Paracétamol » ou « sirop 125 » restent intacts.
 */
export function corrigerRechercheScannee(brut) {
  const texte = String(brut ?? '')
  const t = texte.trim()
  if (!t || /\s|\d/.test(t)) return texte
  if ((t.match(CHIFFRES_AZERTY_TOUS) || []).length < 4) return texte
  return traduire(t)
}
