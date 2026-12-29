/**
 * Règle commune des états PDF et Excel :
 *  - montants : à droite, sans devise ; la devise est dans le titre de la colonne ;
 *  - nombres  : centrés.
 * Dans les PDF, l'alignement vient des classes « etat-montant » et « etat-nombre » (main.css),
 * à mettre sur l'en-tête, les cellules et le total de la colonne.
 */
export const DEVISE = 'FCFA'

/** « Montant » ou « Montant (F) » → « Montant (FCFA) ». */
export const titreMontant = (titre) =>
  `${String(titre).replace(/\s*\((F|FCFA|F CFA)\)\s*$/i, '')} (${DEVISE})`

/** Montant d'une cellule de tableau : sans devise, « — » si absent. */
export const montantEtat = (v) => (v == null ? '—' : (Number(v) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 }))

/** Montant hors tableau (résumé, phrase) : avec la devise. */
export const montantDevise = (v) => `${montantEtat(v ?? 0)} ${DEVISE}`
