<template>
  <!--
    Période des onglets « Historique » : date de début, date de fin et raccourcis.
    S'insère directement dans une barre de filtres (.toolbar).
  -->
  <div class="champ-filtre">
    <span class="champ-libelle">{{ libelleDebut }}</span>
    <DateSaisie
      :model-value="debut"
      class="search-input"
      style="max-width: 160px"
      @update:model-value="changerDebut"
    />
  </div>
  <div class="champ-filtre">
    <span class="champ-libelle">{{ libelleFin }}</span>
    <DateSaisie
      :model-value="fin"
      class="search-input"
      style="max-width: 160px"
      @update:model-value="changerFin"
    />
  </div>
  <div class="raccourcis">
    <button
      type="button"
      class="btn btn-sm"
      :class="estAujourdhui ? 'btn-primary' : 'btn-outline'"
      title="Données du jour"
      @click="maj(jourLocal(), jourLocal())"
    >
      Aujourd'hui
    </button>
    <button
      type="button"
      class="btn btn-outline btn-sm"
      title="Du 1er du mois à aujourd'hui"
      @click="maj(premierDuMois(), jourLocal())"
    >
      Ce mois
    </button>
    <button
      v-if="avecTout"
      type="button"
      class="btn btn-sm"
      :class="!debut && !fin ? 'btn-primary' : 'btn-outline'"
      title="Toutes les dates"
      @click="maj('', '')"
    >
      Tout
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import DateSaisie from './DateSaisie.vue'
import { jourLocal, premierDuMois } from '../utils/dates'

const props = defineProps({
  debut: { type: String, default: '' }, // AAAA-MM-JJ
  fin: { type: String, default: '' }, // AAAA-MM-JJ
  libelleDebut: { type: String, default: 'Date début' },
  libelleFin: { type: String, default: 'Date fin' },
  /** Bouton « Tout » : aucune limite de date (dossier d'un patient) */
  avecTout: { type: Boolean, default: false },
})
const emit = defineEmits(['update:debut', 'update:fin', 'change'])

const estAujourdhui = computed(() => props.debut === jourLocal() && props.fin === jourLocal())

function maj(debut, fin) {
  emit('update:debut', debut)
  emit('update:fin', fin)
  emit('change')
}

// Période toujours dans l'ordre : l'autre date suit si elle est dépassée
function changerDebut(v) {
  maj(v, v && props.fin && props.fin < v ? v : props.fin)
}
function changerFin(v) {
  maj(v && props.debut && props.debut > v ? v : props.debut, v)
}
</script>

<style scoped>
.raccourcis {
  display: flex;
  gap: 6px;
  align-self: flex-end;
  flex: none;
}
</style>
