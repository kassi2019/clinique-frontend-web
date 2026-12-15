<template>
  <!-- Rapport des passations de garde (administrateur) -->
  <section class="card">
    <div class="card-header">
      <h2>🔁 Passations de garde</h2>
    </div>
    <div class="toolbar rp-toolbar">
      <label class="champ-filtre">
        <span class="champ-libelle">Du</span>
        <input v-model="debut" type="date" />
      </label>
      <label class="champ-filtre">
        <span class="champ-libelle">Au</span>
        <input v-model="fin" type="date" />
      </label>
      <button class="btn btn-primary btn-sm" :disabled="chargement" @click="charger">Afficher</button>
      <span v-if="rapport.enCours" class="rp-encours">
        En garde maintenant : <strong>{{ rapport.enCours.titulaire }}</strong>
        {{ rapport.enCours.statut === 'REPRISE' ? '(reprise en cours)' : `depuis le ${dateHeure(rapport.enCours.debut)}` }}
      </span>
      <span v-else class="rp-encours text-muted">Personne en garde actuellement.</span>
    </div>

    <p class="text-muted rp-aide">
      Les écarts sont rattachés à l'équipe <strong>sortante</strong>. La passation ne modifie pas le stock :
      décidez des ajustements dans l'onglet Stocks → Inventaire.
    </p>

    <h3 class="rp-titre">Synthèse par agent</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Agent (équipe sortante)</th>
            <th>Gardes</th>
            <th>Clôtures non faites</th>
            <th>Lignes en écart</th>
            <th>Unités manquantes</th>
            <th>Unités en excédent</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in rapport.parAgent" :key="a.titulaire">
            <td><strong>{{ a.titulaire }}</strong></td>
            <td>{{ a.gardes }}</td>
            <td :class="{ 'rp-rouge': a.nonCloturees }">{{ a.nonCloturees }}</td>
            <td :class="{ 'rp-rouge': a.ecarts }">{{ a.ecarts }}</td>
            <td :class="{ 'rp-rouge': a.manquants }">{{ a.manquants }}</td>
            <td>{{ a.excedents ? `+${a.excedents}` : 0 }}</td>
          </tr>
          <tr v-if="!rapport.parAgent.length">
            <td colspan="6" class="empty-state">Aucune garde clôturée sur la période.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="rp-titre">Détail des gardes</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>N°</th>
            <th>Équipe sortante</th>
            <th>Garde</th>
            <th>Clôture</th>
            <th>Reprise par</th>
            <th>Ventes</th>
            <th>Recettes</th>
            <th>Écarts</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <template v-for="g in rapport.gardes" :key="g.id">
            <tr>
              <td>{{ g.id }}</td>
              <td><strong>{{ g.titulaire }}</strong></td>
              <td>{{ dateHeure(g.debut) }}<br />→ {{ dateHeure(g.clotureLe) }}</td>
              <td>
                <span v-if="g.clotureMode === 'AUTOMATIQUE'" class="badge badge-danger" :title="`Clôturée à la connexion de ${g.cloturePar}`">
                  Clôture non faite
                </span>
                <span v-else class="badge badge-success">Clôturée</span>
              </td>
              <td>
                <template v-if="g.passationStatut === 'VALIDEE'">{{ g.reprisePar }}<br /><small class="text-muted">{{ dateHeure(g.repriseLe) }}</small></template>
                <span v-else class="badge badge-warning">Reprise à faire</span>
              </td>
              <td>{{ f(g.ventes) }}</td>
              <td>{{ f(g.recettes) }}</td>
              <td>
                <button v-if="g.ecarts.length" class="btn btn-outline btn-sm" @click="ouvert[g.id] = !ouvert[g.id]">
                  <span :class="{ 'rp-rouge': g.nbEcarts }">{{ g.nbEcarts }} écart(s)</span>
                  <span v-if="g.ecarts.length > g.nbEcarts"> · {{ g.ecarts.length - g.nbEcarts }} obs.</span>
                  {{ ouvert[g.id] ? '▲' : '▼' }}
                </button>
                <span v-else-if="g.passationStatut === 'VALIDEE'" class="text-muted">Conforme</span>
              </td>
              <td>
                <button class="btn btn-outline btn-sm" :disabled="impression" @click="imprimer(g.id)">
                  🖨️ {{ g.passationStatut === 'VALIDEE' ? 'Duplicata' : 'Fiche' }}
                </button>
              </td>
            </tr>
            <tr v-if="ouvert[g.id]" class="rp-detail">
              <td colspan="9">
                <table>
                  <thead>
                    <tr><th>Médicament</th><th>Lot</th><th>Stock système</th><th>Stock vérifié</th><th>Écart</th><th>Observation</th></tr>
                  </thead>
                  <tbody>
                    <tr v-for="(e, i) in g.ecarts" :key="i">
                      <td>{{ e.medicament }}</td>
                      <td>{{ e.numeroLot || 'Sans lot' }}</td>
                      <td>{{ e.stockSysteme }}</td>
                      <td>{{ e.stockVerifie ?? '—' }}</td>
                      <td :class="{ 'rp-rouge': e.ecart < 0 }"><strong>{{ e.ecart > 0 ? '+' : '' }}{{ e.ecart }}</strong></td>
                      <td>{{ e.observation || '' }}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </template>
          <tr v-if="!rapport.gardes.length">
            <td colspan="9" class="empty-state">Aucune garde clôturée sur la période.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <FichePassationPrint :fiche="fiche" :clinique-nom="cliniqueNom" />
  </section>
</template>

<script setup>
import { nextTick, onMounted, reactive, ref } from 'vue'
import http from '../../api/http'
import { jourLocal } from '../../utils/dates'
import { toastError } from '../../utils/notifications'
import FichePassationPrint from './FichePassationPrint.vue'

defineProps({ cliniqueNom: { type: String, default: '' } })

const il30Jours = new Date()
il30Jours.setDate(il30Jours.getDate() - 30)
const debut = ref(jourLocal(il30Jours))
const fin = ref(jourLocal())
const rapport = ref({ enCours: null, gardes: [], parAgent: [] })
const ouvert = reactive({})
const chargement = ref(false)
const impression = ref(false)
const fiche = ref(null)

const f = (v) => `${Number(v ?? 0).toLocaleString('fr-FR')} F`
const dateHeure = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

async function charger() {
  chargement.value = true
  try {
    const { data } = await http.get('/pharmacie-garde/rapport', { params: { debut: debut.value, fin: fin.value } })
    rapport.value = data
  } catch (e) {
    toastError(e.response?.data?.message || 'Rapport des passations indisponible.')
  } finally {
    chargement.value = false
  }
}

async function imprimer(id) {
  impression.value = true
  try {
    const { data } = await http.get(`/pharmacie-garde/${id}/fiche`)
    fiche.value = data
    await nextTick()
    setTimeout(() => window.print(), 300)
  } catch (e) {
    toastError(e.response?.data?.message || 'Fiche introuvable.')
  } finally {
    impression.value = false
  }
}

onMounted(charger)
</script>

<style scoped>
.rp-toolbar {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
.rp-encours {
  margin-left: auto;
  font-size: 13.5px;
}
.rp-aide {
  margin: 10px 0;
}
.rp-titre {
  margin: 16px 0 8px;
  font-size: 15px;
}
.rp-rouge {
  color: #dc2626;
  font-weight: 700;
}
.rp-detail > td {
  background: #f8fafc;
}
.rp-detail table {
  width: 100%;
}
</style>
