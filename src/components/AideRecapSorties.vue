<!--
  Fenêtre « ❓ Comprendre le tableau » du récapitulatif des sorties
  (Pharmacie → Stocks → Mouvements). Les explications suivent les calculs de
  recapSorties (pharmacie.service.ts) : à mettre à jour s'ils changent.
-->
<template>
  <div class="modal-backdrop" @click.self="$emit('fermer')" @keydown.esc="$emit('fermer')">
    <div class="modal fenetre-aide" role="dialog" aria-modal="true" aria-labelledby="titre-aide-recap">
      <h2 id="titre-aide-recap">❓ Comprendre le récapitulatif des sorties</h2>

      <div class="formule">
        🧮 <strong>{{ formule }}</strong>
        <p>
          Exemple : 100 (début) + 50 (entrées) − 30 (sorties) − 2 (inventaire) − 8 (autres) =
          <strong>110</strong> (stock actuel)
        </p>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Colonne</th><th>Explication</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in COLONNES" :key="c.nom">
              <td class="nom"><strong>{{ c.nom }}</strong></td>
              <td>{{ c.texte }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="produits">
        <strong>Produits affichés :</strong> seulement ceux qui ont eu une sortie ou un écart d'inventaire pendant la
        période. Un produit qui n'a eu que des entrées n'apparaît pas.
      </p>

      <div class="modal-actions">
        <button ref="boutonFermer" class="btn btn-outline" @click="$emit('fermer')">✖ Fermer</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'

defineProps({ formule: { type: String, required: true } })
defineEmits(['fermer'])

// Le focus dans la fenêtre permet de la fermer avec Échap
const boutonFermer = ref(null)
onMounted(() => boutonFermer.value?.focus({ preventScroll: true }))

// Même ordre que les colonnes du tableau
const COLONNES = [
  { nom: 'Produit', texte: "Nom du produit, avec la mention « Consommable » si c'en est un." },
  { nom: 'Unité', texte: 'Unité de vente du produit.' },
  {
    nom: 'Stock début',
    texte:
      'Stock juste avant la période, recalculé à partir du stock actuel. Si un stock a été changé sans mouvement ' +
      'enregistré (par exemple dans la fiche du médicament), ce changement est inclus ici.',
  },
  { nom: 'Entrées', texte: 'Quantités entrées en stock pendant la période.' },
  { nom: 'Délivré', texte: 'Quantités délivrées par la pharmacie pendant la période.' },
  { nom: 'Retiré', texte: 'Quantités retirées du stock pendant la période : périmés, casse, perte, retour, etc.' },
  { nom: 'Total sorti', texte: 'Délivré + Retiré.' },
  {
    nom: 'Nb sorties',
    texte:
      'Nombre de sorties enregistrées, et non la quantité. Une délivrance prise sur 2 lots peut compter pour 2.',
  },
  {
    nom: 'Écart inventaire',
    texte: "Corrections d'inventaire de la période, en + ou en −. Elles ne sont pas comptées dans les sorties.",
  },
  {
    nom: 'Autres mouvements',
    texte:
      'Mouvements enregistrés après la période. Si vous filtrez par utilisateur, ceux des autres utilisateurs ' +
      "depuis le début de la période s'y ajoutent.",
  },
  {
    nom: 'Stock actuel',
    texte: 'Stock au moment où vous consultez le tableau, et non à la fin de la période.',
  },
  {
    nom: 'Valeur (prix de vente)',
    texte: 'Total sorti × prix de vente actuel du produit. Elle est de 0 pour les consommables.',
  },
]
</script>

<style scoped>
.fenetre-aide {
  max-width: 820px;
}
.formule {
  margin-bottom: 14px;
  padding: 10px 14px;
  font-size: 13.5px;
  line-height: 1.5;
  background: var(--primary-light);
  border-left: 3px solid var(--primary);
  border-radius: var(--radius);
}
.formule p {
  margin: 6px 0 0;
}
.nom {
  white-space: nowrap;
}
.fenetre-aide td {
  line-height: 1.45;
  vertical-align: top;
}
.produits {
  margin: 14px 0 0;
  font-size: 13.5px;
  line-height: 1.5;
}
@media (max-width: 600px) {
  .nom {
    white-space: normal;
  }
}
</style>
