<template>
  <!-- Écran bloquant de la pharmacie tant que la garde n'est pas prise (reprise validée) -->
  <div class="garde-page">
    <header class="garde-header">
      <div class="garde-header-inner">
        <div class="garde-brand">
          <div class="garde-logo">🔁</div>
          <div>
            <strong>{{ cliniqueNom }}</strong>
            <span>Pharmacie — reprise de garde</span>
          </div>
        </div>
        <div class="garde-actions">
          <button class="btn btn-outline btn-sm garde-btn-clair" @click="router.push({ name: 'home' })">← Modules</button>
        </div>
      </div>
    </header>

    <main class="garde-contenu">
      <!-- Chargement -->
      <section v-if="!garde.charge" class="card garde-carte">
        <p class="text-muted">Vérification de la garde…</p>
      </section>

      <!-- Aucune garde : garde clôturée ou session ancienne -->
      <section v-else-if="garde.statut === 'AUCUNE'" class="card garde-carte">
        <h2>🔒 Pharmacie verrouillée</h2>
        <p>
          Vous n'avez pas de garde ouverte (votre garde a été clôturée, ou un autre utilisateur a pris la garde).
          Pour travailler à la pharmacie, prenez la garde : vous ferez la reprise du stock avant de vendre.
        </p>
        <button class="btn btn-primary" :disabled="occupe" @click="prendreGarde">Prendre la garde</button>
      </section>

      <!-- Reprise de garde -->
      <template v-else-if="garde.statut === 'REPRISE' && passation">
        <section class="card garde-carte">
          <h2>Reprise de garde</h2>
          <p class="garde-intro">
            Les ventes et les sorties de produits sont <strong>bloquées</strong> tant que la passation n'est pas validée.
          </p>
          <div class="garde-infos">
            <div>
              <span class="garde-libelle">Équipe sortante</span>
              <strong>{{ passation.titulaire }}</strong>
            </div>
            <div>
              <span class="garde-libelle">Garde</span>
              du {{ dateHeure(passation.debut) }} au {{ dateHeure(passation.clotureLe) }}
            </div>
            <div>
              <span class="garde-libelle">Équipe entrante</span>
              <strong>{{ moi }}</strong>
            </div>
          </div>
          <p v-if="passation.clotureMode === 'AUTOMATIQUE'" class="alert alert-error garde-alerte">
            ⚠ Clôture non faite par {{ passation.titulaire }} : la garde a été clôturée automatiquement à la connexion
            de {{ passation.cloturePar }}.
          </p>

          <ol class="garde-etapes">
            <li>
              <strong>Imprimez la fiche de stock</strong>
              <button class="btn btn-primary btn-sm" :disabled="!fiche" @click="imprimer">🖨️ Imprimer la fiche de stock</button>
            </li>
            <li><strong>Comptez ensemble</strong> (équipe sortante et équipe entrante) et <strong>signez</strong> la fiche.</li>
            <li><strong>Saisissez ci-dessous seulement les lignes où il y a un écart</strong>, puis validez.</li>
          </ol>
        </section>

        <section class="card garde-carte">
          <div class="card-header">
            <h2>Écarts constatés <span class="garde-compteur">{{ nbSaisies }} ligne(s) saisie(s)</span></h2>
          </div>
          <div class="toolbar garde-toolbar">
            <input v-model.trim="filtre" class="search-input" placeholder="Rechercher un médicament ou un lot…" />
            <label class="checkbox-label">
              <input v-model="seulementSaisies" type="checkbox" /> Seulement les lignes saisies
            </label>
          </div>
          <p v-if="!fiche" class="text-muted">Chargement de la fiche…</p>
          <div v-else class="table-wrap garde-table">
            <table>
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Médicament</th>
                  <th>Lot</th>
                  <th>Péremption</th>
                  <th>Stock système</th>
                  <th>Stock vérifié</th>
                  <th>Écart</th>
                  <th>Observation</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in lignesAffichees" :key="l.id" :class="{ 'garde-ligne-ecart': ecart(l) !== null && ecart(l) !== 0 }">
                  <td>{{ l.ordre }}</td>
                  <td>
                    <strong>{{ l.medicament }}</strong>
                    <span v-if="l.forme || l.dosage" class="text-muted"> — {{ [l.forme, l.dosage].filter(Boolean).join(' / ') }}</span>
                  </td>
                  <td>{{ l.numeroLot || 'Sans lot' }}</td>
                  <td>{{ l.datePeremption ? date(l.datePeremption) : '—' }}</td>
                  <td class="garde-num">{{ l.stockSysteme }}</td>
                  <td>
                    <input
                      v-model="saisies[l.id].stockVerifie"
                      type="number"
                      min="0"
                      step="1"
                      class="garde-input-qte"
                    />
                  </td>
                  <td class="garde-num">
                    <strong v-if="ecart(l) !== null" :class="ecart(l) < 0 ? 'garde-negatif' : ecart(l) > 0 ? 'garde-positif' : ''">
                      {{ ecart(l) > 0 ? '+' : '' }}{{ ecart(l) }}
                    </strong>
                  </td>
                  <td>
                    <input v-model="saisies[l.id].observation" type="text" maxlength="500" class="garde-input-obs" />
                  </td>
                </tr>
                <tr v-if="!lignesAffichees.length">
                  <td colspan="8" class="text-muted garde-vide">
                    {{ fiche.lignes.length ? 'Aucune ligne ne correspond.' : 'Aucun produit en stock à la clôture.' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="garde-validation">
            <span class="text-muted">
              Une fois validée, la passation ne peut plus être modifiée. Le stock n'est pas modifié :
              l'administrateur décide des ajustements.
            </span>
            <button class="btn btn-primary" :disabled="occupe || !fiche" @click="valider">✅ Valider la reprise</button>
          </div>
        </section>
      </template>
    </main>

    <FichePassationPrint :fiche="fiche" :clinique-nom="cliniqueNom" :entrant="moi" />
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import http from '../../api/http'
import { useAuthStore } from '../../stores/auth'
import { useGardeStore } from '../../stores/garde'
import { confirmer, toastError, toastSuccess } from '../../utils/notifications'
import FichePassationPrint from './FichePassationPrint.vue'

defineProps({ cliniqueNom: { type: String, default: '' } })
const emit = defineEmits(['debloquee'])

const router = useRouter()
const auth = useAuthStore()
const garde = useGardeStore()

const moi = computed(() => {
  const p = auth.user?.personnel
  return p ? `${p.prenom} ${p.nom}` : ''
})
const passation = computed(() => garde.etat?.passation ?? null)

const fiche = ref(null)
const saisies = reactive({})
const filtre = ref('')
const seulementSaisies = ref(false)
const occupe = ref(false)

const date = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC' })
const dateHeure = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

const aQuantite = (l) => {
  const v = saisies[l.id]?.stockVerifie
  return v !== '' && v !== null && v !== undefined
}
const ecart = (l) => (aQuantite(l) ? Number(saisies[l.id].stockVerifie) - l.stockSysteme : null)
const estSaisie = (l) => aQuantite(l) || !!saisies[l.id]?.observation?.trim()
const nbSaisies = computed(() => (fiche.value?.lignes ?? []).filter(estSaisie).length)

const lignesAffichees = computed(() => {
  const q = filtre.value.toLowerCase()
  return (fiche.value?.lignes ?? []).filter((l) => {
    if (seulementSaisies.value && !estSaisie(l)) return false
    if (!q) return true
    return `${l.medicament} ${l.forme ?? ''} ${l.dosage ?? ''} ${l.numeroLot ?? ''}`.toLowerCase().includes(q)
  })
})

async function chargerFiche() {
  fiche.value = null
  if (!passation.value) return
  try {
    const { data } = await http.get(`/pharmacie-garde/${passation.value.id}/fiche`)
    for (const l of data.lignes) saisies[l.id] = { stockVerifie: '', observation: '' }
    fiche.value = data
  } catch (e) {
    toastError(e.response?.data?.message || 'Fiche de stock introuvable.')
  }
}
watch(() => passation.value?.id, chargerFiche, { immediate: true })

async function imprimer() {
  await nextTick()
  setTimeout(() => window.print(), 300)
}

async function prendreGarde() {
  occupe.value = true
  try {
    await garde.ouvrir()
    if (garde.statut === 'EN_COURS') emit('debloquee')
  } catch (e) {
    toastError(e.response?.data?.message || 'Impossible de prendre la garde.')
  } finally {
    occupe.value = false
  }
}

async function valider() {
  const lignes = fiche.value.lignes.filter(estSaisie)
  for (const l of lignes) {
    const v = saisies[l.id].stockVerifie
    if (aQuantite(l) && (!Number.isInteger(Number(v)) || Number(v) < 0)) {
      toastError(`Stock vérifié invalide pour ${l.medicament} (lot ${l.numeroLot || 'sans lot'}).`)
      return
    }
  }
  const nbEcarts = lignes.filter((l) => ecart(l) !== null && ecart(l) !== 0).length
  const oui = await confirmer({
    titre: 'Valider la reprise de garde ?',
    texte:
      (nbEcarts
        ? `${nbEcarts} ligne(s) avec écart seront rattachées à ${passation.value.titulaire}.`
        : 'Aucun écart déclaré : le stock compté est conforme à la fiche.') +
      ' La passation ne pourra plus être modifiée.',
    boutonOui: 'Valider',
  })
  if (!oui) return
  occupe.value = true
  try {
    const { data } = await http.post('/pharmacie-garde/reprise/valider', {
      lignes: lignes.map((l) => ({
        ligneId: l.id,
        stockVerifie: aQuantite(l) ? Number(saisies[l.id].stockVerifie) : null,
        observation: saisies[l.id].observation?.trim() || null,
      })),
    })
    toastSuccess(
      data.nbEcarts
        ? `Reprise validée : ${data.nbEcarts} écart(s) signalé(s). Les ventes sont débloquées.`
        : 'Reprise validée. Les ventes sont débloquées.',
    )
    await garde.charger()
    emit('debloquee')
  } catch (e) {
    toastError(e.response?.data?.message || 'Validation impossible.')
    await garde.charger().catch(() => {})
  } finally {
    occupe.value = false
  }
}
</script>

<style scoped>
.garde-page {
  min-height: 100vh;
  background: linear-gradient(170deg, #ffffff 0%, #eef9f7 55%, #e3f4f0 100%);
}
.garde-header {
  background: linear-gradient(120deg, #0d9488 0%, #0f766e 55%, #115e59 100%);
  box-shadow: 0 6px 24px rgba(13, 71, 67, 0.28);
}
.garde-header-inner {
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.garde-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #fff;
}
.garde-brand strong {
  display: block;
  font-size: 16px;
}
.garde-brand span {
  font-size: 12.5px;
  opacity: 0.85;
}
.garde-logo {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 21px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 13px;
}
.garde-btn-clair {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.5);
  background: transparent;
}
.garde-contenu {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.garde-carte h2 {
  margin: 0 0 8px;
}
.garde-intro {
  margin: 0 0 12px;
}
.garde-infos {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  margin-bottom: 12px;
}
.garde-libelle {
  display: block;
  font-size: 11.5px;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}
.garde-alerte {
  margin-bottom: 12px;
}
.garde-etapes {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.garde-etapes li strong + .btn {
  margin-left: 12px;
}
.garde-compteur {
  font-size: 13px;
  font-weight: 500;
  color: #0f766e;
  margin-left: 8px;
}
.garde-toolbar {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 10px;
}
.garde-toolbar .search-input {
  flex: 1;
  max-width: 420px;
}
.garde-table {
  max-height: 58vh;
  overflow: auto;
}
.garde-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
}
.garde-num {
  text-align: center;
}
.garde-input-qte,
.garde-input-obs {
  padding: 6px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 14px;
  background: #fff;
}
.garde-input-qte:focus,
.garde-input-obs:focus {
  outline: none;
  border-color: #0d9488;
  box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.15);
}
.garde-input-qte {
  width: 90px;
}
.garde-input-obs {
  width: 100%;
  min-width: 160px;
}
.garde-ligne-ecart td {
  background: #fef3c7;
}
.garde-negatif {
  color: #dc2626;
}
.garde-positif {
  color: #0f766e;
}
.garde-vide {
  text-align: center;
  padding: 16px;
}
.garde-validation {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 14px;
}
@media print {
  .garde-header,
  .garde-contenu {
    display: none !important;
  }
}
</style>
