<template>
  <div class="modal-backdrop">
    <div class="modal etq-modal">
      <h2>🏷️ Étiquettes — {{ apercu?.nom ?? '…' }}</h2>
      <p v-if="apresCreation" class="text-muted etq-note">
        Médicament enregistré. Vous pouvez imprimer ou enregistrer ses étiquettes maintenant,
        ou plus tard (bouton 🏷️ de la liste).
      </p>

      <div v-if="chargement" class="empty-state chargement">Chargement de l'aperçu…</div>
      <div v-else-if="erreur" class="alert alert-error">{{ erreur }}</div>
      <template v-else-if="apercu">
        <div class="etq-barre">
          <div class="field">
            <label>Nombre d'étiquettes</label>
            <input v-model.number="quantite" type="number" min="1" max="200" class="etq-qte" />
          </div>
          <div class="etq-info">
            Code <strong>{{ apercu.code }}</strong> · {{ rangees.length }} rangée(s) de 2 ·
            rouleau thermique <strong>adhésif 80 mm</strong>
          </div>
        </div>

        <!-- Aperçu : le rouleau tel qu'il sortira de l'imprimante -->
        <div class="etq-rouleau">
          <div v-for="(r, i) in rangeesAffichees" :key="i" class="etq-rangee">
            <div
              v-for="(pleine, c) in r"
              :key="c"
              class="etq-svg"
              :style="{ width: `${(apercu.largeurEtiquette / 8) * ZOOM}mm` }"
              v-html="pleine ? svgPleine : svgVide"
            ></div>
          </div>
          <div v-if="rangees.length > rangeesAffichees.length" class="etq-suite">
            … et {{ rangees.length - rangeesAffichees.length }} autre(s) rangée(s) identique(s)
          </div>
        </div>
        <p class="text-muted etq-note">
          Aperçu agrandi ({{ ZOOM }}×). Pointillés horizontaux : coupe automatique de
          l'imprimante. Trait vertical : à couper aux ciseaux.
        </p>
      </template>

      <div class="modal-actions etq-actions">
        <button type="button" class="btn btn-outline" @click="$emit('fermer')">
          {{ apresCreation ? 'Plus tard' : '✖ Fermer' }}
        </button>
        <span class="etq-espace"></span>
        <button
          type="button"
          class="btn btn-outline"
          :disabled="!apercu || !quantiteValide"
          title="Télécharger les étiquettes en image (dossier Téléchargements)"
          @click="enregistrerImage"
        >
          💾 Image PNG
        </button>
        <button
          type="button"
          class="btn btn-outline"
          :disabled="!apercu || !quantiteValide"
          title="Ouvre l'impression du navigateur : choisir « Enregistrer au format PDF »"
          @click="enregistrerPdf"
        >
          📄 PDF
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="!apercu || envoi || !quantiteValide"
          @click="imprimer"
        >
          {{ envoi ? 'Envoi…' : `🖨️ Imprimer ${quantiteValide ? quantite : ''} étiquette(s)` }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import Swal from 'sweetalert2'
import http from '../api/http'
import { toastError, toastSuccess } from '../utils/notifications'
import { ouvrirPdf, svgEtiquette, svgRouleau, telechargerPng } from '../utils/etiquettesSvg'

const props = defineProps({
  medicamentId: { type: Number, required: true },
  quantiteInitiale: { type: Number, default: 1 },
  apresCreation: { type: Boolean, default: false },
})
const emit = defineEmits(['fermer'])

const ZOOM = 1.5
const MAX_RANGEES_AFFICHEES = 10

const apercu = ref(null)
const chargement = ref(true)
const erreur = ref('')
const envoi = ref(false)
const quantite = ref(Math.min(Math.max(props.quantiteInitiale || 1, 1), 200))

const quantiteValide = computed(
  () => Number.isInteger(quantite.value) && quantite.value >= 1 && quantite.value <= 200,
)
const svgPleine = computed(() => (apercu.value ? svgEtiquette(apercu.value, true) : ''))
const svgVide = computed(() => (apercu.value ? svgEtiquette(apercu.value, false) : ''))

/** Rangées : [true, true], et [true, false] pour la dernière d'un nombre impair. */
const rangees = computed(() => {
  if (!quantiteValide.value) return []
  const n = quantite.value
  return Array.from({ length: Math.ceil(n / 2) }, (_, r) => [true, r * 2 + 1 < n])
})
const rangeesAffichees = computed(() => {
  const r = rangees.value
  if (r.length <= MAX_RANGEES_AFFICHEES) return r
  // On montre les premières et la dernière (qui peut n'avoir qu'une étiquette)
  return [...r.slice(0, MAX_RANGEES_AFFICHEES - 1), r[r.length - 1]]
})

onMounted(async () => {
  try {
    const { data } = await http.get(`/medicaments/${props.medicamentId}/etiquettes/apercu`)
    apercu.value = data
  } catch (e) {
    erreur.value = e.response?.data?.message || "Impossible de préparer l'aperçu."
  } finally {
    chargement.value = false
  }
})

/** Image PNG de toutes les étiquettes (avec repères de coupe), dans Téléchargements. */
async function enregistrerImage() {
  try {
    await telechargerPng(
      svgRouleau(apercu.value, quantite.value),
      `etiquettes-${apercu.value.code}-x${quantite.value}.png`,
    )
    toastSuccess('Image enregistrée dans le dossier Téléchargements.')
  } catch (e) {
    toastError(e.message || "Enregistrement de l'image impossible.")
  }
}

/** PDF via l'impression du navigateur (une rangée = une page 80 × 24 mm). */
async function enregistrerPdf() {
  const ok = ouvrirPdf(apercu.value, quantite.value, `Etiquettes ${apercu.value.code}`)
  if (!ok) {
    toastError("Le navigateur a bloqué la fenêtre : autorisez les fenêtres pop-up pour ce site.")
    return
  }
  Swal.fire({
    icon: 'info',
    title: 'Enregistrer en PDF',
    html:
      "Dans la fenêtre d'impression qui s'ouvre, choisissez l'imprimante " +
      '<strong>« Enregistrer au format PDF »</strong> (ou « Microsoft Print to PDF »), ' +
      'puis cliquez sur <strong>Enregistrer</strong>.',
    confirmButtonColor: '#0e7490',
  })
}

async function imprimer() {
  envoi.value = true
  try {
    const { data } = await http.post(`/medicaments/${props.medicamentId}/etiquettes`, {
      quantite: quantite.value,
    })
    if (data.ok) {
      toastSuccess(data.message)
      emit('fermer')
    } else toastError(data.message)
  } catch (e) {
    toastError(e.response?.data?.message || 'Impression des étiquettes impossible.')
  } finally {
    envoi.value = false
  }
}
</script>

<style scoped>
.etq-modal {
  max-width: 760px;
  width: 95vw;
}
.etq-note {
  font-size: 13px;
  margin: 6px 0 10px;
}
.etq-barre {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.etq-barre .field {
  margin-bottom: 0;
}
.etq-qte {
  width: 110px;
}
.etq-info {
  font-size: 13px;
  color: #475569;
  padding-bottom: 8px;
}
.etq-rouleau {
  background: #e2e8f0;
  padding: 14px;
  border-radius: 8px;
  max-height: 55vh;
  overflow: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.etq-rangee {
  display: flex;
  background: #fff;
  border-bottom: 2px dashed #94a3b8;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.15);
}
.etq-svg {
  flex-shrink: 0;
  line-height: 0;
}
.etq-svg :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.etq-svg + .etq-svg {
  border-left: 1px dashed #cbd5e1;
}
.etq-suite {
  font-size: 13px;
  color: #475569;
  padding: 10px;
}
.etq-actions {
  flex-wrap: wrap;
}
.etq-espace {
  flex: 1;
}
</style>
