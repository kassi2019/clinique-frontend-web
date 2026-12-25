<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Utilisateurs</h1>
        <p class="page-subtitle">
          Comptes de connexion à l'application — un compte est toujours rattaché à une fiche Personnel (§16.3).
        </p>
      </div>
      <button class="btn btn-primary" @click="openForm()">+ Nouvel utilisateur</button>
    </div>

    <div class="card">
      <div v-if="loading" class="empty-state chargement">Chargement…</div>
      <div v-else-if="error" class="alert alert-error">{{ error }}</div>
      <div v-else-if="liste.length === 0" class="empty-state">Aucun utilisateur créé.</div>
      <div v-else class="table-wrap">
        <table v-data-table="'UtilisateursView-1'">
          <thead>
            <tr>
              <th>Matricule (login)</th>
              <th>Personnel rattaché</th>
              <th>Rôle</th>
              <th>Dernière connexion</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in liste" :key="u.id">
              <td><strong>{{ u.matricule }}</strong></td>
              <td>
                {{ u.personnel?.nom }} {{ u.personnel?.prenom }}
                <span class="text-muted">({{ u.personnel?.matricule }})</span>
              </td>
              <td><span class="badge badge-muted">{{ u.role?.nom }}</span></td>
              <td>{{ u.derniereConnexion ? formatDate(u.derniereConnexion) : 'Jamais' }}</td>
              <td>
                <span class="badge" :class="u.statut === 'ACTIF' ? 'badge-success' : 'badge-danger'">{{ u.statut }}</span>
              </td>
              <td>
                <div class="actions">
                  <button class="btn btn-outline btn-sm" @click="openForm(u)">✏️ Modifier</button>
                  <button class="btn btn-outline btn-sm" @click="openReset(u)">Mot de passe</button>
                  <button
                    v-if="u.statut === 'ACTIF'"
                    class="btn btn-danger btn-sm"
                    @click="suspendre(u)"
                  >
                    Suspendre
                  </button>
                  <button
                    v-else
                    class="btn btn-success btn-sm reactiver-btn"
                    @click="reactiver(u)"
                  >
                    ↻ Réactiver
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="page"
        :per-page="perPage"
        :total="total"
        :total-pages="totalPages"
        @change="changerPage"
        @per-page="changerPerPage"
      />
    </div>

    <!-- Formulaire création / édition -->
    <div v-if="formVisible" class="modal-backdrop">
      <div class="modal">
        <h2>{{ form.id ? 'Modifier l\'utilisateur' : 'Nouvel utilisateur' }}</h2>
        <p v-if="formError" class="alert alert-error">{{ formError }}</p>
        <form @submit.prevent="save">
          <div class="field">
            <label>Fiche personnel rattachée <span class="requis">*</span></label>
            <SelectSearch
              :model-value="form.personnelId"
              :options="optionsPersonnel"
              placeholder="— Choisir —"
              @update:model-value="onPersonnelChange"
            />
          </div>
          <div class="form-row">
            <div class="field">
              <label>Matricule de connexion <span class="requis">*</span></label>
              <input
                v-model.trim="form.matricule"
                :disabled="!!form.personnelId"
                required
                placeholder="Sélectionnez la fiche personnel"
              />
              <p class="text-muted" style="font-size: 11px; margin-top: 3px">
                Reprend automatiquement le matricule du personnel sélectionné.
              </p>
            </div>
            <div class="field">
              <label>Rôle <span class="requis">*</span></label>
              <SelectSearch
                v-model="form.roleId"
                :options="optionsRoles"
                placeholder="— Choisir —"
              />
            </div>
          </div>
          <div v-if="!form.id" class="field">
            <label>Mot de passe <span class="requis">*</span> (défaut : 123456)</label>
            <div class="input-oeil">
              <input
                v-model="form.motDePasse"
                :type="voirMdp ? 'text' : 'password'"
                required
                minlength="6"
              />
              <button type="button" class="btn-oeil" @click="voirMdp = !voirMdp">
                {{ voirMdp ? '🙈' : '👁️' }}
              </button>
            </div>
          </div>
          <div v-if="form.id" class="field">
            <label>Statut</label>
            <select v-model="form.statut">
              <option value="ACTIF">Actif</option>
              <option value="SUSPENDU">Suspendu</option>
            </select>
          </div>

          <!-- Onglets autorisés : seulement pour les modules ouverts par le rôle -->
          <div v-if="ongletsDuRole.length" class="field onglets-bloc">
            <div class="onglets-tete">
              <label>Onglets autorisés</label>
              <div class="onglets-copie">
                <SelectSearch
                  :model-value="null"
                  :options="optionsCopie"
                  placeholder="Copier les droits de…"
                  @update:model-value="copierOnglets"
                />
              </div>
            </div>
            <p class="text-muted onglets-aide">Aucune case cochée dans un module = tous ses onglets.</p>
            <div v-for="m in ongletsDuRole" :key="m.code" class="onglets-module">
              <strong>{{ m.nom }}</strong>
              <span class="text-muted">
                — {{ m.onglets.some((o) => form.onglets.includes(o.code)) ? 'accès limité' : 'tous les onglets' }}
              </span>
              <div class="onglets-cases">
                <label v-for="o in m.onglets" :key="o.code" class="checkbox-label onglet-case">
                  <input v-model="form.onglets" type="checkbox" :value="o.code" />
                  {{ o.nom }}
                </label>
              </div>
            </div>
          </div>
          <p v-else-if="roleChoisi?.code === 'ADMINISTRATEUR'" class="text-muted onglets-aide">
            L'administrateur a accès à tous les onglets.
          </p>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="formVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Réinitialisation du mot de passe -->
    <div v-if="resetVisible" class="modal-backdrop">
      <div class="modal">
        <h2>Réinitialiser le mot de passe — {{ resetTarget?.matricule }}</h2>
        <p v-if="resetError" class="alert alert-error">{{ resetError }}</p>
        <form @submit.prevent="doReset">
          <div class="field">
            <label>Nouveau mot de passe <span class="requis">*</span> (6 caractères minimum)</label>
            <div class="input-oeil">
              <input
                v-model="nouveauMotDePasse"
                :type="voirMdpReset ? 'text' : 'password'"
                required
                minlength="6"
              />
              <button type="button" class="btn-oeil" @click="voirMdpReset = !voirMdpReset">
                {{ voirMdpReset ? '🙈' : '👁️' }}
              </button>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="resetVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Enregistrement…' : 'Valider' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import Swal from 'sweetalert2'
import http from '../../api/http'
import PaginationBar from '../../components/PaginationBar.vue'
import SelectSearch from '../../components/SelectSearch.vue'
import { toastError, toastSuccess } from '../../utils/notifications'

const liste = ref([])
const tousUtilisateurs = ref([]) // liste complète, pour « Copier les droits de… »
const catalogueOnglets = ref([])
const roles = ref([])
const personnel = ref([])
const loading = ref(false)
const error = ref('')

// Pagination
const page = ref(1)
const perPage = ref(10)
const total = ref(0)
const totalPages = ref(1)

const formVisible = ref(false)
const form = reactive({})
const formError = ref('')
const saving = ref(false)
const voirMdp = ref(false)

const resetVisible = ref(false)
const resetTarget = ref(null)
const resetError = ref('')
const nouveauMotDePasse = ref('')
const voirMdpReset = ref(false)

// Personnel sans compte (ou le personnel déjà rattaché à ce compte en édition)
const personnelDisponibles = computed(() => {
  const rattache = form.id ? form.personnelId : null
  return personnel.value.filter((p) => !p.utilisateur || p.utilisateur?.id === rattache)
})

const optionsPersonnel = computed(() =>
  personnelDisponibles.value.map((p) => ({
    value: p.id,
    label: `${p.matricule} — ${p.nom} ${p.prenom} (${p.fonction})`,
  })),
)
const optionsRoles = computed(() =>
  roles.value.map((r) => ({ value: r.id, label: r.nom })),
)

const roleChoisi = computed(() => roles.value.find((r) => r.id === form.roleId) ?? null)

/** Onglets du catalogue, groupés par module, limités aux modules ouverts par le rôle. */
const ongletsDuRole = computed(() => {
  const role = roleChoisi.value
  if (!role || role.code === 'ADMINISTRATEUR') return []
  const habilitations = role.habilitations ?? []
  // Rôle sans habilitation renseignée = accès à tous les modules (comme à la connexion)
  const ouvert = (code) => habilitations.length === 0 || habilitations.some((h) => h.module?.code === code)
  const groupes = []
  for (const o of catalogueOnglets.value) {
    if (!ouvert(o.module)) continue
    let g = groupes.find((x) => x.code === o.module)
    if (!g) {
      const nom = habilitations.find((h) => h.module?.code === o.module)?.module?.nom ?? o.module
      g = { code: o.module, nom, onglets: [] }
      groupes.push(g)
    }
    g.onglets.push(o)
  }
  return groupes
})

const optionsCopie = computed(() =>
  tousUtilisateurs.value
    // Seulement les collègues du même rôle (mêmes modules, donc mêmes onglets possibles)
    .filter((u) => u.id !== form.id && u.roleId === form.roleId)
    .map((u) => ({ value: u.id, label: `${u.matricule} — ${u.personnel?.nom ?? ''} ${u.personnel?.prenom ?? ''}` })),
)

function copierOnglets(id) {
  const u = tousUtilisateurs.value.find((x) => x.id === id)
  if (!u) return
  form.onglets = (u.onglets ?? []).map((o) => o.onglet)
  toastSuccess(`Onglets de ${u.matricule} copiés — pensez à enregistrer.`)
}

/** Seuls les onglets des modules du rôle sont enregistrés (un changement de rôle nettoie le reste). */
function ongletsAEnregistrer() {
  const visibles = new Set(ongletsDuRole.value.flatMap((m) => m.onglets.map((o) => o.code)))
  return form.onglets.filter((c) => visibles.has(c))
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await http.get('/utilisateurs', {
      params: { page: page.value, perPage: perPage.value },
    })
    liste.value = data.data
    total.value = data.total
    totalPages.value = data.totalPages
  } catch (e) {
    error.value = 'Impossible de charger les utilisateurs.'
  } finally {
    loading.value = false
  }
}

function changerPage(p) {
  page.value = p
  load()
}

function changerPerPage(n) {
  perPage.value = n
  page.value = 1
  load()
}

function openForm(u) {
  formError.value = ''
  Object.keys(form).forEach((k) => delete form[k])
  if (u) {
    Object.assign(form, {
      id: u.id,
      personnelId: u.personnelId,
      matricule: u.matricule,
      roleId: u.roleId,
      statut: u.statut,
      motDePasse: '',
      onglets: (u.onglets ?? []).map((o) => o.onglet),
    })
  } else {
    const premier = personnelDisponibles.value[0]
    Object.assign(form, {
      personnelId: premier?.id ?? null,
      // Le matricule de connexion reprend TOUJOURS celui du personnel (champ grisé)
      matricule: premier?.matricule ?? '',
      roleId: roles.value[0]?.id ?? null,
      motDePasse: '123456', // mot de passe par défaut (§ cahier des charges)
      onglets: [],
    })
  }
  formVisible.value = true
}

/** Au choix du personnel : le matricule de connexion reprend celui du personnel (champ grisé). */
function onPersonnelChange(id) {
  form.personnelId = id
  const p = personnelDisponibles.value.find((x) => x.id === id)
  form.matricule = p?.matricule ?? ''
}

async function save() {
  saving.value = true
  formError.value = ''
  try {
    if (form.id) {
      await http.patch(`/utilisateurs/${form.id}`, {
        matricule: form.matricule,
        roleId: form.roleId,
        statut: form.statut,
        onglets: ongletsAEnregistrer(),
      })
    } else {
      await http.post('/utilisateurs', {
        personnelId: form.personnelId,
        matricule: form.matricule,
        motDePasse: form.motDePasse,
        roleId: form.roleId,
        onglets: ongletsAEnregistrer(),
      })
    }
    const modification = !!form.id
    toastSuccess(modification ? 'Utilisateur modifié.' : 'Utilisateur créé.')
    await Promise.all([load(), chargerTousUtilisateurs()])
    // Modification : la modale se ferme ; création : elle reste ouverte,
    // vidée pour la saisie suivante (l'utilisateur la ferme lui-même).
    if (modification) formVisible.value = false
    else openForm()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de l\'enregistrement.')
  } finally {
    saving.value = false
  }
}

function openReset(u) {
  resetTarget.value = u
  nouveauMotDePasse.value = ''
  resetError.value = ''
  resetVisible.value = true
}

async function doReset() {
  saving.value = true
  resetError.value = ''
  try {
    await http.post(`/utilisateurs/${resetTarget.value.id}/reinitialiser-mot-de-passe`, {
      motDePasse: nouveauMotDePasse.value,
    })
    resetVisible.value = false
    toastSuccess('Mot de passe réinitialisé.')
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de la réinitialisation.')
  } finally {
    saving.value = false
  }
}

async function suspendre(u) {
  const reponse = await Swal.fire({
    title: `Suspendre le compte ${u.matricule} ?`,
    text: 'Le compte sera conservé pour la traçabilité (statut SUSPENDU).',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Oui, suspendre',
    cancelButtonText: 'Annuler',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#64748b',
  })
  if (!reponse.isConfirmed) return
  try {
    await http.delete(`/utilisateurs/${u.id}`)
    await load()
    toastSuccess('Compte suspendu.')
  } catch (e) {
    toastError('Erreur lors de la suspension.')
  }
}

async function reactiver(u) {
  const reponse = await Swal.fire({
    title: `Réactiver le compte ${u.matricule} ?`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Oui, réactiver',
    cancelButtonText: 'Annuler',
    confirmButtonColor: '#0e7490',
    cancelButtonColor: '#64748b',
  })
  if (!reponse.isConfirmed) return
  try {
    await http.patch(`/utilisateurs/${u.id}`, { statut: 'ACTIF' })
    await load()
    toastSuccess('Compte réactivé.')
  } catch (e) {
    toastError('Erreur lors de la réactivation.')
  }
}

async function chargerTousUtilisateurs() {
  try {
    const { data } = await http.get('/utilisateurs', { params: { perPage: 0 } })
    tousUtilisateurs.value = data.data
  } catch {
    tousUtilisateurs.value = []
  }
}

function formatDate(d) {
  return new Date(d).toLocaleString('fr-FR')
}


onMounted(async () => {
  load()
  chargerTousUtilisateurs()
  http.get('/modules/onglets').then(({ data }) => (catalogueOnglets.value = data)).catch(() => {})
  try {
    // perPage 0 = liste complète (pour le sélecteur de rattachement)
    const [r, p] = await Promise.all([
      http.get('/roles', { params: { perPage: 0 } }),
      http.get('/personnel', { params: { perPage: 0 } }),
    ])
    roles.value = r.data.data
    personnel.value = p.data.data
  } catch {
    // listes vides si l'API ne répond pas
  }
})
</script>

<style scoped>
.onglets-bloc {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 12px;
}
.onglets-tete {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.onglets-copie {
  min-width: 230px;
}
.onglets-aide {
  font-size: 11px;
  margin: 4px 0 8px;
}
.onglets-module + .onglets-module {
  margin-top: 8px;
}
.onglets-cases {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 4px;
}
.onglet-case {
  font-weight: normal;
  font-size: 13px;
}
.onglet-case input {
  width: 16px;
  height: 16px;
}
</style>
