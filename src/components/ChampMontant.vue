<!--
  Champ de saisie d'un montant en francs, avec séparateur de milliers affiché
  pendant la frappe (« 150 000 »). v-model = nombre entier (0 si vide).
  Seuls les chiffres sont acceptés ; le curseur reste à sa place quand les
  espaces sont ajoutés ou retirés.
    <ChampMontant v-model="salaire" @enter="enregistrer" />
-->
<template>
  <input
    ref="champ"
    :value="texte"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    class="champ-montant-milliers"
    @input="saisir"
    @focus="selectionnerSiZero"
    @keyup.enter="emit('enter')"
  />
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'

const props = defineProps({
  modelValue: { type: [Number, String, null], default: null },
})
const emit = defineEmits(['update:modelValue', 'enter'])
const champ = ref(null)

/** Espace insécable fin, comme toLocaleString('fr-FR'), remplacé par une espace simple (copier-coller, Excel). */
const formater = (n) => (n === null || n === undefined || n === '' ? '' : Math.round(Number(n) || 0).toLocaleString('fr-FR').replace(/\s/g, ' '))
const texte = computed(() => formater(props.modelValue))

function saisir(e) {
  const el = e.target
  const brut = el.value
  // Nombre de chiffres avant le curseur : sert à replacer le curseur après reformatage
  const chiffresAvant = brut.slice(0, el.selectionStart ?? brut.length).replace(/\D/g, '').length
  const chiffres = brut.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15)
  const valeur = chiffres ? Number(chiffres) : 0
  const affiche = chiffres ? formater(valeur) : ''
  el.value = affiche
  emit('update:modelValue', valeur)
  nextTick(() => {
    let pos = 0
    let vus = 0
    while (pos < affiche.length && vus < chiffresAvant) {
      if (/\d/.test(affiche[pos])) vus++
      pos++
    }
    el.setSelectionRange(pos, pos)
  })
}

/** Un 0 est sélectionné à l'entrée dans le champ : la frappe le remplace directement. */
function selectionnerSiZero(e) {
  if (!Number(props.modelValue)) e.target.select()
}

defineExpose({ focus: () => champ.value?.focus() })
</script>

<style scoped>
.champ-montant-milliers {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
