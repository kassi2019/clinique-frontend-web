<template>
  <div class="modal-backdrop">
    <div class="modal">
      <h2>🚚 Fournisseur {{ lots.length > 1 ? `de ${lots.length} lots` : 'du lot' }}</h2>
      <p v-if="lots.length === 1" class="text-muted">
        <strong>{{ lots[0].produit }}</strong> · lot {{ lots[0].lot }}
        <template v-if="lots[0].fournisseur"> · actuellement : {{ lots[0].fournisseur }}</template>
      </p>
      <p v-else class="text-muted">Le fournisseur choisi remplacera celui de tous les lots cochés.</p>
      <form @submit.prevent="enregistrer">
        <div class="field">
          <label>Fournisseur <span class="requis">*</span></label>
          <SelectSearch v-model="fournisseur" :options="options" libre placeholder="Ex : COPHARMED, Laborex…" />
        </div>
        <p class="text-muted">Le stock ne change pas.</p>
        <p v-if="erreur" class="alert alert-error">{{ erreur }}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline" @click="$emit('fermer')">✖ Annuler</button>
          <button type="submit" class="btn btn-primary" :disabled="enCours || !fournisseur?.trim()">Enregistrer</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
// Renseigne ou corrige le fournisseur d'un ou plusieurs lots (onglets Inventaire et Par fournisseur)
import { onMounted, ref } from 'vue'
import http from '../../api/http'
import { toastSuccess } from '../../utils/notifications'
import SelectSearch from '../SelectSearch.vue'

const props = defineProps({
  cliniqueId: { type: Number, required: true },
  lots: { type: Array, required: true }, // [{ id, produit, lot, fournisseur }]
})
const emit = defineEmits(['fermer', 'enregistre'])

const fournisseur = ref(props.lots.length === 1 ? (props.lots[0].fournisseur ?? '') : '')
const options = ref([])
const erreur = ref('')
const enCours = ref(false)

onMounted(async () => {
  try {
    const { data } = await http.get('/fournisseurs', { params: { cliniqueId: props.cliniqueId } })
    options.value = (data ?? []).map((f) => ({ value: f.libelle, label: f.libelle }))
  } catch {
    options.value = [] // la saisie libre reste possible
  }
})

async function enregistrer() {
  const nom = fournisseur.value?.trim()
  if (!nom || enCours.value) return
  enCours.value = true
  erreur.value = ''
  try {
    const { data } = await http.post('/pharmacie/lots/fournisseur', {
      cliniqueId: props.cliniqueId,
      lotIds: props.lots.map((l) => l.id),
      fournisseur: nom,
    })
    // Nouveau nom : ajouté à la liste des fournisseurs (facultatif, comme à l'entrée de stock)
    if (!options.value.some((o) => o.value === nom)) {
      await http.post('/fournisseurs', { cliniqueId: props.cliniqueId, libelle: nom }).catch(() => {})
    }
    toastSuccess(`Fournisseur enregistré pour ${data.modifies} lot(s).`)
    emit('enregistre', { ids: props.lots.map((l) => l.id), fournisseur: nom })
  } catch (e) {
    erreur.value = e.response?.data?.message || 'Enregistrement impossible.'
  } finally {
    enCours.value = false
  }
}
</script>
