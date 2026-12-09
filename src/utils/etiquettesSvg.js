/**
 * Dessin SVG des étiquettes code-barres (mêmes mesures que l'impression thermique :
 * points d'imprimante à 203 dpi, 8 points = 1 mm). Sert à l'aperçu à l'écran et
 * aux fichiers enregistrés (image PNG, PDF).
 *
 * `a` = réponse de GET /medicaments/:id/etiquettes/apercu
 */

export const HAUTEUR_ETIQUETTE = 192 // points ≈ 24 mm
const Y_CB = 54 // haut du code-barres (sous les 2 lignes du nom)
const POLICE = `font-family="Consolas, 'Courier New', monospace" font-size="21" text-anchor="middle" fill="#000"`

function xml(t) {
  return String(t ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Barres noires : chaque suite de « 1 » consécutifs devient un rectangle. */
function rectangles(a) {
  let res = ''
  let k = 0
  while (k < a.barres.length) {
    if (a.barres[k] === '1') {
      let fin = k
      while (a.barres[fin] === '1') fin++
      res += `<rect x="${a.debutCodeBarres + k * a.largeurModule}" y="${Y_CB}" width="${(fin - k) * a.largeurModule}" height="${a.hauteurCodeBarres}"/>`
      k = fin
    } else k++
  }
  return res
}

/** Contenu d'une étiquette (sans balise <svg>), origine en haut à gauche. */
function contenuEtiquette(a) {
  const m = a.largeurEtiquette / 2
  const nom = a.nomLignes
    .map((l, k) => `<text x="${m}" y="${20 + k * a.interligne}" ${POLICE} font-weight="700">${xml(l)}</text>`)
    .join('')
  const yCode = Y_CB + a.hauteurCodeBarres + 20
  const yPrix = Y_CB + a.hauteurCodeBarres + 70
  return (
    `<rect width="${a.largeurEtiquette}" height="${HAUTEUR_ETIQUETTE}" fill="#fff"/>` +
    nom +
    `<g fill="#000">${rectangles(a)}</g>` +
    `<text x="${m}" y="${yCode}" ${POLICE}>${xml(a.code)}</text>` +
    // Prix en double hauteur, comme sur l'imprimante
    `<text transform="translate(${m} ${yPrix}) scale(1 2)" ${POLICE} font-weight="700">${xml(a.prix)}</text>`
  )
}

/** Une étiquette seule (aperçu à l'écran). `pleine` = false → étiquette vide. */
export function svgEtiquette(a, pleine = true) {
  const corps = pleine
    ? contenuEtiquette(a)
    : `<rect width="${a.largeurEtiquette}" height="${HAUTEUR_ETIQUETTE}" fill="#fff"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a.largeurEtiquette} ${HAUTEUR_ETIQUETTE}" width="100%">${corps}</svg>`
}

/**
 * Une rangée de 2 étiquettes (72 mm × 24 mm). `deux` = false → seulement à gauche.
 * `reperes` : traits de coupe en pointillés (pour l'image ; pas pour un PDF à imprimer).
 */
export function svgRangee(a, deux = true, reperes = false) {
  const L = a.largeurEtiquette
  const H = HAUTEUR_ETIQUETTE
  let corps = `<rect width="${2 * L}" height="${H}" fill="#fff"/><g>${contenuEtiquette(a)}</g>`
  if (deux) corps += `<g transform="translate(${L} 0)">${contenuEtiquette(a)}</g>`
  if (reperes) {
    corps +=
      `<line x1="${L}" y1="0" x2="${L}" y2="${H}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="6 6"/>` +
      `<line x1="0" y1="${H - 1}" x2="${2 * L}" y2="${H - 1}" stroke="#94a3b8" stroke-width="2" stroke-dasharray="10 6"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${2 * L} ${H}" width="${2 * L}" height="${H}">${corps}</svg>`
}

/** Toutes les rangées les unes sous les autres (une seule image). */
export function svgRouleau(a, quantite, reperes = true) {
  const L2 = 2 * a.largeurEtiquette
  const H = HAUTEUR_ETIQUETTE
  const n = Math.ceil(quantite / 2)
  let corps = ''
  for (let r = 0; r < n; r++) {
    const deux = r * 2 + 1 < quantite
    const rangee = svgRangee(a, deux, reperes).replace('<svg ', `<svg x="0" y="${r * H}" `)
    corps += rangee
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L2} ${n * H}" width="${L2}" height="${n * H}">${corps}</svg>`
}

/** Télécharge un SVG converti en image PNG (`echelle` : 2 → 406 dpi, net à l'écran et à l'impression). */
export function telechargerPng(svg, nomFichier, echelle = 2) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width * echelle
      canvas.height = img.height * echelle
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingEnabled = false // barres nettes
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('Conversion en image impossible'))
        const lien = document.createElement('a')
        lien.href = URL.createObjectURL(blob)
        lien.download = nomFichier
        lien.click()
        setTimeout(() => URL.revokeObjectURL(lien.href), 1000)
        resolve()
      }, 'image/png')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Dessin des étiquettes impossible'))
    }
    img.src = url
  })
}

/**
 * Ouvre une page « une rangée = une page de 80 × 24 mm » et lance l'impression du
 * navigateur : choisir « Enregistrer au format PDF » (ou une imprimante Windows).
 */
export function ouvrirPdf(a, quantite, titre) {
  const n = Math.ceil(quantite / 2)
  let pages = ''
  for (let r = 0; r < n; r++) pages += `<div class="p">${svgRangee(a, r * 2 + 1 < quantite)}</div>`
  const fenetre = window.open('', '_blank')
  if (!fenetre) return false
  fenetre.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${xml(titre)}</title>
<style>
  @page { size: 80mm 24mm; margin: 0; }
  html, body { margin: 0; }
  .p { width: 80mm; height: 24mm; display: flex; align-items: center; justify-content: center;
       break-after: page; page-break-after: always; overflow: hidden; }
  .p:last-child { break-after: auto; page-break-after: auto; }
  .p svg { width: 72mm; height: 24mm; }
</style></head><body>${pages}
<script>window.onload = function () { setTimeout(function () { window.print() }, 200) }<\/script>
</body></html>`)
  fenetre.document.close()
  return true
}
