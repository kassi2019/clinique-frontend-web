<template>
  <div>
    <h1 class="page-title">Paramètres</h1>
    <p class="page-subtitle">
      Personnalisation de l'application — notamment l'image affichée sur la page de connexion.
    </p>

    <div class="card">
      <div class="field clinique-field">
        <label>Clinique</label>
        <SelectSearch
          v-model="cliniqueId"
          :options="optionsCliniques"
          placeholder="— Choisir —"
          @change="loadParametre"
        />
      </div>

      <div class="parametre-grid">
        <!-- Aperçu -->
        <div>
          <div class="apercu-label">Aperçu de la page de connexion</div>
          <div class="apercu" :class="{ 'no-image': !previewImage }">
            <div class="apercu-overlay"></div>
            <div class="apercu-texte">
              <strong>{{ cliniqueCourante?.nom || 'Gestion Clinique' }}</strong>
              <span>Application intégrée de gestion</span>
            </div>
          </div>
          <p v-if="!previewImage" class="text-muted apercu-note">
            Aucune image paramétrée — le visuel par défaut est affiché.
          </p>
        </div>

        <!-- Contrôles -->
        <div>
          <p v-if="message" class="alert" :class="messageOk ? 'alert-success' : 'alert-error'">
            {{ message }}
          </p>

          <div class="field">
            <label>Image de connexion (JPG ou PNG)</label>
            <input
              type="file"
              accept="image/png, image/jpeg"
              @change="onFileChoisi"
            />
            <small class="text-muted">
              Format paysage, minimum <strong>1920 px de large</strong> pour un
              rendu net sur les grands écrans (ex. 1920 × 1280). Les images trop
              grandes sont redimensionnées automatiquement avec une compression
              légère.
            </small>
          </div>

          <div class="modal-actions" style="justify-content: flex-start">
            <button class="btn btn-primary" :disabled="saving || !imageChoisie" @click="save">
              {{ saving ? 'Enregistrement…' : 'Enregistrer l\'image' }}
            </button>
            <button
              v-if="imageEnBase"
              class="btn btn-outline"
              :disabled="saving"
              @click="resetImage"
            >
              Revenir au visuel par défaut
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ============ Page de garde du rapport SIG ============ -->
    <div class="card imprimante-card">
      <div class="card-header">
        <h2>📄 Page de garde du rapport mensuel SIG</h2>
      </div>
      <p v-if="sigMessage" class="alert" :class="sigMessageOk ? 'alert-success' : 'alert-error'">
        {{ sigMessage }}
      </p>

      <div class="form-row">
        <div class="field">
          <label>Logo en haut à gauche (armoiries — PNG ou JPG)</label>
          <div v-if="logoGauchePreview" class="logo-apercu">
            <img :src="logoGauchePreview" alt="Logo gauche" />
            <button type="button" class="btn btn-outline btn-sm" @click="retirerLogo('gauche')">Retirer</button>
          </div>
          <input type="file" accept="image/png, image/jpeg" @change="(e) => onLogoChoisi(e, 'gauche')" />
        </div>
        <div class="field">
          <label>Emblème au centre (entre DIIS et SIG — PNG ou JPG)</label>
          <div v-if="logoCentrePreview" class="logo-apercu">
            <img :src="logoCentrePreview" alt="Logo centre" />
            <button type="button" class="btn btn-outline btn-sm" @click="retirerLogo('centre')">Retirer</button>
          </div>
          <input type="file" accept="image/png, image/jpeg" @change="(e) => onLogoChoisi(e, 'centre')" />
        </div>
        <div class="field">
          <label>Logo en haut à droite (PNG ou JPG)</label>
          <div v-if="logoDroitPreview" class="logo-apercu">
            <img :src="logoDroitPreview" alt="Logo droit" />
            <button type="button" class="btn btn-outline btn-sm" @click="retirerLogo('droit')">Retirer</button>
          </div>
          <input type="file" accept="image/png, image/jpeg" @change="(e) => onLogoChoisi(e, 'droit')" />
        </div>
        <div class="field">
          <label>Lettre de version du rapport</label>
          <select v-model="sigVersionChoisie">
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
          </select>
          <small class="text-muted">
            Affiche la lettre « A » à droite de l'en-tête du rapport, comme le
            formulaire officiel (ex. « SIG A »).
          </small>
        </div>
      </div>

      <div class="modal-actions" style="justify-content: flex-start">
        <button class="btn btn-primary" :disabled="sigSaving" @click="saveSig">
          {{ sigSaving ? 'Enregistrement…' : 'Enregistrer la page de garde' }}
        </button>
      </div>
    </div>

    <!-- ============ Imprimantes par poste ============ -->
    <div class="card imprimante-card">
      <div class="card-header">
        <h2>🖨️ Imprimantes par poste</h2>
        <div class="actions">
          <button class="btn btn-outline btn-sm" :disabled="testEnCours" @click="testerImprimante">
            {{ testEnCours ? 'Test en cours…' : 'Tester cette imprimante' }}
          </button>
        </div>
      </div>

      <div class="field">
        <label>Imprimante à paramétrer</label>
        <SelectSearch
          v-model="posteActif"
          :options="optionsPostes"
          placeholder="— Choisir un poste —"
        />
      </div>

      <p v-if="imprimanteMsg" class="alert" :class="imprimanteOk ? 'alert-success' : 'alert-error'">
        {{ imprimanteMsg }}
      </p>

      <div class="form-row">
        <div class="field">
          <label>Type</label>
          <select v-model="configImp.type">
            <option v-if="posteActif === 'ETIQUETTE'" value="MEME_PHARMACIE">
              Même imprimante que la pharmacie
            </option>
            <option value="WINDOWS">WINDOWS (USB partagée)</option>
            <option value="NETWORK">NETWORK (Ethernet/WiFi)</option>
            <option value="AGENT">AGENT (site en ligne — agent local à la clinique)</option>
            <option v-if="posteActif !== 'ETIQUETTE'" value="BLUETOOTH">BLUETOOTH (via navigateur)</option>
            <option value="NONE">NONE (pas d'imprimante)</option>
          </select>
        </div>
        <div v-if="configImp.type === 'NETWORK'" class="field">
          <label>Adresse IP</label>
          <input v-model.trim="configImp.ip" placeholder="192.168.1.100" />
        </div>
        <div v-if="configImp.type === 'NETWORK'" class="field">
          <label>Port</label>
          <input v-model.number="configImp.port" type="number" placeholder="9100" />
        </div>
        <div v-if="configImp.type === 'WINDOWS' || configImp.type === 'AGENT'" class="field">
          <label>Nom de l'imprimante (Windows)</label>
          <input v-model.trim="configImp.nom" placeholder="POS-80C (copy 2)" />
        </div>
        <div v-if="configImp.type === 'WINDOWS' || configImp.type === 'AGENT'" class="field">
          <label>Nom du partage (impression brute fidèle)</label>
          <input v-model.trim="configImp.partage" placeholder="RECU" />
        </div>
        <div v-if="posteActif !== 'ETIQUETTE'" class="field">
          <label>Largeur papier (caractères)</label>
          <select v-model.number="configImp.largeur">
            <option :value="32">32 (58 mm)</option>
            <option :value="42">42 (80 mm)</option>
            <option :value="48">48 (80 mm)</option>
          </select>
        </div>
        <div v-if="posteActif !== 'ETIQUETTE'" class="field">
          <label>Impression automatique</label>
          <select v-model="configImp.autoPrint">
            <option :value="true">Oui (après chaque document)</option>
            <option :value="false">Non (impression manuelle)</option>
          </select>
        </div>
      </div>

      <p v-if="posteActif === 'ETIQUETTE' && configImp.type === 'MEME_PHARMACIE'" class="text-muted fmt-aide">
        Les étiquettes sortent sur l'« Imprimante des reçus (pharmacie) ». Si vous avez une imprimante
        réservée aux étiquettes, choisissez son type (WINDOWS, NETWORK ou AGENT) et renseignez-la ici.
      </p>
      <p v-if="posteActif === 'ETIQUETTE' && configImp.type === 'AGENT'" class="text-muted fmt-aide">
        Dans « Agents d'impression » ci-dessous, cochez <strong>ETIQUETTE</strong> sur le PC où cette
        imprimante est branchée.
      </p>

      <!-- Format des étiquettes code-barres -->
      <div v-if="posteActif === 'ETIQUETTE' && fmt" class="fmt-etq">
        <h3>🏷️ Format des étiquettes code-barres</h3>
        <p class="text-muted fmt-aide">
          Choisissez un modèle proche de votre rouleau autocollant puis ajustez les mesures.
          L'aperçu se met à jour : c'est exactement ce qui sera imprimé.
        </p>

        <div class="form-row">
          <div class="field">
            <label>Modèle</label>
            <select :value="modeleActuel" @change="appliquerModele($event.target.value)">
              <option v-for="m in MODELES_ETIQUETTES" :key="m.id" :value="m.id">{{ m.libelle }}</option>
              <option value="PERSO" disabled>Personnalisé</option>
            </select>
          </div>
          <div class="field">
            <label>Largeur du rouleau</label>
            <select v-model.number="fmt.rouleau">
              <option :value="80">80 mm</option>
              <option :value="58">58 mm</option>
            </select>
          </div>
          <div class="field">
            <label>Type de rouleau</label>
            <select v-model="fmt.type">
              <option value="CONTINU">Continu (une seule bande)</option>
              <option value="PREDECOUPE">Prédécoupé (étiquettes séparées)</option>
            </select>
          </div>
          <div class="field">
            <label>Étiquettes par rangée</label>
            <select v-model.number="fmt.parRangee">
              <option :value="1">1</option>
              <option :value="2">2</option>
              <option :value="3">3</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="field">
            <label>Largeur d'une étiquette (mm)</label>
            <input v-model.number="fmt.largeur" type="number" min="10" :max="fmt.rouleau" step="0.5" />
          </div>
          <div class="field">
            <label>Hauteur d'une étiquette (mm)</label>
            <input v-model.number="fmt.hauteur" type="number" min="10" max="100" step="0.5" />
          </div>
          <div v-if="fmt.type === 'PREDECOUPE'" class="field">
            <label>Espace entre 2 rangées (mm)</label>
            <input v-model.number="fmt.espace" type="number" min="0" max="20" step="0.5" />
          </div>
          <div v-if="fmt.parRangee > 1" class="field">
            <label>Écart entre 2 étiquettes côte à côte (mm)</label>
            <input v-model.number="fmt.ecartColonnes" type="number" min="0" max="20" step="0.5" />
          </div>
        </div>
        <div class="form-row">
          <div class="field">
            <label>Coupe du papier</label>
            <select v-model="fmt.coupe">
              <option v-if="fmt.type === 'CONTINU'" value="RANGEE">Après chaque rangée</option>
              <option value="FIN">Une seule fois, à la fin</option>
              <option value="AUCUNE">Jamais (je déchire moi-même)</option>
            </select>
          </div>
          <div v-if="fmt.type === 'CONTINU' && fmt.coupe === 'RANGEE'" class="field">
            <label>Blanc ajouté par la coupe (mm)</label>
            <input v-model.number="fmt.margeCoupe" type="number" min="0" max="30" step="0.5" />
          </div>
          <div class="field">
            <label>Décalage horizontal (mm, + = droite)</label>
            <input v-model.number="fmt.decalageX" type="number" min="-20" max="20" step="0.5" />
          </div>
          <div v-if="fmt.type === 'PREDECOUPE'" class="field">
            <label>Avance avant la 1re rangée (mm)</label>
            <input v-model.number="fmt.avanceDebut" type="number" min="0" max="50" step="0.5" />
          </div>
        </div>

        <div class="form-row">
          <div class="field">
            <label>Police d'écriture</label>
            <select v-model="fmt.police">
              <option value="CONSOLAS">Consolas (largeur fixe)</option>
              <option value="ARIAL">Arial</option>
              <option value="ARIAL_ETROITE">Arial étroite (noms longs)</option>
              <option value="COURIER">Courier New</option>
              <option value="TAHOMA">Tahoma (lisible en petit)</option>
            </select>
          </div>
          <div class="field">
            <label>Gras</label>
            <select v-model="fmt.gras">
              <option :value="true">Oui (conseillé sur papier thermique)</option>
              <option :value="false">Non</option>
            </select>
          </div>
          <div class="field">
            <label>Taille du nom</label>
            <select v-model="fmt.tailleNom">
              <option value="AUTO">Auto (selon la place)</option>
              <option value="PETITE">Petite</option>
              <option value="NORMALE">Normale</option>
              <option value="GRANDE">Grande</option>
            </select>
          </div>
          <div class="field">
            <label>Taille du code (sous les barres)</label>
            <select v-model="fmt.tailleCode">
              <option value="AUTO">Auto (selon la place)</option>
              <option value="PETITE">Petite</option>
              <option value="NORMALE">Normale</option>
              <option value="MASQUE">Masqué</option>
            </select>
          </div>
          <div class="field">
            <label>Taille du prix</label>
            <select v-model="fmt.taillePrix">
              <option value="AUTO">Auto (le plus grand possible)</option>
              <option value="NORMALE">Normale</option>
              <option value="GRANDE">Grande</option>
              <option value="TRES_GRANDE">Très grande</option>
            </select>
          </div>
        </div>

        <div v-if="erreurFormat" class="alert alert-error">{{ erreurFormat }}</div>
        <template v-else-if="apercuFormat">
          <div v-for="a in apercuFormat.avertissements" :key="a" class="alert alert-warning fmt-avert">
            ⚠️ {{ a }}
          </div>
          <div class="fmt-apercu">
            <RouleauEtiquettes :a="apercuFormat" :quantite="apercuFormat.format.parRangee * 2" :zoom="1.5" />
          </div>
        </template>

        <details class="fmt-reglage">
          <summary>Comment régler avec l'étiquette de test ?</summary>
          <ol>
            <li>Enregistrez, puis cliquez sur « Imprimer une étiquette de test » (une rangée d'exemple).</li>
            <li>
              <strong>Rouleau continu coupé à chaque rangée :</strong> si la rangée est plus haute que
              prévu, mesurez le blanc en haut de l'étiquette et saisissez-le dans « Blanc ajouté par la coupe ».
            </li>
            <li>
              <strong>Texte décalé à gauche ou à droite :</strong> corrigez avec « Décalage horizontal ».
            </li>
            <li>
              <strong>Rouleau prédécoupé :</strong> placez le début d'une étiquette sous la tête avant
              d'imprimer ; si l'impression commence trop haut, augmentez « Avance avant la 1re rangée ».
              Si elle glisse peu à peu, ajustez la hauteur ou l'espace de 0,5 mm.
            </li>
            <li>Scannez le code-barres imprimé à la pharmacie pour vérifier qu'il est lu.</li>
          </ol>
        </details>
      </div>

      <div class="modal-actions" style="justify-content: flex-start">
        <button
          v-if="posteActif === 'ETIQUETTE' && fmt"
          class="btn btn-outline"
          :disabled="savingConfig || testEtiquetteEnCours || !!erreurFormat"
          @click="testerEtiquette"
        >
          {{ testEtiquetteEnCours ? 'Impression…' : '🏷️ Enregistrer et imprimer une étiquette de test' }}
        </button>
        <button class="btn btn-primary" :disabled="savingConfig" @click="sauvegarderConfig">
          {{ savingConfig ? 'Enregistrement…' : 'Enregistrer la configuration' }}
        </button>
      </div>

      <div v-if="imprimantesWindows.length" class="printers-list">
        <h3>Imprimantes installées sur le serveur</h3>
        <div class="printers-chips">
          <span v-for="p in imprimantesWindows" :key="p" class="badge badge-muted printer-chip">{{ p }}</span>
        </div>
      </div>
    </div>

    <!-- ============ Agents d'impression (PC de la clinique) ============ -->
    <div class="card imprimante-card">
      <div class="card-header">
        <h2>🖥️ Agents d'impression</h2>
        <div class="actions">
          <button class="btn btn-outline btn-sm" :disabled="chargementAgents" @click="chargerAgents">
            {{ chargementAgents ? 'Actualisation…' : 'Actualiser' }}
          </button>
        </div>
      </div>
      <p class="text-muted agents-aide">
        Chaque PC où l'agent est installé apparaît ici. Cochez uniquement les postes dont
        l'imprimante est branchée sur ce PC : la modification est prise en compte par l'agent
        en moins d'une minute, sans réinstallation.
      </p>

      <p v-if="!agents.length" class="text-muted">
        {{ chargementAgents ? 'Chargement…' : "Aucun agent ne s'est encore signalé (agent à mettre à jour sur les PC)." }}
      </p>

      <div v-for="agent in agents" :key="agent.id" class="agent-ligne">
        <div class="agent-entete">
          <strong class="printer-chip">{{ agent.nom }}</strong>
          <span class="badge" :class="agentEnLigne(agent) ? 'badge-success' : 'badge-muted'">
            {{ agentEnLigne(agent) ? 'En ligne' : 'Hors ligne' }}
          </span>
          <span class="text-muted agent-contact">Dernier contact : {{ formatContact(agent.dernierContact) }}</span>
        </div>
        <div class="agent-postes">
          <label v-for="p in POSTES_AGENT" :key="p.value" class="agent-poste">
            <input v-model="agent.postes" type="checkbox" :value="p.value" />
            {{ p.label }}
          </label>
        </div>
        <div class="agent-actions">
          <button class="btn btn-primary btn-sm" :disabled="agentEnCours === agent.id" @click="enregistrerAgent(agent)">
            {{ agentEnCours === agent.id ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
          <button
            v-if="confirmSuppressionAgent !== agent.id"
            class="btn btn-outline btn-sm"
            @click="confirmSuppressionAgent = agent.id"
          >
            Retirer
          </button>
          <template v-else>
            <span class="text-muted">Retirer ce PC de la liste ?</span>
            <button class="btn btn-danger btn-sm" @click="supprimerAgent(agent)">Oui, retirer</button>
            <button class="btn btn-outline btn-sm" @click="confirmSuppressionAgent = null">Annuler</button>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import http from '../../api/http'
import { optimiserImage } from '../../utils/image'
import { toastError, toastSuccess } from '../../utils/notifications'
import SelectSearch from '../../components/SelectSearch.vue'
import RouleauEtiquettes from '../../components/RouleauEtiquettes.vue'

const cliniques = ref([])
const cliniqueId = ref(null)
const imageEnBase = ref(null)
const imageChoisie = ref(null)
const saving = ref(false)
const message = ref('')
const messageOk = ref(true)

// Imprimantes par poste (tickets, reçus caisse, reçus pharmacie, ordonnances)
const configsImprimantes = ref([])
const posteActif = ref('TICKET')
const configImp = reactive({})
const imprimanteMsg = ref('')
const imprimanteOk = ref(true)
const testEnCours = ref(false)
const savingConfig = ref(false)
const imprimantesWindows = ref([])

const optionsPostes = computed(() =>
  configsImprimantes.value.map((p) => ({ value: p.poste, label: p.libelle })),
)

function appliquerConfigPoste() {
  const ligne = configsImprimantes.value.find((p) => p.poste === posteActif.value)
  Object.keys(configImp).forEach((k) => delete configImp[k])
  Object.assign(configImp, ligne?.config ?? { type: 'WINDOWS', nom: '', partage: '', ip: '', port: 9100, largeur: 42, autoPrint: true })
  // Copie : les modifications ne touchent pas la configuration chargée tant qu'on n'enregistre pas
  if (configImp.formatEtiquette) configImp.formatEtiquette = { ...configImp.formatEtiquette }
  imprimanteMsg.value = ''
}

// ─── Format des étiquettes code-barres (poste ETIQUETTE) ───
const MODELES_ETIQUETTES = [
  { id: '80-2', libelle: '80 mm continu — 2 étiquettes 40 × 25 mm', f: { rouleau: 80, type: 'CONTINU', parRangee: 2, largeur: 40, hauteur: 25, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '80-1', libelle: '80 mm continu — 1 grande étiquette 80 × 30 mm', f: { rouleau: 80, type: 'CONTINU', parRangee: 1, largeur: 80, hauteur: 30, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '80-3', libelle: '80 mm continu — 3 petites étiquettes 26,5 × 20 mm', f: { rouleau: 80, type: 'CONTINU', parRangee: 3, largeur: 26.5, hauteur: 20, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '58-1', libelle: '58 mm continu — 1 étiquette 58 × 25 mm', f: { rouleau: 58, type: 'CONTINU', parRangee: 1, largeur: 58, hauteur: 25, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '58-2', libelle: '58 mm continu — 2 étiquettes 29 × 20 mm', f: { rouleau: 58, type: 'CONTINU', parRangee: 2, largeur: 29, hauteur: 20, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: 'P80-2', libelle: '80 mm prédécoupé — 2 étiquettes 38 × 30 mm', f: { rouleau: 80, type: 'PREDECOUPE', parRangee: 2, largeur: 38, hauteur: 30, ecartColonnes: 2, espace: 2, coupe: 'FIN' } },
  { id: 'P80-1', libelle: '80 mm prédécoupé — 1 étiquette 60 × 40 mm', f: { rouleau: 80, type: 'PREDECOUPE', parRangee: 1, largeur: 60, hauteur: 40, ecartColonnes: 0, espace: 2, coupe: 'FIN' } },
  { id: 'P58-1', libelle: '58 mm prédécoupé — 1 étiquette 50 × 30 mm', f: { rouleau: 58, type: 'PREDECOUPE', parRangee: 1, largeur: 50, hauteur: 30, ecartColonnes: 0, espace: 2, coupe: 'FIN' } },
]
const fmt = computed(() => configImp.formatEtiquette)
const modeleActuel = computed(() => {
  const f = fmt.value
  if (!f) return 'PERSO'
  const m = MODELES_ETIQUETTES.find((m) =>
    Object.entries(m.f).every(([k, v]) => k === 'coupe' || (k === 'espace' && f.type === 'CONTINU') || f[k] === v),
  )
  return m?.id ?? 'PERSO'
})
function appliquerModele(id) {
  const m = MODELES_ETIQUETTES.find((x) => x.id === id)
  if (m) Object.assign(configImp.formatEtiquette, { espace: 0, margeCoupe: 0, avanceDebut: 0 }, m.f)
}
// Valeurs cohérentes quand on change de type de rouleau
watch(
  () => fmt.value?.type,
  (type) => {
    if (!fmt.value) return
    if (type === 'PREDECOUPE' && fmt.value.coupe === 'RANGEE') fmt.value.coupe = 'FIN'
    if (type === 'PREDECOUPE' && !fmt.value.espace) fmt.value.espace = 2
  },
)

const apercuFormat = ref(null)
const erreurFormat = ref('')
let minuterieApercu = null
watch(
  () => (posteActif.value === 'ETIQUETTE' && fmt.value ? JSON.stringify(fmt.value) : null),
  (json) => {
    clearTimeout(minuterieApercu)
    if (!json) return
    minuterieApercu = setTimeout(async () => {
      try {
        const { data } = await http.post('/impression/etiquettes/apercu-format', { format: JSON.parse(json) })
        apercuFormat.value = data
        erreurFormat.value = ''
      } catch (e) {
        erreurFormat.value = e.response?.data?.message || "Aperçu impossible."
      }
    }, 300)
  },
  { immediate: true },
)

const testEtiquetteEnCours = ref(false)
async function testerEtiquette() {
  if (!(await sauvegarderConfig())) return
  testEtiquetteEnCours.value = true
  try {
    const { data } = await http.post('/impression/etiquettes/test', { cliniqueId: cliniqueId.value })
    if (data.ok) toastSuccess(data.message)
    else toastError(data.message)
  } catch (e) {
    toastError(e.response?.data?.message || "Impression de l'étiquette de test impossible.")
  } finally {
    testEtiquetteEnCours.value = false
  }
}

async function chargerConfigImprimante() {
  try {
    const { data } = await http.get('/impression/config', {
      params: { cliniqueId: cliniqueId.value },
    })
    configsImprimantes.value = data.printers ?? []
    appliquerConfigPoste()
  } catch {
    // config par défaut côté serveur
  }
}

async function testerImprimante() {
  testEnCours.value = true
  imprimanteMsg.value = ''
  try {
    const { data } = await http.post('/impression/test', {
      cliniqueId: cliniqueId.value,
      poste: posteActif.value,
    })
    imprimanteOk.value = data.ok
    imprimanteMsg.value = data.message + (data.debug ? ' — ' + data.debug : '')
  } catch (e) {
    imprimanteOk.value = false
    imprimanteMsg.value = `Erreur lors du test : ${e.response?.data?.message || e.message}`
  } finally {
    testEnCours.value = false
  }
}

async function sauvegarderConfig() {
  savingConfig.value = true
  try {
    const { formatEtiquette, ...config } = configImp
    await http.put('/impression/config', {
      cliniqueId: cliniqueId.value,
      poste: posteActif.value,
      ...config,
      // Le format des étiquettes ne concerne que l'imprimante des étiquettes
      ...(posteActif.value === 'ETIQUETTE' ? { formatEtiquette } : {}),
    })
    toastSuccess('Configuration enregistrée — appliquée immédiatement.')
    await chargerConfigImprimante()
    return true
  } catch (e) {
    toastError(e.response?.data?.message || e.message)
    return false
  } finally {
    savingConfig.value = false
  }
}

// Agents d'impression : postes imprimés par chaque PC de la clinique
const POSTES_AGENT = [
  { value: 'TICKET', label: 'TICKET (ticket de passage)' },
  { value: 'RECU', label: 'RECU (reçu de caisse)' },
  { value: 'PHARMACIE', label: 'PHARMACIE (reçu pharmacie)' },
  { value: 'ETIQUETTE', label: 'ETIQUETTE (étiquettes code-barres)' },
  { value: 'ORDONNANCE', label: 'ORDONNANCE (ordonnance)' },
  { value: 'IMAGERIE', label: 'IMAGERIE (imagerie)' },
]
const agents = ref([])
const chargementAgents = ref(false)
const agentEnCours = ref(null)
const confirmSuppressionAgent = ref(null)

async function chargerAgents() {
  chargementAgents.value = true
  try {
    const { data } = await http.get('/impression/agents')
    agents.value = data
  } catch (e) {
    toastError(e.response?.data?.message || e.message)
  } finally {
    chargementAgents.value = false
  }
}

// L'agent se signale toutes les 30 s : au-delà de 2 minutes, il est hors ligne
function agentEnLigne(agent) {
  return Date.now() - new Date(agent.dernierContact).getTime() < 2 * 60 * 1000
}

function formatContact(date) {
  return new Date(date).toLocaleString('fr-FR')
}

async function enregistrerAgent(agent) {
  agentEnCours.value = agent.id
  try {
    await http.put(`/impression/agents/${agent.id}`, { postes: agent.postes })
    toastSuccess(`Postes de ${agent.nom} enregistrés — appliqués par l'agent sous 30 secondes.`)
  } catch (e) {
    toastError(e.response?.data?.message || e.message)
  } finally {
    agentEnCours.value = null
  }
}

async function supprimerAgent(agent) {
  try {
    await http.delete(`/impression/agents/${agent.id}`)
    confirmSuppressionAgent.value = null
    toastSuccess(`${agent.nom} retiré de la liste.`)
    await chargerAgents()
  } catch (e) {
    toastError(e.response?.data?.message || e.message)
  }
}

const cliniqueCourante = computed(() =>
  cliniques.value.find((c) => c.id === cliniqueId.value),
)
const optionsCliniques = computed(() =>
  cliniques.value.map((c) => ({ value: c.id, label: c.nom })),
)
const previewImage = computed(() => imageChoisie.value ?? imageEnBase.value)

async function loadCliniques() {
  const { data } = await http.get('/cliniques')
  cliniques.value = data
  if (data.length && cliniqueId.value === null) {
    cliniqueId.value = data[0].id
    await loadParametre()
  }
  await chargerConfigImprimante()
}

async function loadParametre() {
  if (cliniqueId.value === null) return
  imageChoisie.value = null
  try {
    const { data } = await http.get(`/parametres/${cliniqueId.value}`)
    imageEnBase.value = data.loginImage
    // Page de garde du rapport SIG
    logoGaucheEnBase.value = data.logoRapportGauche
    logoCentreEnBase.value = data.logoRapportCentre
    logoDroitEnBase.value = data.logoRapportDroit
    logoGaucheChoisi.value = null
    logoCentreChoisi.value = null
    logoDroitChoisi.value = null
    sigVersionChoisie.value = data.sigVersion ?? 'A'
  } catch {
    imageEnBase.value = null
  }
}

// ── Page de garde du rapport SIG (logos + lettre de version) ──
const logoGaucheEnBase = ref(null)
const logoCentreEnBase = ref(null)
const logoDroitEnBase = ref(null)
const logoGaucheChoisi = ref(null)
const logoCentreChoisi = ref(null)
const logoDroitChoisi = ref(null)
const sigVersionChoisie = ref('A')
const sigMessage = ref('')
const sigMessageOk = ref(true)
const sigSaving = ref(false)

const logoGauchePreview = computed(() => logoGaucheChoisi.value ?? logoGaucheEnBase.value)
const logoCentrePreview = computed(() => logoCentreChoisi.value ?? logoCentreEnBase.value)
const logoDroitPreview = computed(() => logoDroitChoisi.value ?? logoDroitEnBase.value)

async function onLogoChoisi(e, cote) {
  const file = e.target.files[0]
  sigMessage.value = ''
  if (!file) return
  try {
    const { dataUrl } = await optimiserImage(file, 800, 0.92)
    if (cote === 'gauche') logoGaucheChoisi.value = dataUrl
    else if (cote === 'centre') logoCentreChoisi.value = dataUrl
    else logoDroitChoisi.value = dataUrl
  } catch (err) {
    sigMessage.value = err.message
    sigMessageOk.value = false
  }
}

async function retirerLogo(cote) {
  if (cote === 'gauche') {
    logoGaucheChoisi.value = null
    logoGaucheEnBase.value = null
  } else if (cote === 'centre') {
    logoCentreChoisi.value = null
    logoCentreEnBase.value = null
  } else {
    logoDroitChoisi.value = null
    logoDroitEnBase.value = null
  }
  await saveSig()
}

async function saveSig() {
  sigSaving.value = true
  sigMessage.value = ''
  try {
    await http.patch(`/parametres/${cliniqueId.value}`, {
      logoRapportGauche: logoGaucheChoisi.value ?? logoGaucheEnBase.value ?? null,
      logoRapportCentre: logoCentreChoisi.value ?? logoCentreEnBase.value ?? null,
      logoRapportDroit: logoDroitChoisi.value ?? logoDroitEnBase.value ?? null,
      sigVersion: sigVersionChoisie.value,
    })
    if (logoGaucheChoisi.value) {
      logoGaucheEnBase.value = logoGaucheChoisi.value
      logoGaucheChoisi.value = null
    }
    if (logoCentreChoisi.value) {
      logoCentreEnBase.value = logoCentreChoisi.value
      logoCentreChoisi.value = null
    }
    if (logoDroitChoisi.value) {
      logoDroitEnBase.value = logoDroitChoisi.value
      logoDroitChoisi.value = null
    }
    sigMessage.value = 'Page de garde enregistrée — elle apparaîtra sur les rapports SIG imprimés.'
    sigMessageOk.value = true
  } catch (e) {
    sigMessage.value = e.response?.data?.message || "Erreur lors de l'enregistrement."
    sigMessageOk.value = false
  } finally {
    sigSaving.value = false
  }
}

async function onFileChoisi(e) {
  const file = e.target.files[0]
  message.value = ''
  if (!file) return
  try {
    const { dataUrl, largeur } = await optimiserImage(file, 2560, 0.92)
    imageChoisie.value = dataUrl
    if (largeur < 1920) {
      message.value = `Attention : votre image ne fait que ${largeur} px de large — elle risque d'apparaître floue sur les grands écrans. Utilisez de préférence une image d'au moins 1920 px de large.`
      messageOk.value = false
    } else {
      message.value = ''
    }
  } catch (err) {
    message.value = err.message
    messageOk.value = false
  }
}

async function save() {
  if (!imageChoisie.value) return
  saving.value = true
  message.value = ''
  try {
    await http.patch(`/parametres/${cliniqueId.value}`, {
      loginImage: imageChoisie.value,
    })
    imageEnBase.value = imageChoisie.value
    imageChoisie.value = null
    toastSuccess('Image enregistrée — elle apparaîtra sur la page de connexion.')
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de l\'enregistrement.')
  } finally {
    saving.value = false
  }
}

async function resetImage() {
  saving.value = true
  message.value = ''
  try {
    await http.patch(`/parametres/${cliniqueId.value}`, { loginImage: null })
    imageEnBase.value = null
    imageChoisie.value = null
    toastSuccess('Visuel par défaut rétabli.')
  } catch (e) {
    toastError('Erreur lors de la réinitialisation.')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadCliniques()
  chargerAgents()
  http
    .get('/impression/printers')
    .then(({ data }) => (imprimantesWindows.value = data.printers))
    .catch(() => {})
})

// Changer de poste recharge sa configuration dans le formulaire
watch(posteActif, appliquerConfigPoste)
</script>

<style scoped>
.logo-apercu {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}
.logo-apercu img {
  width: 90px;
  height: 82px;
  object-fit: contain;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #fff;
  padding: 4px;
}
.clinique-field {
  max-width: 340px;
}
.parametre-grid {
  display: grid;
  grid-template-columns: minmax(280px, 460px) 1fr;
  gap: 28px;
  align-items: start;
}
@media (max-width: 860px) {
  .parametre-grid {
    grid-template-columns: 1fr;
  }
}
.apercu-label {
  font-weight: 600;
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}
.apercu {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background-size: cover;
  background-position: center;
  border: 1px solid var(--border);
  display: flex;
  align-items: flex-end;
  padding: 18px;
}
.apercu.no-image {
  background: linear-gradient(155deg, #0d9488 0%, #134e4a 60%, #0c4a6e 130%);
}
.apercu-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(185deg, rgba(6, 44, 44, 0.05), rgba(6, 44, 44, 0.55));
}
.apercu-texte {
  position: relative;
  color: #fff;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.apercu-texte strong {
  font-size: 16px;
}
.apercu-texte span {
  font-size: 12px;
  opacity: 0.85;
}
.apercu-note {
  margin-top: 8px;
  font-size: 12.5px;
}

/* ---------- Imprimante ---------- */
.fmt-etq {
  border-top: 1px solid var(--border, #e2e8f0);
  margin-top: 12px;
  padding-top: 12px;
}
.fmt-etq h3 {
  margin: 0 0 4px;
  font-size: 16px;
}
.fmt-aide {
  font-size: 13px;
  margin: 0 0 10px;
}
.fmt-avert {
  font-size: 13px;
  margin-bottom: 8px;
}
.fmt-apercu {
  background: #e2e8f0;
  border-radius: 8px;
  padding: 14px;
  display: flex;
  justify-content: center;
  overflow: auto;
  margin-bottom: 10px;
}
.fmt-reglage {
  font-size: 13px;
  margin-bottom: 8px;
}
.fmt-reglage summary {
  cursor: pointer;
  color: #0e7490;
}
.imprimante-card {
  margin-top: 24px;
}
.printers-list {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}
.printers-list h3 {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}
.printers-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.printer-chip {
  font-family: Consolas, monospace;
}

/* ---------- Agents d'impression ---------- */
.agents-aide {
  font-size: 13px;
  margin-bottom: 12px;
}
.agent-ligne {
  padding: 12px 0;
  border-top: 1px solid var(--border);
}
.agent-entete {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.agent-contact {
  font-size: 12px;
}
.agent-postes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-bottom: 10px;
}
.agent-poste {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
}
.agent-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
