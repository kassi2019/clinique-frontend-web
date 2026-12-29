/**
 * Export Excel mis en forme (couleurs, bordures, largeurs, filtres, impression A4).
 * ExcelJS est chargé à la demande : la bibliothèque « xlsx » (gratuite) n'écrit pas les styles.
 * Tous les exports Excel de l'application passent par ici pour garder le même design.
 */
import { useAuthStore } from '../stores/auth'
import { titreMontant } from './etats'

const POLICE = 'Calibri'
const COULEURS = {
  primaire: 'FF0E7490',
  texte: 'FF1E293B',
  discret: 'FF64748B',
  bordure: 'FFE2E8F0',
  ligneAlternee: 'FFF8FAFC',
  total: 'FFECFEFF',
  blanc: 'FFFFFFFF',
}

// Format et alignement des cellules selon le type de colonne : nombres centrés, montants à
// droite sans devise (elle est ajoutée au titre de la colonne, voir ajouterFeuille)
const TYPES = {
  texte: { align: 'left' },
  centre: { align: 'center' },
  nombre: { align: 'center', format: '#,##0' },
  signe: { align: 'center', format: '+#,##0;[Red]-#,##0;0' },
  montant: { align: 'right', format: '#,##0;[Red]-#,##0' },
  date: { align: 'center', format: 'dd/mm/yyyy hh:mm' },
}

const fond = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })

/** ExcelJS écrit les dates en UTC : on décale pour afficher l'heure locale. */
function dateLocale(valeur) {
  const d = new Date(valeur)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
}

/** Largeur adaptée au contenu (bornée, le texte trop long passe à la ligne). */
function largeurColonne(colonne, index, lignes, total) {
  if (colonne.type === 'date') return 18
  const marge = colonne.type === 'montant' ? 8 : 5
  const longueur = (v) =>
    v == null ? 0 : (typeof v === 'number' ? v.toLocaleString('fr-FR') : String(v)).length
  const contenu = [...lignes, total ?? []].reduce((max, l) => Math.max(max, longueur(l[index])), 0) + marge
  // + 5 : place du bouton de filtre dans l'en-tête
  return Math.min(45, Math.max(11, contenu, colonne.titre.length + 5))
}

/**
 * Construit le classeur.
 *  - colonnes : [{ titre, type, cle, formule }] — type : clé de TYPES (texte par défaut) ;
 *    formule (facultatif) : « {cle1}+{cle2} », chaque {cle} devient la cellule de cette
 *    colonne sur la même ligne ; la valeur fournie sert de résultat affiché à l'ouverture
 *  - lignes   : tableau de lignes, chaque ligne étant un tableau de valeurs
 *  - total    : valeurs de la ligne de total (facultatif) ; les nombres deviennent des SOMME()
 *  - note     : explication affichée sous la période (facultatif)
 *  - periode  : facultatif ; clinique : par défaut celle de l'utilisateur connecté
 *  - feuilles : [{ feuille, titre, colonnes, lignes, total, note }] pour un classeur à
 *    plusieurs onglets (sinon une seule feuille décrite par les options ci-dessus)
 */
export async function construireClasseur({ feuilles, ...options }) {
  const module = await import('exceljs')
  const ExcelJS = module.default ?? module
  const clinique = options.clinique || nomCliniqueConnectee()
  const classeur = new ExcelJS.Workbook()
  classeur.creator = clinique
  classeur.created = new Date()
  // Plusieurs feuilles : chacune hérite des options communes (clinique, période…)
  for (const f of feuilles ?? [options]) ajouterFeuille(classeur, { ...options, ...f, clinique })
  return classeur
}

// Une apostrophe droite dans le nom rend le fichier illisible (ExcelJS ne l'échappe pas) : remplacée par ’
/** Nom Excel valide (31 caractères, sans : \ / ? * [ ]). */
const nomFeuille = (nom) => String(nom || 'Feuille').replace(/[:\\/?*[\]]/g, '-').replace(/'/g, '’').slice(0, 31)

/** Ajoute une feuille mise en forme au classeur (voir construireClasseur). */
function ajouterFeuille(classeur, { clinique, titre, periode, feuille, colonnes: colonnesBrutes, lignes, total, note }) {
  const colonnes = colonnesBrutes.map((c) => (c.type === 'montant' ? { ...c, titre: titreMontant(c.titre) } : c))
  const LIGNE_ENTETE = 5
  const ws = classeur.addWorksheet(nomFeuille(feuille ?? titre), {
    views: [{ state: 'frozen', ySplit: LIGNE_ENTETE, showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: `${LIGNE_ENTETE}:${LIGNE_ENTETE}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: '&RPage &P / &N' },
  })
  const nb = colonnes.length
  colonnes.forEach((c, i) => {
    ws.getColumn(i + 1).width = largeurColonne(c, i, lignes, total)
  })

  // Bandeau : clinique, titre, période (la ligne 4 porte la note, sinon sert d'espacement)
  const bandeau = [
    {
      texte: clinique,
      hauteur: 26,
      font: { size: 15, bold: true, color: { argb: COULEURS.blanc } },
      fill: fond(COULEURS.primaire),
    },
    { texte: titre, hauteur: 24, font: { size: 13, bold: true, color: { argb: COULEURS.primaire } } },
    {
      texte: [periode && (/^(période|situation|stock)/i.test(periode) ? periode : `Période : ${periode}`), `Exporté le ${new Date().toLocaleString('fr-FR')}`]
        .filter(Boolean)
        .join('   •   '),
      hauteur: 18,
      font: { size: 10, italic: true, color: { argb: COULEURS.discret } },
    },
    ...(note ? [{ texte: note, hauteur: 48, font: { size: 10, color: { argb: COULEURS.texte } }, fill: fond(COULEURS.total) }] : []),
  ]
  bandeau.forEach((b, i) => {
    ws.mergeCells(i + 1, 1, i + 1, nb)
    const cellule = ws.getCell(i + 1, 1)
    cellule.value = b.texte
    cellule.font = { name: POLICE, ...b.font }
    cellule.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    if (b.fill) cellule.fill = b.fill
    ws.getRow(i + 1).height = b.hauteur
  })
  if (!note) ws.getRow(4).height = 8

  const trait = { style: 'thin', color: { argb: COULEURS.bordure } }
  const bordure = { top: trait, left: trait, bottom: trait, right: trait }
  const bordureTotal = { ...bordure, top: { style: 'medium', color: { argb: COULEURS.primaire } } }

  // En-tête du tableau
  const entete = ws.getRow(LIGNE_ENTETE)
  entete.height = 30
  colonnes.forEach((c, i) => {
    const cellule = entete.getCell(i + 1)
    cellule.value = c.titre
    cellule.font = { name: POLICE, size: 11, bold: true, color: { argb: COULEURS.blanc } }
    cellule.fill = fond(COULEURS.primaire)
    cellule.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    cellule.border = bordure
  })

  const lettre = (index) => ws.getColumn(index + 1).letter
  const derniere = LIGNE_ENTETE + lignes.length

  /** Formule de la cellule, ou null si la valeur est écrite telle quelle. */
  const formuleCellule = (colonne, index, numero, valeur, estTotal) => {
    if (typeof valeur !== 'number') return null
    if (estTotal) {
      return lignes.length ? `SUM(${lettre(index)}${LIGNE_ENTETE + 1}:${lettre(index)}${derniere})` : null
    }
    return (
      colonne.formule?.replace(/\{(\w+)\}/g, (_, cle) => {
        const source = colonnes.findIndex((c) => c.cle === cle)
        if (source < 0) throw new Error(`Colonne « ${cle} » absente de l'export`)
        return `${lettre(source)}${numero}`
      }) ?? null
    )
  }

  const ecrireLigne = (numero, valeurs, { estTotal = false, fill = null } = {}) => {
    const ligne = ws.getRow(numero)
    colonnes.forEach((c, i) => {
      const { align, format } = TYPES[c.type] ?? TYPES.texte
      const valeur = valeurs[i] === '' ? null : (valeurs[i] ?? null)
      const horizontal = estTotal && typeof valeur === 'string' ? 'left' : align
      const cellule = ligne.getCell(i + 1)
      // La ligne de total peut porter un libellé (« TOTAL ») dans la colonne date
      cellule.value = c.type === 'date' && !estTotal && valeur ? dateLocale(valeur) : valeur
      const formule = formuleCellule(c, i, numero, valeur, estTotal)
      if (formule) cellule.value = { formula: formule, result: valeur }
      if (format) cellule.numFmt = format
      cellule.font = { name: POLICE, size: 11, bold: estTotal, color: { argb: COULEURS.texte } }
      cellule.alignment = {
        horizontal,
        vertical: 'middle',
        indent: horizontal === 'center' ? 0 : 1, // le texte ne colle pas aux bordures
        wrapText: align === 'left',
      }
      cellule.border = estTotal ? bordureTotal : bordure
      if (fill) cellule.fill = fill
    })
    return ligne
  }

  // Pas de hauteur imposée : Excel agrandit les lignes dont le texte passe à la ligne
  lignes.forEach((valeurs, i) => {
    ecrireLigne(LIGNE_ENTETE + 1 + i, valeurs, { fill: i % 2 ? fond(COULEURS.ligneAlternee) : null })
  })
  // Le filtre exclut la ligne de total : elle reste visible, en bas du tableau
  ws.autoFilter = { from: { row: LIGNE_ENTETE, column: 1 }, to: { row: derniere, column: nb } }
  if (total) ecrireLigne(derniere + 1, total, { estTotal: true, fill: fond(COULEURS.total) }).height = 24
}

/** Nom de la clinique de l'utilisateur connecté (bandeau par défaut). */
function nomCliniqueConnectee() {
  try {
    return useAuthStore().user?.clinique?.nom || 'Gestion Clinique'
  } catch {
    return 'Gestion Clinique'
  }
}

/**
 * Convertit une liste d'objets { 'Titre colonne': valeur } en { colonnes, lignes, total }
 * prêts pour construireClasseur / telechargerExcel.
 *  - types : { 'Titre colonne': 'montant' | 'nombre' | 'centre' | … } — par défaut,
 *    les colonnes numériques sont des « nombre », les autres du « texte »
 *  - total : liste des titres à additionner en bas du tableau (true = toutes les
 *    colonnes montant / nombre)
 */
export function depuisObjets(objets, types = {}, { total } = {}) {
  const titres = Object.keys(objets[0] ?? types)
  const colonnes = titres.map((titre) => {
    const numerique = objets.length > 0 && objets.every((o) => o[titre] == null || typeof o[titre] === 'number')
    return { titre, type: types[titre] ?? (numerique && objets.some((o) => o[titre] != null) ? 'nombre' : 'texte') }
  })
  const lignes = objets.map((o) => titres.map((t) => o[t] ?? null))
  let ligneTotal
  if (total && objets.length) {
    const aSommer = total === true
      ? colonnes.filter((c) => ['montant', 'nombre', 'signe'].includes(c.type)).map((c) => c.titre)
      : total
    ligneTotal = colonnes.map((c, i) =>
      aSommer.includes(c.titre) ? lignes.reduce((s, l) => s + (Number(l[i]) || 0), 0) : null,
    )
    const libelle = ligneTotal.findIndex((v) => v == null)
    if (libelle >= 0) ligneTotal[libelle] = 'TOTAL'
  }
  return { colonnes, lignes, total: ligneTotal }
}

/** Construit le classeur puis le télécharge sous « nomFichier.xlsx ». */
export async function telechargerExcel({ nomFichier, ...options }) {
  const classeur = await construireClasseur(options)
  const contenu = await classeur.xlsx.writeBuffer()
  const url = URL.createObjectURL(
    new Blob([contenu], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  )
  const lien = document.createElement('a')
  lien.href = url
  lien.download = `${nomFichier}.xlsx`
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
