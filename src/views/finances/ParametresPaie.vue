<!--
  =============================================================================
  PAIE — FENÊTRE « ⚙️ PARAMÈTRES » : libellés des primes et retenues
  =============================================================================
  Chaque libellé est rattaché à un seul type (Prime / indemnité ou Retenue) et
  n'est proposé que pour ce type dans les bulletins. Un libellé désactivé n'est
  plus proposé. Les bulletins déjà enregistrés ne changent jamais.
  Droit : FINANCES.PAIE_PARAMETRES (Paramétrage → Utilisateurs).
  =============================================================================
-->
<template>
  <div class="modal-backdrop">
    <div class="modal fenetre-parametres">
      <h2>⚙️ Paramètres de la paie — primes et retenues</h2>
      <p class="text-muted note">
        Rattachez chaque libellé à son type : il ne sera proposé que pour ce type dans les bulletins.
        Les bulletins déjà enregistrés ne changent pas.
      </p>

      <form class="formulaire" @submit.prevent="enregistrer">
        <div class="field champ-type">
          <label>Type <span class="requis">*</span></label>
          <select v-model="form.type">
            <option v-for="t in TYPES" :key="t.code" :value="t.code">{{ t.nom }}</option>
          </select>
        </div>
        <div class="field champ-nom">
          <label>{{ form.id ? 'Modifier le libellé' : 'Nouveau libellé' }} <span class="requis">*</span></label>
          <input ref="champLibelle" v-model="form.libelle" class="majuscules" maxlength="100" placeholder="ex. PRIME DE RISQUE" />
        </div>
        <div class="boutons">
          <button type="submit" class="btn btn-primary" :disabled="envoi || !form.libelle.trim()">
            {{ form.id ? '💾 Enregistrer' : '＋ Ajouter' }}
          </button>
          <button v-if="form.id" type="button" class="btn btn-outline" @click="reinitialiser">Annuler</button>
        </div>
      </form>

      <div class="colonnes">
        <section v-for="t in TYPES" :key="t.code">
          <h3>
            <span class="badge" :class="t.classe">{{ t.nom }}</span>
            <small class="text-muted">{{ parType[t.code].length }} libellé(s)</small>
          </h3>
          <p v-if="!parType[t.code].length" class="text-muted">Aucun libellé.</p>
          <ul v-else class="liste">
            <li v-for="l in parType[t.code]" :key="l.id" :class="{ inactif: !l.actif, 'en-cours': l.id === form.id }">
              <span class="nom">{{ l.libelle }} <span v-if="!l.actif" class="badge badge-muted">Inactif</span></span>
              <button class="btn btn-outline btn-sm" title="Modifier le libellé ou son type" :disabled="envoi" @click="modifier(l)">✏️</button>
              <button
                class="btn btn-outline btn-sm"
                :title="l.actif ? 'Désactiver (ne plus proposer)' : 'Réactiver'"
                :disabled="envoi"
                @click="basculer(l)"
              >
                {{ l.actif ? '⏸️' : '▶️' }}
              </button>
              <button class="btn btn-danger btn-sm" title="Supprimer" :disabled="envoi" @click="supprimer(l)">🗑️</button>
            </li>
          </ul>
        </section>
      </div>

      <div class="modal-actions">
        <button class="btn btn-outline" @click="$emit('fermer')">✖ Fermer</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import http from '../../api/http'
import { confirmer, toastError, toastSuccess } from '../../utils/notifications'

const props = defineProps({
  libelles: { type: Array, default: () => [] }, // [{ id, libelle, type, actif }]
  recharger: { type: Function, required: true }, // relit la liste (partagée avec les bulletins)
})
defineEmits(['fermer'])

const TYPES = [
  { code: 'PRIME', nom: 'Prime / indemnité', classe: 'badge-success' },
  { code: 'RETENUE', nom: 'Retenue', classe: 'badge-warning' },
]
const parType = computed(() =>
  Object.fromEntries(TYPES.map((t) => [t.code, props.libelles.filter((l) => l.type === t.code)])),
)

const champLibelle = ref(null)
const envoi = ref(false)
const form = ref({ id: null, type: 'PRIME', libelle: '' })

/** Vide le formulaire ; le type reste choisi pour enchaîner les ajouts. */
function reinitialiser() {
  form.value = { id: null, type: form.value.type, libelle: '' }
}
function modifier(l) {
  form.value = { id: l.id, type: l.type, libelle: l.libelle }
  nextTick(() => champLibelle.value?.focus())
}

async function executer(appel, message) {
  envoi.value = true
  try {
    await appel()
    toastSuccess(message)
    await props.recharger()
    return true
  } catch (e) {
    const m = e.response?.data?.message
    toastError((Array.isArray(m) ? m[0] : m) || 'Opération impossible.')
    return false
  } finally {
    envoi.value = false
  }
}

async function enregistrer() {
  const { id, type } = form.value
  const libelle = form.value.libelle.trim()
  if (!libelle) return
  const ok = await executer(
    () =>
      id
        ? http.patch(`/finances/paie/libelles/${id}`, { libelle, type })
        : http.post('/finances/paie/libelles', { libelle, type }),
    id ? 'Libellé modifié.' : 'Libellé ajouté.',
  )
  if (!ok) return
  reinitialiser()
  nextTick(() => champLibelle.value?.focus())
}
function basculer(l) {
  return executer(
    () => http.patch(`/finances/paie/libelles/${l.id}`, { actif: !l.actif }),
    l.actif ? 'Libellé désactivé.' : 'Libellé réactivé.',
  )
}
async function supprimer(l) {
  const oui = await confirmer({
    titre: 'Supprimer ce libellé ?',
    texte: `« ${l.libelle} » ne sera plus proposé. Les bulletins qui l'utilisent déjà le gardent.`,
    boutonOui: 'Oui, supprimer',
  })
  if (!oui) return
  const ok = await executer(() => http.delete(`/finances/paie/libelles/${l.id}`), 'Libellé supprimé.')
  if (ok && form.value.id === l.id) reinitialiser()
}
</script>

<style scoped>
.fenetre-parametres {
  width: min(920px, 96vw);
  max-width: 920px;
}
.note {
  margin: 4px 0 14px;
  font-size: 13px;
}
.formulaire {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  padding: 12px 14px;
  background: #f0fdfa;
  border-radius: 10px;
}
.formulaire .field {
  margin: 0;
}
.champ-type {
  flex: 0 1 200px;
}
.champ-nom {
  flex: 1 1 260px;
}
.boutons {
  display: flex;
  gap: 8px;
}
.majuscules {
  text-transform: uppercase;
}
.colonnes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 18px;
  margin: 16px 0;
}
.colonnes h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
}
.liste {
  margin: 0;
  padding: 0;
  list-style: none;
}
.liste li {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--border-champ);
}
.liste .nom {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.liste .inactif .nom {
  color: #64748b;
}
.liste .en-cours {
  background: #fffbeb;
}
</style>
