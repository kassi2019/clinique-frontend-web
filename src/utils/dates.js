/** Date au format AAAA-MM-JJ, à l'heure locale du poste (toISOString donnerait l'heure UTC). */
export function jourLocal(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Premier jour du mois en cours, AAAA-MM-JJ. */
export function premierDuMois() {
  return `${jourLocal().slice(0, 8)}01`
}
