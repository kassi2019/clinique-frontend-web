<template>
  <div>
    <div class="toolbar">
      <FiltresPeriode v-model:debut="debut" v-model:fin="fin" avec-tout @change="charger" />
      <div class="champ-filtre">
        <span class="champ-libelle">Fournisseur</span>
        <select v-model="filtreCle">
          <option value="">Tous les fournisseurs</option>
          <option v-for="g in choixGroupes" :key="g.cle" :value="g.cle">{{ g.nom }}</option>
        </select>
      </div>
      <div class="champ-filtre champ-souple">
        <span class="champ-libelle">Produit ou lot</span>
        <SelectSearch v-model="choix" :options="optionsChoix" multiple placeholder="Tous les produits (cocher pour filtrer)" />
      </div>
      <label class="option-epuises">
        <input v-model="masquerEpuises" type="checkbox" /> Masquer les lots épuisés
      </label>
      <button class="btn btn-outline btn-sm" :disabled="chargement" @click="charger">🔄 Actualiser</button>
      <button class="btn btn-outline btn-sm" :disabled="!groupes.length" @click="exporterExcel">📥 Excel</button>
      <button class="btn btn-outline btn-sm" :disabled="!groupes.length" @click="imprimer">🖨️ PDF</button>
    </div>

    <div v-if="chargement && !lignes.length" class="empty-state chargement">Chargement…</div>
    <div v-else-if="!groupes.length" class="empty-state">Aucun produit pour ces filtres.</div>
    <template v-else>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fournisseur</th><th>Produits</th><th>Lots</th><th>Quantité initiale</th><th>Quantité vendue</th>
              <th :title="AIDE_AJUSTEMENT">Ajustements et retraits</th><th>{{ titreQuantite }}</th><th>Valeur du stock</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in groupes" :key="g.cle">
              <td><strong>{{ g.nom }}</strong></td>
              <td>{{ g.produits }}</td>
              <td>{{ g.lots }}</td>
              <td>{{ nombre(g.initiale) }}</td>
              <td>{{ nombre(g.vendue) }}</td>
              <td>{{ signe(g.ajustement) }}</td>
              <td><strong>{{ nombre(g.quantite) }}</strong></td>
              <td>{{ montant(g.valeur) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="groupes.length > 1">
            <tr>
              <td><strong>TOTAL</strong></td>
              <td></td>
              <td><strong>{{ totaux.lots }}</strong></td>
              <td><strong>{{ nombre(totaux.initiale) }}</strong></td>
              <td><strong>{{ nombre(totaux.vendue) }}</strong></td>
              <td><strong>{{ signe(totaux.ajustement) }}</strong></td>
              <td><strong>{{ nombre(totaux.quantite) }}</strong></td>
              <td><strong>{{ montant(totaux.valeur) }}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="text-muted note">
        🧮 {{ titreQuantite }} = quantité initiale − quantité vendue + ajustements et retraits.
        <template v-if="debut">Quantité initiale = stock au {{ jourFr(debut) }}, ou quantité reçue si le lot est arrivé après.</template>
        <template v-else>Quantité initiale = quantité reçue à l'entrée du lot.</template>
      </p>
      <p v-if="sansPrix" class="text-muted note">
        {{ sansPrix }} ligne(s) sans prix d'achat : elles comptent dans les quantités, pas dans la valeur.
      </p>

      <details v-for="g in groupes" :key="g.cle" class="groupe" open>
        <summary>
          <strong>{{ g.nom }}</strong>
          <span class="badge" :class="g.special ? 'badge-warning' : 'badge-success'">{{ nombre(g.quantite) }} en stock</span>
          <span class="badge badge-muted">{{ nombre(g.vendue) }} vendu(s)</span>
          <span class="text-muted">{{ g.produits }} produit(s) · {{ montant(g.valeur) }}</span>
        </summary>
        <p v-if="g.cle === CLE_SANS_LOT" class="text-muted note">
          Ces unités ne sont rattachées à aucun lot : utilisez « Rattacher à un lot » dans l'onglet Inventaire.
        </p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th v-if="g.cle !== CLE_SANS_LOT" class="col-case">
                  <input type="checkbox" :checked="toutCoche(g)" title="Tout cocher" @change="cocherGroupe(g, $event.target.checked)" />
                </th>
                <th>Produit</th><th>Lot</th><th>Péremption</th><th>Quantité initiale</th><th>Quantité vendue</th>
                <th :title="AIDE_AJUSTEMENT">Ajustements et retraits</th><th>{{ titreQuantite }}</th><th>Prix d'achat</th><th>Valeur</th>
                <th v-if="g.cle !== CLE_SANS_LOT"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in g.lignes" :key="l.lotId ?? `m${l.medicamentId}`">
                <td v-if="g.cle !== CLE_SANS_LOT" class="col-case">
                  <input v-model="selection" type="checkbox" :value="l.lotId" />
                </td>
                <td><strong>{{ l.produit }}</strong></td>
                <td>{{ l.lot ?? '—' }}</td>
                <td>{{ date(l.peremption) }}</td>
                <td>{{ nombre(l.initiale) }}</td>
                <td>{{ nombre(l.vendue) }}</td>
                <td>{{ signe(l.ajustement) }}</td>
                <td><strong>{{ nombre(l.quantite) }}</strong></td>
                <td>{{ l.prixAchat == null ? '—' : montant(l.prixAchat) }}</td>
                <td>{{ l.valeur == null ? '—' : montant(l.valeur) }}</td>
                <td v-if="g.cle !== CLE_SANS_LOT">
                  <button class="btn btn-outline btn-sm" title="Renseigner ou corriger le fournisseur" @click="ouvrirCorrection([l])">
                    🚚 {{ l.fournisseur ? 'Corriger' : 'Renseigner' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <!-- Après les groupes : reste collée au bas de l'écran quel que soit le lot coché -->
      <div v-if="selection.length" class="barre-selection">
        <strong>{{ selection.length }} lot(s) coché(s)</strong>
        <button class="btn btn-primary btn-sm" @click="ouvrirCorrection(lignesSelection)">🚚 Choisir le fournisseur</button>
        <button class="btn btn-outline btn-sm" @click="selection = []">✖ Décocher</button>
      </div>
    </template>

    <ModaleFournisseurLot
      v-if="lotsACorriger"
      :clinique-id="cliniqueId"
      :lots="lotsACorriger"
      @fermer="lotsACorriger = null"
      @enregistre="apresCorrection"
    />
  </div>
</template>

<script setup>
// Stock rangé par fournisseur, avec les ventes d'une période (Pharmacie → Stocks → Par fournisseur) : écran, Excel, PDF
import { computed, onMounted, ref, watch } from 'vue'
import http from '../../api/http'
import { telechargerExcel, depuisObjets } from '../../utils/excel'
import { toastError, toastSuccess } from '../../utils/notifications'
import { jourLocal } from '../../utils/dates'
import FiltresPeriode from '../FiltresPeriode.vue'
import SelectSearch from '../SelectSearch.vue'
import ModaleFournisseurLot from './ModaleFournisseurLot.vue'

const props = defineProps({
  cliniqueId: { type: Number, required: true },
  cliniqueNom: { type: String, default: '' },
})
// La zone d'impression A4 est celle de l'écran Pharmacie
const emit = defineEmits(['imprimer'])

const CLE_SANS_FOURNISSEUR = '#sans-fournisseur'
const CLE_SANS_LOT = '#sans-lot'

const lignes = ref([])
const chargement = ref(false)
const filtreCle = ref('')
const debut = ref('') // période vide = depuis la réception des lots
const fin = ref('')
const choix = ref([]) // « m<id> » = tout le produit, « l<id> » = un seul lot
const masquerEpuises = ref(false)
const selection = ref([]) // identifiants des lots cochés
const lotsACorriger = ref(null)

const nombre = (n) => Number(n ?? 0).toLocaleString('fr-FR')
const signe = (n) => `${n > 0 ? '+' : ''}${nombre(n)}`
const jourFr = (iso) => iso.split('-').reverse().join('/')
const AIDE_AJUSTEMENT = "Corrections d'inventaire et retraits (périmé, casse, perte, retour fournisseur…)"
// Date de fin passée : la quantité affichée est celle de ce jour-là, pas celle d'aujourd'hui
const titreQuantite = computed(() =>
  fin.value && fin.value < jourLocal() ? `Quantité au ${jourFr(fin.value)}` : 'Quantité actuelle',
)
const montant = (n) => `${nombre(n)} F`
const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—')

/** « Laborex » et « LABOREX » sont le même fournisseur. */
function cleDe(l) {
  if (l.lotId == null) return CLE_SANS_LOT
  return l.fournisseur ? l.fournisseur.toUpperCase() : CLE_SANS_FOURNISSEUR
}

const QUANTITES = ['initiale', 'vendue', 'ajustement', 'quantite']
const sommer = (liste) => Object.fromEntries(QUANTITES.map((c) => [c, liste.reduce((s, l) => s + l[c], 0)]))

/** Regroupe les lignes : fournisseurs de A à Z, puis les deux groupes « à compléter ». */
function grouper(liste) {
  const parCle = new Map()
  for (const l of liste) {
    const cle = cleDe(l)
    if (!parCle.has(cle)) parCle.set(cle, [])
    parCle.get(cle).push(l)
  }
  const rang = (cle) => (cle === CLE_SANS_LOT ? 2 : cle === CLE_SANS_FOURNISSEUR ? 1 : 0)
  return [...parCle]
    .map(([cle, contenu]) => ({
      cle,
      nom:
        cle === CLE_SANS_LOT
          ? 'Stock sans lot'
          : cle === CLE_SANS_FOURNISSEUR
            ? 'Fournisseur non renseigné'
            : cle,
      special: rang(cle) > 0,
      lignes: contenu,
      produits: new Set(contenu.map((l) => l.medicamentId)).size,
      lots: contenu.filter((l) => l.lotId != null).length,
      ...sommer(contenu),
      valeur: contenu.reduce((s, l) => s + (l.valeur ?? 0), 0),
    }))
    .sort((a, b) => rang(a.cle) - rang(b.cle) || a.nom.localeCompare(b.nom, 'fr'))
}

const lignesAffichables = computed(() => lignes.value.filter((l) => !masquerEpuises.value || l.quantite > 0))
const choixGroupes = computed(() => grouper(lignesAffichables.value))
const lignesFournisseur = computed(() =>
  lignesAffichables.value.filter((l) => !filtreCle.value || cleDe(l) === filtreCle.value),
)

/** Liste déroulante : chaque produit, suivi de ses lots (du fournisseur choisi). */
const optionsChoix = computed(() => {
  const produits = new Map()
  for (const l of lignesFournisseur.value) {
    if (!produits.has(l.medicamentId)) produits.set(l.medicamentId, { nom: l.produit, lots: [] })
    if (l.lotId != null) produits.get(l.medicamentId).lots.push(l)
  }
  return [...produits].flatMap(([id, p]) => [
    { value: `m${id}`, label: p.nom },
    ...p.lots.map((l) => ({ value: `l${l.lotId}`, label: `${p.nom} — lot ${l.lot}` })),
  ])
})
// Un choix absent de la liste (autre fournisseur, autre période) ne doit pas filtrer en cachette
watch(optionsChoix, (options) => {
  const connus = new Set(options.map((o) => o.value))
  if (choix.value.some((v) => !connus.has(v))) choix.value = choix.value.filter((v) => connus.has(v))
})

const groupes = computed(() => {
  const retenus = new Set(choix.value)
  return grouper(
    lignesFournisseur.value.filter(
      (l) => !retenus.size || retenus.has(`m${l.medicamentId}`) || (l.lotId != null && retenus.has(`l${l.lotId}`)),
    ),
  )
})
const totaux = computed(() => ({
  lots: groupes.value.reduce((s, g) => s + g.lots, 0),
  ...sommer(groupes.value),
  valeur: groupes.value.reduce((s, g) => s + g.valeur, 0),
}))
const sansPrix = computed(
  () => groupes.value.flatMap((g) => g.lignes).filter((l) => l.prixAchat == null && l.quantite > 0).length,
)

// Un lot masqué par un filtre ne doit pas rester coché : il serait modifié sans être vu
watch(groupes, (liste) => {
  const visibles = new Set(liste.flatMap((g) => g.lignes.map((l) => l.lotId)))
  if (selection.value.some((id) => !visibles.has(id))) {
    selection.value = selection.value.filter((id) => visibles.has(id))
  }
})
// Le fournisseur filtré n'a plus de lot (tous corrigés) : retour à la liste complète
watch(choixGroupes, (liste) => {
  if (filtreCle.value && !liste.some((g) => g.cle === filtreCle.value)) filtreCle.value = ''
})

const lignesSelection = computed(() => lignes.value.filter((l) => l.lotId != null && selection.value.includes(l.lotId)))
const toutCoche = (g) => g.lignes.every((l) => selection.value.includes(l.lotId))
function cocherGroupe(g, coche) {
  const ids = g.lignes.map((l) => l.lotId)
  const autres = selection.value.filter((id) => !ids.includes(id))
  selection.value = coche ? [...autres, ...ids] : autres
}

function ouvrirCorrection(liste) {
  lotsACorriger.value = liste.map((l) => ({ id: l.lotId, produit: l.produit, lot: l.lot, fournisseur: l.fournisseur }))
}
function apresCorrection() {
  lotsACorriger.value = null
  selection.value = []
  charger()
}

let demande = 0
async function charger() {
  const numero = ++demande // seule la dernière période demandée est affichée
  chargement.value = true
  try {
    const { data } = await http.get('/pharmacie/stock-fournisseurs', {
      params: { cliniqueId: props.cliniqueId, debut: debut.value || undefined, fin: fin.value || undefined },
    })
    if (numero === demande) lignes.value = data ?? []
  } catch (e) {
    if (numero !== demande) return
    lignes.value = [] // jamais les chiffres d'une autre période sous les dates choisies
    toastError(e.response?.data?.message || 'Stock par fournisseur indisponible.')
  } finally {
    if (numero === demande) chargement.value = false
  }
}
onMounted(charger)

/** Période (et filtre produit) rappelée sur l'Excel et le PDF. */
const situation = () => {
  const jusqua = jourFr(fin.value || jourLocal())
  const periode = debut.value ? `Période du ${jourFr(debut.value)} au ${jusqua}` : `Situation au ${jusqua}`
  return `${periode}${choix.value.length ? ' — produits sélectionnés' : ''}`
}

/** Noms d'onglets Excel : 31 caractères au plus, sans caractère interdit ni doublon. */
function nomsFeuilles(liste) {
  const pris = new Set(['RÉCAPITULATIF'])
  return liste.map((g) => {
    const base = g.nom.replace(/[:\\/?*[\]]/g, '-').replace(/'/g, '’') || 'Fournisseur'
    let nom = base.slice(0, 31)
    for (let i = 2; pris.has(nom.toUpperCase()); i++) nom = `${base.slice(0, 26)} (${i})`
    pris.add(nom.toUpperCase())
    return nom
  })
}

const colonnesQuantite = (x) => ({
  'Quantité initiale': x.initiale,
  'Quantité vendue': x.vendue,
  'Ajustements et retraits': x.ajustement,
  [titreQuantite.value]: x.quantite,
})

async function exporterExcel() {
  try {
    const titres = Object.keys(colonnesQuantite({}))
    const noms = nomsFeuilles(groupes.value)
    const detail = groupes.value.map((g, i) => ({
      feuille: noms[i],
      titre: `Stock — ${g.nom}`,
      ...depuisObjets(
        g.lignes.map((l) => ({
          Produit: l.produit,
          Lot: l.lot ?? '—',
          Péremption: date(l.peremption),
          ...colonnesQuantite(l),
          "Prix d'achat": l.prixAchat,
          Valeur: l.valeur,
        })),
        { Lot: 'centre', Péremption: 'centre', 'Ajustements et retraits': 'signe', "Prix d'achat": 'montant', Valeur: 'montant' },
        { total: [...titres, 'Valeur'] },
      ),
    }))
    const recap = {
      feuille: 'Récapitulatif',
      titre: 'Stock par fournisseur',
      ...depuisObjets(
        groupes.value.map((g) => ({
          Fournisseur: g.nom,
          Produits: g.produits,
          Lots: g.lots,
          ...colonnesQuantite(g),
          'Valeur du stock': g.valeur,
        })),
        { 'Ajustements et retraits': 'signe', 'Valeur du stock': 'montant' },
        // Pas de total des produits : un même produit peut venir de plusieurs fournisseurs
        { total: ['Lots', ...titres, 'Valeur du stock'] },
      ),
    }
    await telechargerExcel({
      clinique: props.cliniqueNom,
      periode: situation(),
      feuilles: detail.length > 1 ? [recap, ...detail] : detail,
      nomFichier: `stock-par-fournisseur-${new Date().toISOString().slice(0, 10)}`,
    })
    toastSuccess(`${groupes.value.length} fournisseur(s) exporté(s) en Excel.`)
  } catch (e) {
    console.error(e)
    toastError('Export Excel impossible.')
  }
}

function imprimer() {
  emit('imprimer', { type: 'fournisseurs', periode: situation(), titreQuantite: titreQuantite.value, groupes: groupes.value, totaux: totaux.value })
}
</script>

<style scoped>
.option-epuises {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  white-space: nowrap;
}
.option-epuises input,
.col-case input {
  width: auto;
  margin: 0;
}
.col-case {
  width: 36px;
  text-align: center;
}
.note {
  margin: 8px 0;
  font-size: 12px;
}
.groupe {
  margin-top: 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.groupe summary {
  padding: 10px 14px;
  cursor: pointer;
}
.groupe summary > * {
  margin-right: 10px;
}
.groupe .note {
  padding: 0 14px;
}
.barre-selection {
  position: sticky;
  bottom: 10px;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 10px 14px;
  background: var(--primary-light);
  border: 1px solid var(--primary);
  border-radius: var(--radius);
}
</style>
