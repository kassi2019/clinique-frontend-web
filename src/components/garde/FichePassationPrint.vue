<template>
  <!-- Fiche de stock de passation de garde (A4) — visible seulement à l'impression -->
  <Teleport to="body">
    <div v-if="fiche" id="garde-print">
      <div class="gp-a4">
        <div v-if="fiche.duplicata" class="gp-duplicata">DUPLICATA</div>
        <h2 class="gp-clinique">{{ cliniqueNom }}</h2>
        <h2>FICHE DE STOCK — PASSATION DE GARDE PHARMACIE</h2>
        <p class="gp-sous-titre">
          Garde n° {{ fiche.id }} — photo du stock à la clôture du {{ dateHeure(fiche.clotureLe) }}
        </p>

        <table class="gp-entete">
          <tbody>
            <tr>
              <td>
                Équipe sortante : <strong>{{ fiche.titulaire }}</strong>
                <br />Garde du {{ dateHeure(fiche.debut) }} au {{ dateHeure(fiche.clotureLe) }}
              </td>
              <td>
                Équipe entrante : <strong>{{ entrantAffiche || '……………………………………' }}</strong>
                <br />
                <template v-if="fiche.duplicata">Passation validée le {{ dateHeure(fiche.repriseLe) }}</template>
                <template v-else>Imprimée le {{ dateHeure(new Date()) }}</template>
              </td>
            </tr>
            <tr v-if="fiche.clotureMode === 'AUTOMATIQUE'">
              <td colspan="2" class="gp-alerte">
                ⚠ CLÔTURE NON FAITE par {{ fiche.titulaire }} — clôture automatique à la connexion de
                {{ fiche.cloturePar }}
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Récapitulatif de la garde (contrôle de caisse) -->
        <table v-if="fiche.recap" class="gp-recap">
          <tbody>
            <tr>
              <td>Ventes : <strong>{{ fiche.recap.ventes.nombre }}</strong> — {{ f(fiche.recap.ventes.montantTotal) }}</td>
              <td>Comptant : <strong>{{ f(fiche.recap.ventes.comptant) }}</strong></td>
              <td>Crédit : <strong>{{ f(fiche.recap.ventes.credit) }}</strong> · Cas social : <strong>{{ f(fiche.recap.ventes.casSocial) }}</strong></td>
            </tr>
            <tr>
              <td>
                Recettes encaissées : <strong>{{ f(fiche.recap.recettes.total) }}</strong>
                <span v-if="fiche.recap.recettes.dontCreditsRegles"> (dont crédits réglés {{ f(fiche.recap.recettes.dontCreditsRegles) }})</span>
              </td>
              <td colspan="2">
                <span v-for="(m, mode) in fiche.recap.recettes.parMode" :key="mode" class="gp-mode">
                  {{ libelleMode(mode) }} : <strong>{{ f(m) }}</strong>
                </span>
                <span v-if="!Object.keys(fiche.recap.recettes.parMode).length">Aucun encaissement</span>
              </td>
            </tr>
            <tr>
              <td>Unités dispensées : <strong>{{ fiche.recap.stock.sortiesDispensees }}</strong></td>
              <td>Retraits : <strong>{{ fiche.recap.stock.retraits }}</strong> · Entrées : <strong>{{ fiche.recap.stock.entrees }}</strong></td>
              <td>
                Ajust. inventaire : <strong>{{ signe(fiche.recap.stock.ajustementsInventaire) }}</strong>
                · Annulations : <strong>{{ fiche.recap.annulations.nombre }}</strong> ({{ f(fiche.recap.annulations.montant) }})
              </td>
            </tr>
          </tbody>
        </table>

        <table class="gp-lignes">
          <thead>
            <tr>
              <th class="etat-nombre">N°</th>
              <th>Médicament (forme / dosage)</th>
              <th>Lot</th>
              <th>Péremption</th>
              <th>Stock système</th>
              <th>Stock vérifié</th>
              <th>Écart</th>
              <th>Observation</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in fiche.lignes" :key="l.id" :class="{ 'gp-ecart': fiche.duplicata && l.ecart !== 0 }">
              <td class="etat-nombre">{{ l.ordre }}</td>
              <td>
                <strong>{{ l.medicament }}</strong>
                <span v-if="l.forme || l.dosage" class="gp-forme"> — {{ [l.forme, l.dosage].filter(Boolean).join(' / ') }}</span>
              </td>
              <td>{{ l.numeroLot || 'Sans lot' }}</td>
              <td :class="{ 'gp-cellule-perimee': perime(l) }">
                {{ l.datePeremption ? date(l.datePeremption) : '—' }}
                <span v-if="perime(l)" class="gp-perime">PÉRIMÉ</span>
              </td>
              <td class="gp-num">{{ l.stockSysteme }}</td>
              <td class="gp-num">{{ fiche.duplicata ? (l.stockVerifie ?? '✓') : '' }}</td>
              <td class="gp-num">{{ fiche.duplicata && l.stockVerifie !== null ? signe(l.ecart) : '' }}</td>
              <td>{{ fiche.duplicata ? l.observation || '' : '' }}</td>
            </tr>
            <tr v-if="!fiche.lignes.length">
              <td colspan="8" class="gp-vide">Aucun produit en stock à la clôture.</td>
            </tr>
          </tbody>
        </table>
        <p v-if="fiche.duplicata" class="gp-note">
          ✓ = conforme (aucun écart déclaré). Écarts déclarés : {{ fiche.nbEcarts }}.
        </p>

        <div class="gp-signatures">
          <div>
            Équipe sortante
            <span>{{ fiche.titulaire }}</span>
            <span class="gp-ligne-sign">Signature</span>
          </div>
          <div>
            Équipe entrante
            <span>{{ entrantAffiche || ' ' }}</span>
            <span class="gp-ligne-sign">Signature</span>
          </div>
        </div>
        <p class="gp-pied">
          La passation ne modifie pas le stock : tout ajustement est décidé par l'administrateur (onglet Inventaire).
          <template v-if="fiche.duplicata"> — Duplicata imprimé le {{ dateHeure(new Date()) }}</template>
        </p>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'
import { montantDevise } from '../../utils/etats'

const props = defineProps({
  fiche: { type: Object, default: null },
  cliniqueNom: { type: String, default: '' },
  // Nom de l'équipe entrante pour une fiche originale (avant validation)
  entrant: { type: String, default: '' },
})

const entrantAffiche = computed(() => (props.fiche?.duplicata ? props.fiche.reprisePar : props.entrant))

const MODES = { ESPECES: 'Espèces', MOBILE_MONEY: 'Mobile Money', CARTE: 'Carte' }
const libelleMode = (m) => MODES[m] || m
const f = montantDevise
const signe = (v) => (v > 0 ? `+${v}` : `${v ?? 0}`)
const date = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC' })
const dateHeure = (d) =>
  d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—'
const perime = (l) =>
  l.datePeremption && new Date(l.datePeremption).getTime() < new Date(props.fiche.clotureLe).getTime()
</script>

<style>
@media screen {
  #garde-print {
    display: none;
  }
}
.gp-a4 {
  position: relative;
  background: #fff;
  color: #111;
  padding: 10px 14px;
  font-size: 10.5px;
  font-family: Arial, Helvetica, sans-serif;
}
.gp-a4 h2 {
  font-size: 14px;
  text-align: center;
  margin: 0 0 3px;
}
.gp-a4 .gp-clinique {
  font-size: 16px;
  font-weight: 800;
  text-transform: uppercase;
  border-bottom: 1.2px solid #111;
  padding-bottom: 6px;
  margin-bottom: 8px;
}
.gp-duplicata {
  position: absolute;
  top: 6px;
  right: 12px;
  border: 2px solid #b91c1c;
  color: #b91c1c;
  font-weight: 800;
  font-size: 15px;
  padding: 2px 10px;
  letter-spacing: 2px;
}
.gp-sous-titre {
  text-align: center;
  font-size: 10.5px;
  color: #444;
  margin: 0 0 8px;
}
.gp-a4 table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 8px;
}
.gp-a4 td,
.gp-a4 th {
  border: 1px solid #555;
  padding: 3px 5px;
  vertical-align: top;
}
.gp-a4 th {
  background: #e5e7eb;
  font-size: 10px;
  text-align: left;
}
.gp-a4 thead {
  display: table-header-group;
}
.gp-a4 tr {
  page-break-inside: avoid;
}
.gp-entete td {
  width: 50%;
}
.gp-alerte {
  color: #b91c1c;
  font-weight: 700;
  text-align: center;
}
.gp-recap td {
  width: 33%;
  font-size: 10px;
}
.gp-mode {
  margin-right: 10px;
}
.gp-lignes th:nth-child(5),
.gp-lignes th:nth-child(6),
.gp-lignes th:nth-child(7) {
  width: 52px;
  text-align: center;
}
.gp-lignes th:nth-child(8) {
  width: 22%;
}
/* Couleurs par colonne (imprimées telles quelles, même sans « graphiques d'arrière-plan ») */
.gp-a4,
.gp-a4 * {
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.gp-lignes th {
  color: #fff !important;
  border-color: #333;
}
.gp-lignes th:nth-child(1),
.gp-lignes th:nth-child(2) {
  background: #0f766e !important;
}
.gp-lignes th:nth-child(3) {
  background: #1d4ed8 !important;
}
.gp-lignes td:nth-child(3) {
  background: #eff6ff;
}
.gp-lignes th:nth-child(4) {
  background: #7c3aed !important;
}
.gp-lignes td:nth-child(4) {
  background: #f5f3ff;
}
.gp-lignes th:nth-child(5) {
  background: #0369a1 !important;
}
.gp-lignes td:nth-child(5) {
  background: #e0f2fe;
  font-weight: 700;
}
.gp-lignes th:nth-child(6) {
  background: #15803d !important;
}
.gp-lignes td:nth-child(6) {
  background: #dcfce7;
}
.gp-lignes th:nth-child(7) {
  background: #c2410c !important;
}
.gp-lignes td:nth-child(7) {
  background: #ffedd5;
  font-weight: 700;
}
.gp-lignes th:nth-child(8) {
  background: #475569 !important;
}
.gp-lignes td:nth-child(8) {
  background: #f8fafc;
}
.gp-lignes tbody tr:nth-child(even) td:nth-child(1),
.gp-lignes tbody tr:nth-child(even) td:nth-child(2) {
  background: #f0fdfa;
}
.gp-lignes td.gp-cellule-perimee {
  background: #fee2e2;
}
.gp-num {
  text-align: center;
}
.gp-forme {
  color: #444;
}
.gp-perime {
  display: inline-block;
  margin-left: 4px;
  font-size: 8.5px;
  font-weight: 800;
  color: #b91c1c;
}
/* Ligne avec écart (duplicata) : surlignée sur toute la largeur */
.gp-lignes tr.gp-ecart td {
  background: #fde68a !important;
}
.gp-vide {
  text-align: center;
  color: #666;
}
.gp-note {
  font-size: 10px;
  margin: 0 0 6px;
}
.gp-signatures {
  display: flex;
  gap: 24px;
  margin-top: 14px;
  page-break-inside: avoid;
}
.gp-signatures > div {
  flex: 1;
  border: 1px solid #555;
  /* espace de signature en padding : la règle d'impression globale force height/min-height */
  padding: 6px 8px 58px;
  font-weight: 700;
  display: flex;
  flex-direction: column;
}
.gp-signatures span {
  font-weight: 400;
  margin-top: 3px;
}
.gp-signatures .gp-ligne-sign {
  font-size: 9.5px;
  color: #666;
}
.gp-pied {
  margin-top: 8px;
  font-size: 9px;
  color: #555;
  text-align: right;
}
</style>
