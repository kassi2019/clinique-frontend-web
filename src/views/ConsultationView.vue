<template>
  <div class="consultation-page">
    <!-- En-tête -->
    <header class="consultation-header">
      <div class="header-inner">
        <div class="brand">
          <div class="brand-logo">🩺</div>
          <div class="brand-text">
            <strong>{{ cliniqueNom }}</strong>
            <span>Module Consultation — dossier médical et prescriptions</span>
          </div>
        </div>
        <div class="header-actions">
          <button
            v-if="estMedecin"
            class="btn btn-sm dispo-btn"
            :class="disponibilite === 'DISPONIBLE' ? 'dispo-on' : 'dispo-off'"
            @click="basculerDisponibilite"
          >
            {{ disponibilite === 'DISPONIBLE' ? '🟢 Disponible' : '🔴 Indisponible' }}
          </button>
          <span class="date-pill">{{ todayLabel }}</span>
          <button class="btn btn-outline btn-sm btn-back" @click="router.push({ name: 'home' })">
            ← Modules
          </button>
        </div>
      </div>
    </header>

    <main class="consultation-content">
      <!-- Médecin : file d'attente / terminées / recherche -->
      <nav v-if="estMedecin && !passageCourant" class="tabs-nav">
        <button class="tab-btn" :class="{ active: vueFile === 'attente' }" @click="vueFile = 'attente'">
          📋 File d'attente
          <span class="tab-count" :class="{ 'tab-count-actif': vueFile === 'attente' }">{{ file.enAttente.length }}</span>
        </button>
        <button class="tab-btn" :class="{ active: vueFile === 'terminees' }" @click="vueFile = 'terminees'; chargerFile()">
          ✅ Terminées
        </button>
        <button class="tab-btn" :class="{ active: vueFile === 'recherche' }" @click="vueFile = 'recherche'">
          🔍 Recherche par code
        </button>
      </nav>

      <!-- File d'attente du médecin -->
      <section v-if="estMedecin && !passageCourant && vueFile === 'attente'" class="card">
        <div class="card-header">
          <h2>Patients affectés (file d'attente)</h2>
          <div class="toolbar barre-filtres-entete">
            <div class="champ-filtre">
              <span class="champ-libelle">Jour</span>
              <DateSaisie
                v-model="filtreJourFile"
                class="search-input"
                style="max-width: 160px"
                title="Vide = aujourd'hui"
                @change="chargerFile"
              />
            </div>
            <FiltresHeureUtilisateur
              v-model:heure-debut="fileHeureDebut"
              v-model:heure-fin="fileHeureFin"
              :avec-utilisateur="false"
              @change="chargerFile"
            />
          </div>
        </div>
        <div v-if="file.enAttente.length === 0" class="empty-state">
          Aucun patient en attente.
          <template v-if="disponibilite !== 'DISPONIBLE'">
            <br />Passez en <strong>Disponible</strong> pour recevoir des patients.
          </template>
        </div>
        <div v-else class="table-wrap">
          <table v-data-table="'ConsultationView-1'">
            <thead>
              <tr>
                <th>#</th>
                <th>Patient</th>
                <th>N° d'ordre</th>
                <th>Heure d'arrivée</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(a, i) in file.enAttente" :key="a.id">
                <td>{{ i + 1 }}</td>
                <td><strong>{{ a.passage.patient.nom }} {{ a.passage.patient.prenom }}</strong></td>
                <td>{{ a.passage.numeroOrdre }}</td>
                <td>{{ formatDateHeure(a.dateAffectation) }}</td>
                <td>
                  <span class="badge" :class="a.statut === 'EN_CONSULTATION' ? 'badge-warning' : 'badge-muted'">
                    {{ a.statut === 'EN_CONSULTATION' ? 'En consultation' : 'En attente' }}
                  </span>
                </td>
                <td>
                  <button class="btn btn-primary btn-sm" @click="consulterAffectation(a)">🩺 Consulter</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Consultations terminées du jour -->
      <section v-else-if="estMedecin && !passageCourant && vueFile === 'terminees'" class="card">
        <div class="card-header"><h2>Consultations terminées (aujourd'hui)</h2></div>
        <div v-if="file.terminees.length === 0" class="empty-state">Aucune consultation terminée aujourd'hui.</div>
        <div v-else class="table-wrap">
          <table v-data-table="'ConsultationView-2'">
            <thead>
              <tr>
                <th>Patient</th>
                <th>N° d'ordre</th>
                <th>Validée le</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in file.terminees" :key="a.id">
                <td><strong>{{ a.passage.patient.nom }} {{ a.passage.patient.prenom }}</strong></td>
                <td>{{ a.passage.numeroOrdre }}</td>
                <td>{{ formatDateHeure(a.updatedAt) }}</td>
                <td>
                  <button class="btn btn-outline btn-sm" @click="ouvrirTerminee(a)">👁️ Ouvrir le dossier</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Recherche par code (§7) -->
      <section v-if="!estMedecin || vueFile === 'recherche'" class="card search-card" :class="{ 'search-only': !estMedecin }">
        <div class="toolbar">
          <input
            v-model="recherche"
            class="search-input"
            type="text"
            placeholder="Rechercher par nom et prénoms, code patient ou N° d'ordre…"
            @input="onRecherche"
          />
        </div>
        <ul v-if="resultats.length && !passageCourant" class="resultats">
          <li
            v-for="p in resultats"
            :key="p.id"
            :class="{ 'non-consultable': !p.consultable }"
            @click="choisirPassage(p)"
          >
            <strong>{{ p.patient.nom }} {{ p.patient.prenom }}</strong>
            <span>
              {{ p.numeroOrdre }} · code {{ p.patient.code }} · {{ p.service?.nom }} ·
              {{ p.consultable ? 'Consultable' : 'Non activé (paiement requis)' }}
            </span>
          </li>
        </ul>
      </section>

      <!-- Entête figé : fiche patient + onglets -->
      <div class="consultation-entete-fixe">
      <!-- Fiche patient -->
      <section v-if="passageCourant" class="card fiche-card">
        <div class="fiche-info">
          <div class="fiche-ligne">
            <span class="fiche-label">Patient</span>
            <strong>{{ passageCourant.patient.nom }} {{ passageCourant.patient.prenom }}</strong>
          </div>
          <div class="fiche-ligne">
            <span class="fiche-label">Code</span>
            <span class="code-chip">{{ passageCourant.patient.code }}</span>
          </div>
          <div class="fiche-ligne">
            <span class="fiche-label">N° d'ordre</span>
            <strong>{{ passageCourant.numeroOrdre }}</strong>
          </div>
          <div class="fiche-ligne">
            <span class="fiche-label">Service</span>
            <span>{{ passageCourant.service?.nom }}</span>
          </div>
          <div class="fiche-ligne">
            <span class="fiche-label">Âge / Sexe</span>
            <span>
              {{ passageCourant.patient.age || '?' }} ans ·
              {{ passageCourant.patient.sexe === 'M' ? 'Masculin' : passageCourant.patient.sexe === 'F' ? 'Féminin' : '—' }}
            </span>
          </div>
        </div>
        <button class="btn btn-outline btn-sm" @click="quitterPatient">✕ Changer de patient</button>
      </section>

      <!-- Onglets (dans l'entête figé) -->
      <nav v-if="passageCourant && passageCourant.consultable" class="tabs-nav">
        <button v-if="voirOnglet('fiche')" class="tab-btn" :class="{ active: onglet === 'fiche' }" @click="onglet = 'fiche'">
          📋 Fiche de consultation
        </button>
        <button v-if="voirOnglet('medicaments')" class="tab-btn" :class="{ active: onglet === 'medicaments' }" @click="onglet = 'medicaments'">
          💊 Prescription de médicaments
        </button>
        <button v-if="voirOnglet('soins')" class="tab-btn" :class="{ active: onglet === 'soins' }" @click="onglet = 'soins'">
          💉 Soins
        </button>
        <button v-if="voirOnglet('examens')" class="tab-btn" :class="{ active: onglet === 'examens' }" @click="onglet = 'examens'">
          🔬 Examens (labo / imagerie)
        </button>
        <button v-if="voirOnglet('certificat')" class="tab-btn" :class="{ active: onglet === 'certificat' }" @click="onglet = 'certificat'">
          📄 Certificat d'arrêt
        </button>
        <button v-if="voirOnglet('historique')" class="tab-btn" :class="{ active: onglet === 'historique' }" @click="onglet = 'historique'">
          📚 Historique
        </button>
        <button v-if="voirOnglet('reference')" class="tab-btn" :class="{ active: onglet === 'reference' }" @click="onglet = 'reference'">
          📤 Référence
        </button>
      </nav>
      </div>

      <!-- Passage non activé -->
      <section v-if="passageCourant && !passageCourant.consultable" class="card">
        <div class="empty-state">
          ⚠️ Ce passage n'est pas activé — le paiement à la caisse est requis avant
          la consultation (§7 du cahier des charges).
        </div>
      </section>

      <!-- Contenu consultation : 3 onglets -->
      <div v-if="passageCourant && passageCourant.consultable" class="consultation-tabs">

        <!-- ══ Onglet 1 : Fiche de consultation ══ -->
        <section v-if="onglet === 'fiche'" class="card">
          <div class="card-header">
            <h2>Fiche de consultation</h2>
            <span v-if="consultation" class="badge" :class="consultation.statut === 'VALIDEE' ? 'badge-success' : 'badge-warning'">
              {{ consultation.statut === 'VALIDEE' ? 'Validée' : 'En cours' }}
            </span>
          </div>

          <form @submit.prevent="validerEtEnregistrer">
            <!-- ══ 1. Données administratives ══ -->
            <h3 class="section-title">Données administratives</h3>
            <div class="form-row">
              <div class="field">
                <label>Mode d'entrée</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.modeEntree === 'VENUE_DIRECTE' }">
                    <input v-model="formConsult.modeEntree" type="radio" value="VENUE_DIRECTE" hidden /> Venue du même
                  </label>
                  <label class="chip" :class="{ actif: formConsult.modeEntree === 'REFERE_CENTRE' }">
                    <input v-model="formConsult.modeEntree" type="radio" value="REFERE_CENTRE" hidden /> Référée d'un centre
                  </label>
                  <label class="chip" :class="{ actif: formConsult.modeEntree === 'REFERE_MEDECIN' }">
                    <input v-model="formConsult.modeEntree" type="radio" value="REFERE_MEDECIN" hidden /> Référée par un médecin
                  </label>
                  <label class="chip" :class="{ actif: formConsult.modeEntree === 'AUTRE' }">
                    <input v-model="formConsult.modeEntree" type="radio" value="AUTRE" hidden /> Autre
                  </label>
                </div>
                <input
                  v-if="formConsult.modeEntree === 'AUTRE'"
                  v-model.trim="formConsult.modeEntreeAutre"
                  class="mt-6"
                  placeholder="Préciser…"
                />
              </div>
            </div>

            <div class="form-row">
              <div class="field">
                <label>Nom</label>
                <input :value="passageCourant?.patient?.nom" disabled />
              </div>
              <div class="field">
                <label>Prénoms</label>
                <input :value="passageCourant?.patient?.prenom" disabled />
              </div>
              <div class="field">
                <label>Âge (ans)</label>
                <input :value="passageCourant?.patient?.age + ' ans'" disabled />
              </div>
              <div class="field">
                <label>Tranche d'âge</label>
                <input :value="trancheAge" disabled />
              </div>
              <div class="field">
                <label>Sexe</label>
                <input :value="passageCourant?.patient?.sexe === 'M' ? 'Masculin' : passageCourant?.patient?.sexe === 'F' ? 'Féminin' : '—'" disabled />
              </div>
            </div>

            <div class="form-row">
              <div class="field">
                <label>Profession</label>
                <SelectSearch v-model="formConsult.profession" :options="listesParams.PROFESSION.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="— Choisir ou ajouter —" />
              </div>
              <div class="field">
                <label>Nationalité</label>
                <SelectSearch v-model="formConsult.nationalite" :options="listesParams.NATIONALITE.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="— Choisir ou ajouter —" />
              </div>
              <div class="field">
                <label>Contacts téléphoniques</label>
                <input v-model.trim="formConsult.telephone" />
              </div>
            </div>

            <div class="form-row">
              <div class="field">
                <label>Résidence habituelle</label>
                <SelectSearch v-model="formConsult.residenceHabituelle" :options="listesParams.RESIDENCE.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="— Choisir ou ajouter —" />
              </div>
              <div class="field">
                <label>Résidence actuelle</label>
                <SelectSearch v-model="formConsult.residenceActuelle" :options="listesParams.RESIDENCE.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="— Choisir ou ajouter —" />
              </div>
            </div>

            <div class="form-row">
              <div class="field">
                <label>En cours de scolarisation</label>
                <div class="chips">
                  <label v-for="o in OUI_NON_NA" :key="o" class="chip" :class="{ actif: formConsult.scolarisation === o }">
                    <input v-model="formConsult.scolarisation" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Statut conjugal</label>
                <div class="chips">
                  <label v-for="o in STATUTS_CONJUGAUX" :key="o" class="chip" :class="{ actif: formConsult.statutConjugal === o }">
                    <input v-model="formConsult.statutConjugal" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
            </div>

            <div class="form-row">
              <div class="field">
                <label>Type de population</label>
                <div class="chips">
                  <label v-for="o in TYPES_POPULATION" :key="o" class="chip" :class="{ actif: formConsult.typePopulation === o }">
                    <input v-model="formConsult.typePopulation" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Protection sociale</label>
                <div class="chips">
                  <label v-for="o in PROTECTIONS_SOCIALES" :key="o" class="chip" :class="{ actif: formConsult.protectionSociale === o }">
                    <input v-model="formConsult.protectionSociale" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
            </div>
            <div class="field">
              <label>Autres populations à haut risque</label>
              <div class="chips">
                <label v-for="o in ['Oui', 'Non']" :key="o" class="chip" :class="{ actif: formConsult.populationsRisque === o }">
                  <input v-model="formConsult.populationsRisque" type="radio" :value="o" hidden /> {{ o }}
                </label>
              </div>
            </div>

            <!-- ══ 2. Antécédents ══ -->
            <h3 class="section-title">Antécédents</h3>
            <div class="field">
              <label>Traitement médicamenteux antérieur / en cours</label>
              <div class="chips">
                <label class="chip" :class="{ actif: formConsult.traitementAnterieurOuiNon === true }">
                  <input v-model="formConsult.traitementAnterieurOuiNon" type="radio" :value="true" hidden /> Oui
                </label>
                <label class="chip" :class="{ actif: formConsult.traitementAnterieurOuiNon === false }">
                  <input v-model="formConsult.traitementAnterieurOuiNon" type="radio" :value="false" hidden /> Non
                </label>
              </div>
              <!-- Les trois champs n'apparaissent que si le médecin répond « Oui » -->
              <div v-if="formConsult.traitementAnterieurOuiNon === true" class="traitement-champs mt-6">
                <div class="field">
                  <label>Médicaments</label>
                  <input v-model.trim="formConsult.traitementMedicaments" placeholder="Ex : Paracétamol, Amlodipine" />
                </div>
                <div class="field">
                  <label>Durée</label>
                  <input v-model.trim="formConsult.traitementDuree" placeholder="Ex : depuis 2 mois" />
                </div>
                <div class="field">
                  <label>Dose</label>
                  <input v-model.trim="formConsult.traitementDose" placeholder="Ex : 1 cp matin et soir" />
                </div>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>HTA</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.hta === true }">
                    <input v-model="formConsult.hta" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.hta === false }">
                    <input v-model="formConsult.hta" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Diabète</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.diabete === true }">
                    <input v-model="formConsult.diabete" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.diabete === false }">
                    <input v-model="formConsult.diabete" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Tabac</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.tabac === true }">
                    <input v-model="formConsult.tabac" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.tabac === false }">
                    <input v-model="formConsult.tabac" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Alcool</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.alcool === true }">
                    <input v-model="formConsult.alcool" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.alcool === false }">
                    <input v-model="formConsult.alcool" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
            </div>
            <!-- Antécédents chirurgicaux : Oui / Non, puis deux champs sur une même ligne -->
            <div class="field">
              <label>Antécédents chirurgicaux</label>
              <div class="chips">
                <label class="chip" :class="{ actif: formConsult.chirurgie === true }">
                  <input v-model="formConsult.chirurgie" type="radio" :value="true" hidden /> Oui
                </label>
                <label class="chip" :class="{ actif: formConsult.chirurgie === false }">
                  <input v-model="formConsult.chirurgie" type="radio" :value="false" hidden /> Non
                </label>
              </div>
              <div v-if="formConsult.chirurgie === true" class="traitement-champs deux mt-6">
                <div class="field">
                  <label>Type d'intervention</label>
                  <SelectSearch
                    :model-value="separerValeurs(formConsult.chirurgieType)"
                    :options="optionsMultiples('INTERVENTION', formConsult.chirurgieType)"
                    multiple
                    libre
                    placeholder="— Cocher une ou plusieurs interventions —"
                    @update:model-value="(v) => (formConsult.chirurgieType = joindreValeurs(v))"
                  />
                </div>
                <div class="field">
                  <label>Durée / année</label>
                  <input v-model.trim="formConsult.chirurgieAnnee" placeholder="Ex : 2019, il y a 5 ans" />
                </div>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Antécédents médicaux (maladies)</label>
                <SelectSearch :model-value="separerValeurs(formConsult.antecedentsMedicaux)" :options="optionsMultiples('ANTECEDENT', formConsult.antecedentsMedicaux)" multiple libre placeholder="— Cocher une ou plusieurs valeurs —" @update:model-value="(v) => (formConsult.antecedentsMedicaux = joindreValeurs(v))" />
              </div>
              <!-- DDR et grossesse : sans objet pour un patient de sexe masculin -->
              <div v-if="!patientMasculin" class="field">
                <label>DDR</label>
                <DateSaisie v-model="formConsult.ddr" />
              </div>
              <div v-if="!patientMasculin" class="field">
                <label>Grossesse en cours</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.grossesseEnCours === true }">
                    <input v-model="formConsult.grossesseEnCours" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.grossesseEnCours === false }">
                    <input v-model="formConsult.grossesseEnCours" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
            </div>

            <!-- ══ 3. Examen clinique et constantes ══ -->
            <h3 class="section-title">Examen clinique et constantes physiques</h3>
            <div class="field">
              <label>Motifs de consultation</label>
              <SelectSearch :model-value="separerValeurs(formConsult.motif)" :options="optionsMultiples('MOTIF', formConsult.motif)" multiple libre placeholder="— Cocher une ou plusieurs valeurs —" @update:model-value="(v) => (formConsult.motif = joindreValeurs(v))" />
            </div>
            <div class="constantes-grid fiche-constantes">
              <label class="constante-item">Poids (kg) <input v-model.trim="formConsult.poids" /></label>
              <label class="constante-item">Taille (cm) <input v-model.trim="formConsult.taille" /></label>
              <label class="constante-item">
                IMC (kg/m²)
                <input
                  :value="imcCalcule"
                  readonly
                  class="champ-grise"
                  :class="imcClasse ? `imc-${imcClasse.niveau}` : imcCalcule && patientMineur ? 'imc-enfant' : ''"
                  title="Calculé automatiquement à partir du poids et de la taille"
                />
                <!-- Classification OMS (adultes) : bleu = inférieur, vert = normal, rouge = supérieur à la normale -->
                <span v-if="imcClasse" class="imc-classe" :class="`imc-texte-${imcClasse.niveau}`">
                  {{ imcClasse.libelle }}
                </span>
                <span v-else-if="imcCalcule && patientMineur" class="imc-classe imc-texte-enfant">
                  Enfant : se référer au Z-score
                </span>
              </label>
              <label class="constante-item">Z-score <input v-model.trim="formConsult.zscore" /></label>
              <label class="constante-item">Température (°C) <input v-model.trim="formConsult.temperature" /></label>
              <label class="constante-item">Fréq. resp. (c/min) <input v-model.trim="formConsult.frequenceRespiratoire" /></label>
              <label class="constante-item">TA (mmHg) <input v-model.trim="formConsult.tension" /></label>
              <label class="constante-item">Pouls (batt/min) <input v-model.trim="formConsult.pouls" /></label>
              <label class="constante-item">Périm. brachial (cm) <input v-model.trim="formConsult.perimetreBrachial" /></label>
              <label class="constante-item">Périm. crânien (cm) <input v-model.trim="formConsult.perimetreCranien" /></label>
            </div>
            <div class="field">
              <label>Recherche active de la tuberculose</label>
              <div class="chips">
                <label v-for="o in OUI_NON_NA" :key="o" class="chip" :class="{ actif: formConsult.rechercheTB === o }">
                  <input v-model="formConsult.rechercheTB" type="radio" :value="o" hidden /> {{ o }}
                </label>
              </div>
            </div>
            <div class="field">
              <label>Examen physique</label>
              <textarea v-model.trim="formConsult.observation" rows="2"></textarea>
            </div>

            <h4 class="section-title">Examens complémentaires</h4>
            <div class="form-row">
              <div class="field">
                <label>TDR Paludisme</label>
                <div class="chips">
                  <label v-for="o in ['positif', 'négatif', 'non réalisé', 'NA']" :key="o" class="chip" :class="{ actif: formConsult.tdrPaludisme === o }">
                    <input v-model="formConsult.tdrPaludisme" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Goutte épaisse</label>
                <div class="chips">
                  <label v-for="o in ['positive', 'négative', 'non réalisée', 'NA']" :key="o" class="chip" :class="{ actif: formConsult.goutteEpaisse === o }">
                    <input v-model="formConsult.goutteEpaisse" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>MILDA Enfant 12–59 mois — Éligible</label>
                <div class="chips">
                  <label v-for="o in OUI_NON_NA" :key="o" class="chip" :class="{ actif: formConsult.mildaEligible === o }">
                    <input v-model="formConsult.mildaEligible" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Remise MILDA</label>
                <div class="chips">
                  <label v-for="o in OUI_NON_NA" :key="o" class="chip" :class="{ actif: formConsult.mildaRemise === o }">
                    <input v-model="formConsult.mildaRemise" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>CDIP proposé</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.cdipPropose === true }">
                    <input v-model="formConsult.cdipPropose" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.cdipPropose === false }">
                    <input v-model="formConsult.cdipPropose" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
              <div class="field">
                <label>CDIP réalisé</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.cdipRealise === true }">
                    <input v-model="formConsult.cdipRealise" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.cdipRealise === false }">
                    <input v-model="formConsult.cdipRealise" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Code dépistage client</label>
                <input v-model.trim="formConsult.codeDepistage" />
              </div>
              <div class="field">
                <label>Glycémie à jeun</label>
                <input v-model.trim="formConsult.glycemieAjeun" />
              </div>
              <div class="field">
                <label>Glycémie non à jeun</label>
                <input v-model.trim="formConsult.glycemieNonAjeun" />
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Taux d'hémoglobine (g/dl)</label>
                <input v-model.trim="formConsult.tauxHemoglobine" inputmode="decimal" placeholder="Ex : 11,5" />
              </div>
              <div class="field">
                <label>Test de syphilis</label>
                <div class="chips">
                  <label v-for="o in ['positif', 'négatif', 'non réalisé']" :key="o" class="chip" :class="{ actif: formConsult.testSyphilis === o }">
                    <input v-model="formConsult.testSyphilis" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Test d'hépatite</label>
                <div class="chips">
                  <label v-for="o in ['positif', 'négatif', 'non réalisé']" :key="o" class="chip" :class="{ actif: formConsult.testHepatite === o }">
                    <input v-model="formConsult.testHepatite" type="radio" :value="o" hidden /> {{ o }}
                  </label>
                </div>
              </div>
            </div>
            <p v-if="testsOrdonnance.length" class="text-muted tests-ordonnance">
              🧾 Inscrits automatiquement sur l'ordonnance à l'enregistrement : {{ testsOrdonnance.join(', ') }}
            </p>
            <div class="field">
              <label>Autres examens</label>
              <!-- Liste déroulante à cases à cocher : tous les examens cochés sont enregistrés (« A ; B ; C ») -->
              <SelectSearch
                :model-value="autresExamensListe"
                :options="examensProposes.map((ex) => ({ value: ex, label: libelleExamenPropose(ex) }))"
                multiple
                libre
                placeholder="— Cocher un ou plusieurs examens —"
                @update:model-value="(v) => (formConsult.autresExamens = v.join(' ; '))"
              />
              <p class="text-muted small-note">
                🧾 À l'enregistrement, chaque examen coché est ajouté automatiquement à la prescription d'examens
                (onglet « Examens ») : 🔬 laboratoire et 🩻 imagerie partent à la caisse puis au service, les autres
                sont notés « hors clinique ».
              </p>
            </div>
            <!-- Le diagnostic se retient après les examens -->
            <div class="form-row">
              <div class="field">
                <label>Diagnostic retenu</label>
                <SelectSearch :model-value="separerValeurs(formConsult.diagnostic)" :options="optionsMultiples('DIAGNOSTIC', formConsult.diagnostic)" multiple libre placeholder="— Cocher une ou plusieurs valeurs —" @update:model-value="(v) => (formConsult.diagnostic = joindreValeurs(v))" />
              </div>
              <div class="field">
                <label>Autres pathologies associées</label>
                <SelectSearch :model-value="separerValeurs(formConsult.pathologiesAssociees)" :options="optionsMultiples('PATHOLOGIE', formConsult.pathologiesAssociees)" multiple libre placeholder="— Cocher une ou plusieurs valeurs —" @update:model-value="(v) => (formConsult.pathologiesAssociees = joindreValeurs(v))" />
              </div>
            </div>

            <!-- ══ 4. Prescription de médicaments (intégrée à la fiche) ══ -->
            <h3 class="section-title">Prescription de médicaments</h3>
            <div class="field">
              <label>Prescrire des médicaments ?</label>
              <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.prescriptionMedicaments === true }">
                    <input v-model="formConsult.prescriptionMedicaments" type="radio" :value="true" hidden /> Oui
                  </label>
                  <label class="chip" :class="{ actif: formConsult.prescriptionMedicaments === false }">
                    <input v-model="formConsult.prescriptionMedicaments" type="radio" :value="false" hidden /> Non
                  </label>
                </div>
            </div>
            <div class="field" :class="{ 'bloc-inactif': formConsult.prescriptionMedicaments !== true }">
              <p v-if="formConsult.prescriptionMedicaments !== true" class="text-muted small-note">
                Choisissez « Oui » pour prescrire des médicaments.
              </p>
              <div class="prescriptions-fiche">
                <table v-if="(consultation?.medicaments ?? []).length > 0" class="prescriptions-fiche-table">
                  <tbody>
                    <tr v-for="p in consultation.medicaments" :key="p.id">
                      <td>
                        <strong>{{ p.medicamentNom }}</strong>
                        <span class="text-muted" v-if="p.forme"> ({{ p.forme }})</span>
                        <span v-if="p.prixUnitaire != null" class="prix-ligne"> — {{ formatPrix(p.prixUnitaire) }} F</span>
                        <div class="text-muted small-note">
                          {{ detailPrescription(p) }}
                        </div>
                      </td>
                      <td style="width: 40px">
                        <button class="btn btn-danger btn-sm" title="Retirer" @click="retirerMedicament(p)">✕</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p v-else class="text-muted small-note">Aucun médicament prescrit.</p>

                <!-- Formulaire de prescription intégré à la fiche -->
                <p v-if="ficheMedError" class="alert alert-error">{{ ficheMedError }}</p>
                <div class="form-row">
                  <div class="field">
                    <label>Médicament (catalogue ou saisie libre)</label>
                    <SelectSearch
                      v-model="ficheMedId"
                      :options="optionsMedicaments"
                      placeholder="— Choisir —"
                    />
                    <input
                      v-model.trim="ficheMedNom"
                      class="search-input"
                      style="margin-top: 6px"
                      placeholder="Ou saisir librement le nom…"
                    />
                  </div>
                  <div class="field">
                    <label>Posologie <span class="requis">*</span></label>
                    <SelectSearch v-model="ficheMedPoso" :options="listesParams.POSOLOGIE.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="Ex : 1 comprimé 3x/j" />
                  </div>
                </div>
                <div class="form-row">
                  <div class="field">
                    <label>Quantité à acheter <span class="requis">*</span></label>
                    <input v-model.number="ficheMedQte" type="number" min="1" placeholder="Ex : 2" />
                    <small class="text-muted">{{ uniteDuMedicament(ficheMedId, ficheMedQte) }}</small>
                  </div>
                  <div class="field">
                    <label>Durée</label>
                    <input v-model.trim="ficheMedDuree" placeholder="Ex : 5 jours" />
                  </div>
                  <div class="field">
                    <label>&nbsp;</label>
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      style="align-self: flex-start; width: auto; white-space: nowrap"
                      :disabled="ficheMedEnCours"
                      @click="ajouterMedicamentFiche"
                    >
                      ＋ Ajouter
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- ══ 5. Issue de la consultation ══ -->
            <h3 class="section-title">Issue de la consultation</h3>
            <div class="form-row">
              <div class="field">
                <label>Sortie</label>
                <div class="chips">
                  <label v-for="o in ISSUES_SORTIE" :key="o.value" class="chip" :class="{ actif: formConsult.issueSortie === o.value }">
                    <input v-model="formConsult.issueSortie" type="radio" :value="o.value" hidden /> {{ o.label }}
                  </label>
                </div>
              </div>
              <div class="field">
                <label>Cas présumé de TB référé</label>
                <div class="chips">
                  <label class="chip" :class="{ actif: formConsult.casPresumeTB === 'A_REVOIR' }">
                    <input v-model="formConsult.casPresumeTB" type="radio" value="A_REVOIR" hidden /> À revoir
                  </label>
                  <label class="chip" :class="{ actif: formConsult.casPresumeTB === 'DECEDE' }">
                    <input v-model="formConsult.casPresumeTB" type="radio" value="DECEDE" hidden /> Décédé(e)
                  </label>
                </div>
              </div>
            </div>
            <div v-if="formConsult.issueSortie === 'MO'" class="form-row">
              <div class="field">
                <label>Durée M.O. (heures)</label>
                <input v-model.number="formConsult.moDureeHeures" type="number" min="0" />
              </div>
              <div class="field">
                <label>Durée M.O. (minutes)</label>
                <input v-model.number="formConsult.moDureeMinutes" type="number" min="0" />
              </div>
              <div class="field">
                <label>Début M.O.</label>
                <DateHeureSaisie v-model="formConsult.moDebut" />
              </div>
              <div class="field">
                <label>Fin M.O.</label>
                <DateHeureSaisie v-model="formConsult.moFin" />
              </div>
              <div class="field">
                <label>Chambre / lit</label>
                <SelectSearch v-model="formConsult.litId" :options="optionsLitsLibres" placeholder="— Choisir un lit libre —" />
              </div>
            </div>

            <!-- ══ Hospitalisation (§13) : issue « Hospitalisé(e) » → chambre + facturation à l'entrée ══ -->
            <template v-if="formConsult.issueSortie === 'HOSPITALISE'">
              <div class="form-row">
                <div class="field">
                  <label>Type d'hospitalisation</label>
                  <div class="chips">
                    <label class="chip" :class="{ actif: formConsult.typeHospitalisation === 'MISE_EN_OBSERVATION' }">
                      <input v-model="formConsult.typeHospitalisation" type="radio" value="MISE_EN_OBSERVATION" hidden /> Mise en observation (0-3 j)
                    </label>
                    <label class="chip" :class="{ actif: formConsult.typeHospitalisation === 'MOYENNE' }">
                      <input v-model="formConsult.typeHospitalisation" type="radio" value="MOYENNE" hidden /> Moyenne (3-10 j)
                    </label>
                    <label class="chip" :class="{ actif: formConsult.typeHospitalisation === 'LONGUE' }">
                      <input v-model="formConsult.typeHospitalisation" type="radio" value="LONGUE" hidden /> Longue (&gt; 10 j)
                    </label>
                  </div>
                </div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label>Durée prévue</label>
                  <input v-model.trim="formConsult.hospitalisationDuree" placeholder="Ex : 3 jours" />
                </div>
                <div class="field">
                  <label>Nombre de jours (facturation) <span class="requis">*</span></label>
                  <input v-model.number="formConsult.hospitalisationDureeJours" type="number" min="1" />
                </div>
                <div class="field">
                  <label>Chambre / lit <span class="requis">*</span></label>
                  <SelectSearch
                    v-model="formConsult.litId"
                    :options="optionsLitsLibres"
                    placeholder="— Choisir un lit libre —"
                  />
                </div>
              </div>
              <p class="small-note text-muted">
                💡 La facture (jours × tarif de la chambre) part à la caisse dès
                la sauvegarde de la fiche — le patient peut la régler à
                l'entrée ou à la sortie.
              </p>
            </template>

            <div class="form-actions">
              <button
                class="btn btn-outline"
                type="button"
                @click="imprimerFicheApercu"
              >
                🖨️ Imprimer
              </button>
              <button
                class="btn btn-primary"
                type="button"
                :disabled="savingConsult"
                @click="validerEtEnregistrer"
              >
                {{
                  savingConsult
                    ? 'Sauvegarde…'
                    : consultation?.statut === 'VALIDEE'
                      ? '💾 Sauvegarder les modifications'
                      : '💾 Sauvegarder'
                }}
              </button>
            </div>
          </form>
        </section>

        <!-- ══ Onglet 2 : Prescription de médicaments ══ -->
        <section v-else-if="onglet === 'medicaments'" class="card">
          <div class="card-header"><h2>Prescription de médicaments</h2></div>
          <!-- Plusieurs ordonnances indépendantes par consultation -->
          <div class="ordo-barre">
            <button
              v-for="o in ordonnancesConsult"
              :key="o.id"
              class="ordo-puce"
              :class="{ actif: o.id === ordonnanceActiveId, traitee: o.statut === 'TRAITEE' }"
              :title="o.statut === 'TRAITEE' ? 'Déjà délivrée par la pharmacie (non modifiable)' : o.horsClinique ? 'Achat hors de la clinique : n’apparaît pas à la pharmacie' : 'En attente à la pharmacie'"
              @click="ordonnanceActiveId = o.id"
            >
              {{ o.horsClinique && o.statut !== 'TRAITEE' ? '🏪' : '💊' }} {{ o.numero }}
              <span class="ordo-puce-etat">{{ o.statut === 'TRAITEE' ? 'délivrée' : o.horsClinique ? 'hors clinique' : 'en attente' }}</span>
              <span class="ordo-puce-nb">{{ nbMedicamentsOrdonnance(o.id) }}</span>
            </button>
            <button class="btn btn-outline btn-sm" :disabled="creationOrdonnance" @click="nouvelleOrdonnance">
              ＋ Nouvelle ordonnance
            </button>
          </div>
          <p v-if="ordonnanceActive?.statut === 'TRAITEE'" class="text-muted small-note">
            🔒 L'ordonnance {{ ordonnanceActive.numero }} a déjà été délivrée par la pharmacie : elle n'est plus modifiable.
            Pour prescrire d'autres médicaments, créez une <strong>nouvelle ordonnance</strong>.
          </p>
          <div v-if="medicamentsOrdonnance.length === 0" class="text-muted small-note">
            Aucun médicament sur cette ordonnance.
          </div>
          <div v-else class="table-wrap">
            <table v-data-table="'ConsultationView-3'">
              <thead>
                <tr>
                  <th>Médicament</th>
                  <th>Posologie</th>
                  <th>Quantité à acheter</th>
                  <th>Durée</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in medicamentsOrdonnance" :key="p.id">
                  <td><strong>{{ p.medicamentNom }}</strong><span v-if="p.forme" class="text-muted"> ({{ p.forme }})</span></td>
                  <td>{{ p.posologie || '—' }}</td>
                  <td><strong>{{ quantiteDemandee(p) }}</strong></td>
                  <td>{{ p.duree || '—' }}</td>
                  <td>
                    <button
                      v-if="ordonnanceActive?.statut !== 'TRAITEE'"
                      class="btn btn-danger btn-sm"
                      title="Retirer"
                      @click="retirerMedicament(p)"
                    >✕</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <button
            class="btn btn-outline btn-sm btn-add"
            :disabled="ordonnanceActive?.statut === 'TRAITEE'"
            @click="ouvrirAjoutMedicament"
          >
            + Ajouter un médicament{{ ordonnanceActive ? ` à ${ordonnanceActive.numero}` : '' }}
          </button>

          <!-- Le patient achète ses médicaments ailleurs : l'ordonnance ne part pas à la pharmacie de la clinique -->
          <label
            v-if="ordonnanceActive && ordonnanceActive.statut !== 'TRAITEE' && medicamentsOrdonnance.length > 0"
            class="ordo-hors-clinique"
            :class="{ actif: ordonnanceActive.horsClinique }"
          >
            <input
              type="checkbox"
              :checked="ordonnanceActive.horsClinique"
              :disabled="horsCliniqueEnCours"
              @change="(e) => basculerHorsClinique(e.target.checked)"
            />
            <span>
              🏪 <strong>Le patient achète hors de la clinique</strong>
              <small>
                {{ ordonnanceActive.horsClinique
                  ? `L'ordonnance ${ordonnanceActive.numero} n'apparaît pas à la pharmacie de la clinique : imprimez-la pour le patient.`
                  : 'Cochez si le patient va acheter ses médicaments dans une autre pharmacie : l’ordonnance ne sera pas envoyée à la pharmacie de la clinique.' }}
              </small>
            </span>
          </label>

          <!-- Ordonnance -->
          <div class="form-actions validation-row">
            <div class="ordo-save-group">
              <button class="btn btn-primary" :disabled="savingOrdo" @click="sauvegarderOrdonnance">
                💾 {{ savingOrdo ? 'Sauvegarde…' : 'Sauvegarder l\'ordonnance' }}
              </button>
              <button
                class="btn btn-outline"
                :title="ordonnanceActive ? `Imprime uniquement l'ordonnance ${ordonnanceActive.numero} (sélectionnée ci-dessus)` : ''"
                @click="imprimerOrdonnance"
              >
                🖨️ {{ ordonnanceActive && ordonnancesConsult.length > 1
                  ? `Imprimer seulement ${ordonnanceActive.numero}`
                  : 'Imprimer l\'ordonnance' }}
              </button>
              <button
                v-if="ordonnancesAvecMedicaments.length > 1"
                class="btn btn-outline"
                :title="ordonnancesAvecMedicaments.map((o) => o.numero).join(', ') + ' — 2 ordonnances par feuille A4'"
                @click="imprimerToutesOrdonnances"
              >
                🖨️ Imprimer toutes les ordonnances ({{ ordonnancesAvecMedicaments.length }})
              </button>
              <span v-if="consultation?.ordonnanceSauveeLe" class="badge badge-success ordo-saved-badge">
                ✓ Sauvegardée le {{ formatDateHeure(consultation.ordonnanceSauveeLe) }}
              </span>
            </div>
          </div>
        </section>

        <!-- ══ Onglet Soins : injection, pansement, perfusion… → module Soins ══ -->
        <section v-else-if="onglet === 'soins'" class="card">
          <div class="card-header"><h2>Prescription des soins</h2></div>
            <p class="text-muted small-note">
              Les soins prescrits apparaissent aussitôt dans le module <strong>Soins</strong>. Leurs médicaments
              partent sur une ordonnance « Soins » que l'infirmier retire à la pharmacie.
            </p>
            <div v-if="soinsPrescrits.length === 0" class="text-muted small-note">Aucun soin prescrit.</div>
            <div v-else class="table-wrap">
              <table v-data-table="'ConsultationView-4'">
                <thead>
                  <tr>
                    <th>Type de soin</th>
                    <th>Médicaments à administrer</th>
                    <th>Rythme</th>
                    <th>Instructions</th>
                    <th>Suivi</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="s in soinsPrescrits" :key="s.id">
                    <td>
                      <strong>{{ s.typeSoin }}</strong>
                      <div v-if="s.ordonnance" class="text-muted">{{ s.ordonnance.numero }}</div>
                    </td>
                    <td>
                      <div v-for="l in s.lignes" :key="l.id">
                        💊 <strong>{{ l.medicamentNom }}</strong> — {{ l.dose }} {{ l.unite }}
                        <span v-if="l.voie">({{ libelleVoie(l.voie) }})</span>
                        <span v-if="l.posologie" class="text-muted"> · {{ l.posologie }}</span>
                        <span class="text-muted"> · {{ l.quantitePharmacie }} à retirer</span>
                      </div>
                      <span v-if="!s.lignes.length" class="text-muted">—</span>
                    </td>
                    <td class="soin-nowrap">{{ s.foisParJour }} fois/jour · {{ s.dureeJours }} j</td>
                    <td>{{ s.instructions || '—' }}</td>
                    <td class="soin-nowrap">
                      <span class="badge" :class="badgeStatutSoin(s.statut)">{{ libelleStatutSoin(s.statut) }}</span>
                      <div class="text-muted">{{ s.administrations.length }}/{{ s.nbAdministrations }} faite(s)</div>
                    </td>
                    <td>
                      <button
                        v-if="s.administrations.length === 0"
                        class="btn btn-danger btn-sm"
                        title="Retirer"
                        @click="retirerSoin(s)"
                      >✕</button>
                      <button
                        v-else-if="s.statut === 'EN_COURS'"
                        class="btn btn-outline btn-sm"
                        title="Arrêter le soin"
                        @click="arreterSoin(s)"
                      >⏹ Arrêter</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <button class="btn btn-outline btn-sm btn-add" @click="ouvrirPrescriptionSoin">
              ＋ Prescrire un soin
            </button>
        </section>

        <!-- ══ Onglet 3 : Examens (laboratoire / imagerie) ══ -->
        <section v-else-if="onglet === 'examens'" class="card">
          <div class="card-header">
            <h2>Examens (laboratoire / imagerie)</h2>
            <button
              v-if="consultation && examensPrescrits.length > 0"
              class="btn btn-outline btn-sm"
              @click="apercuExamensVisible = true"
            >
              🖨️ Imprimer la demande d'examens
            </button>
          </div>
          <div class="ajout-examen">
            <div class="ajout-examen-select">
              <SelectSearch
                v-model="nouvelExamenLaboId"
                :options="optionsExamensLabo"
                placeholder="— 🔬 Laboratoire —"
                @change="(v) => { nouvelExamenId = v; nouvelExamenImagerieId = null }"
              />
            </div>
            <div class="ajout-examen-select">
              <SelectSearch
                v-model="nouvelExamenImagerieId"
                :options="optionsExamensImagerie"
                placeholder="— 🩻 Imagerie —"
                @change="(v) => { nouvelExamenId = v; nouvelExamenLaboId = null }"
              />
            </div>
            <button
              class="btn btn-outline btn-sm"
              :disabled="!nouvelExamenId || ajoutExamenEnCours"
              @click="ajouterExamen"
            >
              ＋ Ajouter
            </button>
          </div>
          <div v-if="consultation" class="ajout-examen">
            <input
              v-model.trim="nouvelExamenLibre"
              class="search-input ajout-examen-libre"
              placeholder="Ou saisir librement un examen non réalisé à la clinique (non facturable)…"
              @keyup.enter="ajouterExamenLibre"
            />
            <button
              class="btn btn-outline btn-sm"
              :disabled="!nouvelExamenLibre || ajoutExamenEnCours"
              @click="ajouterExamenLibre"
            >
              ＋ Ajouter (libre)
            </button>
          </div>
          <div v-if="detail && detail.passage.prestations.length === 0" class="text-muted small-note">
            Aucune prestation disponible pour ce service.
          </div>
          <div v-else-if="detail" class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Examen</th>
                  <th>Service</th>
                  <th>État</th>
                  <th title="Cochez si le patient fait l'examen dans un autre laboratoire / centre d'imagerie">🏪 Hors clinique</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in detail.passage.prestations" :key="l.id">
                  <td>{{ l.libelle }}</td>
                  <td>{{ l.service?.nom || '—' }}</td>
                  <td>
                    <span v-if="l.statut === 'NON_PRESCRITE'" class="badge badge-muted">Pas prescrit</span>
                    <span v-else-if="l.statut === 'EN_ATTENTE'" class="badge badge-warning">Prescrit — à payer</span>
                    <span v-else-if="l.statut === 'EXTERNE'" class="badge badge-muted" title="Examen réalisé hors clinique — non facturable">
                      Hors clinique
                    </span>
                    <span v-else class="badge badge-success">Payé</span>
                    <span v-if="l.resultatExterne" class="badge badge-success" title="Le résultat scanné est joint au dossier">
                      📎 Résultat joint
                    </span>
                  </td>
                  <!-- Le patient fait l'examen ailleurs : il ne part ni à la caisse, ni au labo / à l'imagerie -->
                  <td class="examen-hors-clinique">
                    <input
                      v-if="examenBasculable(l)"
                      type="checkbox"
                      :checked="l.statut === 'EXTERNE'"
                      :disabled="!consultation || examenHorsCliniqueEnCours === l.id || !!l.resultatExterne"
                      :title="l.statut === 'EXTERNE'
                        ? 'Fait hors de la clinique : n’apparaît ni à la caisse, ni au labo / à l’imagerie. Décochez pour le faire ici.'
                        : 'Cochez si le patient fait cet examen ailleurs : il ne sera plus à payer ni visible au labo / à l’imagerie.'"
                      @change="(e) => basculerExamenHorsClinique(l, e.target.checked)"
                    />
                    <span v-else-if="l.statut === 'EXTERNE'" title="Saisie libre : examen fait hors clinique">✔</span>
                  </td>
                  <td>
                    <button
                      v-if="resultatExamen(l) || (l.prestation?.type === 'IMAGERIE' && fichesPassage.length)"
                      class="btn btn-outline btn-sm"
                      title="Voir le résultat de l'examen"
                      @click="ouvrirResultat(l)"
                    >
                      📋 Résultat
                    </button>
                    <button
                      v-if="l.statut === 'NON_PRESCRITE' && consultation"
                      class="btn btn-outline btn-sm"
                      @click="prescrireExamen(l)"
                    >
                      ✍️ Prescrire
                    </button>
                    <!-- Examen fait hors clinique : le médecin joint le résultat scanné -->
                    <button
                      v-if="l.statut === 'EXTERNE' && !l.resultatExterne"
                      class="btn btn-primary btn-sm"
                      title="Joindre le résultat scanné (image ou PDF) rapporté par le patient"
                      @click="ouvrirJoindreResultat(l)"
                    >
                      📎 Joindre le résultat
                    </button>
                    <button
                      v-if="l.statut === 'EN_ATTENTE' && ['EXAMEN_LABO', 'IMAGERIE'].includes(l.prestation?.type) && !resultatExamen(l)"
                      class="btn btn-outline btn-sm"
                      title="Le patient a fait cet examen ailleurs : joindre son résultat (l'examen ne sera plus à payer à la caisse)"
                      @click="ouvrirJoindreResultat(l)"
                    >
                      📎 Fait ailleurs
                    </button>
                    <button
                      v-if="l.resultatExterne"
                      class="btn btn-outline btn-sm"
                      title="Voir le document joint"
                      @click="voirResultatExterne(l.id, l.libelle, true)"
                    >
                      👁️ Voir le résultat
                    </button>
                    <button
                      v-if="l.resultatExterne"
                      class="btn btn-outline btn-sm"
                      title="Remplacer le document ou corriger ses informations"
                      @click="ouvrirJoindreResultat(l)"
                    >
                      🔄 Remplacer
                    </button>
                    <button
                      v-if="(l.statut === 'EN_ATTENTE' || l.statut === 'EXTERNE') && consultation && !l.resultatExterne"
                      class="btn btn-danger btn-sm"
                      title="Retirer la prescription"
                      @click="retirerExamen(l)"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- Prescription terminée : demande d'examens à remettre au patient (examens faits ici ou ailleurs) -->
          <div v-if="consultation && examensPrescrits.length > 0" class="examens-impression">
            <span class="text-muted small-note">
              {{ examensPrescrits.length }} examen(s) prescrit(s) — le patient peut les faire à la clinique ou dans un
              autre laboratoire / centre d'imagerie.
            </span>
            <button class="btn btn-primary" @click="apercuExamensVisible = true">
              🖨️ Imprimer la demande d'examens
            </button>
          </div>

        </section>

        <!-- ══ Onglet 4 : Certificat d'arrêt de travail ══ -->
        <section v-else-if="onglet === 'certificat'" class="card">
          <div class="card-header">
            <h2>Certificat d'arrêt de travail</h2>
            <button class="btn btn-primary btn-sm" :disabled="certificatEnCours" @click="imprimerCertificat">
              {{ certificatEnCours ? 'Enregistrement…' : '🖨️ Imprimer le certificat' }}
            </button>
          </div>
          <p class="text-muted small-note">
            Le certificat reprend le modèle officiel (même texte, même style).
            À chaque impression, il est <strong>enregistré</strong> (numéro séquentiel)
            et reste réimprimable depuis la liste ci-dessous.
          </p>
          <div class="form-row">
            <div class="field">
              <label>Madame / Mademoiselle / Monsieur</label>
              <select v-model="formCertificat.civilite">
                <option value="Mme">Madame</option>
                <option value="Mlle">Mademoiselle</option>
                <option value="M.">Monsieur</option>
              </select>
            </div>
            <div class="field champ-large">
              <label>Patient(e)</label>
              <input v-model.trim="formCertificat.nomPatient" />
            </div>
            <div class="field">
              <label>Né(e) le</label>
              <DateSaisie v-model="formCertificat.dateNaissance" naissance />
            </div>
            <div class="field">
              <label>Profession</label>
              <SelectSearch v-model="formCertificat.profession" :options="listesParams.PROFESSION.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="— Choisir ou ajouter —" />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Durée de l'arrêt (jours)</label>
              <input v-model.number="formCertificat.dureeJours" type="number" min="1" max="365" />
            </div>
            <div class="field">
              <label>Du</label>
              <DateSaisie v-model="formCertificat.debut" />
            </div>
            <div class="field">
              <label>Au</label>
              <DateSaisie v-model="formCertificat.fin" />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Médecin</label>
              <input v-model.trim="formCertificat.medecin" />
            </div>
            <div class="field">
              <label>Fait à</label>
              <input v-model.trim="formCertificat.lieu" />
            </div>
            <div class="field">
              <label>Le</label>
              <DateSaisie v-model="formCertificat.dateJour" />
            </div>
          </div>
          <!-- Signature et cachet du médecin, en bas du formulaire -->
          <div class="certificat-signature">
            <CaseSignature :prescripteur-id="consultation?.medecinId ?? auth.user?.id" />
          </div>

          <h3 class="section-title">Certificats enregistrés pour ce patient</h3>
          <div v-if="certificatsEnregistres.length === 0" class="text-muted small-note">
            Aucun certificat enregistré — imprimez pour créer le premier.
          </div>
          <div v-else class="table-wrap">
            <table v-data-table="'ConsultationView-6'">
              <thead>
                <tr><th>Numéro</th><th>Établi le</th><th>Durée</th><th>Période</th><th></th></tr>
              </thead>
              <tbody>
                <tr v-for="c in certificatsEnregistres" :key="c.id">
                  <td><strong>{{ c.numero }}</strong></td>
                  <td>{{ formatDateFr(c.createdAt) }}</td>
                  <td>{{ c.dureeJours }} jour(s)</td>
                  <td>{{ formatDateFr(c.debut) }} → {{ formatDateFr(c.fin) }}</td>
                  <td>
                    <button class="btn btn-outline btn-sm" @click="rechargerCertificat(c)">🖨️ Réimprimer</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- ══ Onglet 5 : Historique médical du patient (consultations passées) ══ -->
        <section v-else-if="onglet === 'historique'" class="card">
          <div class="card-header">
            <h2>📚 Historique du patient — du plus récent au plus ancien</h2>
          </div>
          <div v-if="historiquePatient.length === 0" class="empty-state">
            Aucune consultation antérieure pour ce patient.
          </div>
          <!-- Synthèse du dossier : tout ce qui est déjà connu du patient, tous passages confondus -->
          <div v-if="historiquePatient.length > 0" class="synthese-dossier">
            <div class="synthese-bloc">
              <h3>🩺 Antécédents médicaux</h3>
              <p v-if="syntheseDossier.antecedents.length === 0" class="text-muted">Aucun antécédent renseigné.</p>
              <ul v-else>
                <li v-for="a in syntheseDossier.antecedents" :key="a">{{ a }}</li>
              </ul>
            </div>
            <div class="synthese-bloc">
              <h3>📌 Diagnostics déjà retenus</h3>
              <p v-if="syntheseDossier.diagnostics.length === 0" class="text-muted">Aucun diagnostic enregistré.</p>
              <ul v-else>
                <li v-for="d in syntheseDossier.diagnostics" :key="d.libelle">
                  <strong>{{ d.libelle }}</strong>
                  <span class="text-muted"> — {{ d.nb > 1 ? d.nb + ' fois, dernier le ' : 'le ' }}{{ formatDateFr(d.date) }}</span>
                </li>
              </ul>
            </div>
            <div class="synthese-bloc">
              <h3>🧬 Pathologies associées déjà diagnostiquées</h3>
              <p v-if="syntheseDossier.pathologies.length === 0" class="text-muted">Aucune pathologie associée.</p>
              <ul v-else>
                <li v-for="d in syntheseDossier.pathologies" :key="d.libelle">
                  <strong>{{ d.libelle }}</strong>
                  <span class="text-muted"> — {{ d.nb > 1 ? d.nb + ' fois, dernier le ' : 'le ' }}{{ formatDateFr(d.date) }}</span>
                </li>
              </ul>
            </div>
          </div>
          <!-- Dossier complet par défaut : le médecin doit voir tous les passages ; les filtres réduisent la liste -->
          <div v-if="historiquePatient.length > 0" class="toolbar">
            <FiltresPeriode v-model:debut="dossierDebut" v-model:fin="dossierFin" avec-tout />
            <div class="champ-filtre champ-souple">
              <span class="champ-libelle">Recherche</span>
              <input
                v-model="dossierRecherche"
                class="search-input"
                type="text"
                placeholder="Diagnostic, motif, N° de passage, médecin…"
              />
            </div>
            <div class="champ-filtre">
              <span class="champ-libelle">Service</span>
              <select v-model="dossierService" class="search-input" style="max-width: 200px">
                <option value="">Tous les services</option>
                <option v-for="s in dossierServices" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
            <span class="count-pill">{{ historiqueFiltre.length }} / {{ historiquePatient.length }} consultation(s)</span>
          </div>
          <div v-if="historiquePatient.length > 0 && historiqueFiltre.length === 0" class="empty-state">
            Aucune consultation ne correspond aux filtres.
          </div>
          <div v-else-if="historiquePatient.length > 0" class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date de consultation</th>
                  <th>N° de passage</th>
                  <th>Service</th>
                  <th>Médecin</th>
                  <th>Diagnostic</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="h in historiqueFiltre" :key="h.id">
                  <td>{{ formatDateFr(h.createdAt) }}</td>
                  <td>
                    <button class="btn-lien" title="Voir ce que le patient a reçu (ordonnance, examens, résultats)" @click="ouvrirHistoriqueDetail(h)">
                      {{ h.passage?.numeroOrdre || '—' }}
                    </button>
                  </td>
                  <td>{{ h.passage?.service?.nom || '—' }}</td>
                  <td>
                    <span v-if="h.medecin?.personnel">
                      Dr {{ h.medecin.personnel.nom }} {{ h.medecin.personnel.prenom }}
                    </span>
                    <span v-else class="text-muted">—</span>
                  </td>
                  <td>{{ h.diagnostic || h.motif || '—' }}</td>
                  <td>
                    <button class="btn btn-outline btn-sm" @click="ouvrirHistoriqueDetail(h)">
                      👁️ Détail
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- ══ Onglet 6 : Fiche de référence / contre-référence ══ -->
        <section v-else-if="onglet === 'reference'" class="card">
          <div class="card-header">
            <h2>📤 Fiche de référence / contre-référence (évacuation)</h2>
          </div>
          <div v-if="detail?.passage.typePatient === 'EXTERNE'" class="empty-state">
            La fiche de référence ne concerne pas les patients externes.
          </div>
          <ReferenceFiche
            v-else-if="detail"
            :passage="{
              id: detail.passage.id,
              patient: detail.passage.patient,
              service: detail.passage.service,
            }"
            :clinique-id="cliniqueId ?? undefined"
          />
        </section>
      </div>
    </main>

    <!-- Historique : détail d'un passage — grande fenêtre à onglets, chaque onglet = une feuille A4 imprimable -->
    <div v-if="historiqueDetail" class="apercu-voile"></div>
    <div v-if="historiqueDetail" class="apercu-barre hist-barre">
      <span>
        📚 Passage {{ historiqueDetail.passage?.numeroOrdre || '—' }} — {{ formatDateFr(historiqueDetail.createdAt) }} —
        {{ detail?.passage?.patient?.nom }} {{ detail?.passage?.patient?.prenom }}
      </span>
      <div class="hist-onglets">
        <button
          v-for="o in histOnglets"
          :key="o.cle"
          class="hist-onglet"
          :class="{ actif: histOnglet === o.cle }"
          @click="histOnglet = o.cle"
        >
          {{ o.label }}<span v-if="o.nb != null" class="hist-onglet-nb">{{ o.nb }}</span>
        </button>
      </div>
      <div class="apercu-barre-actions">
        <button v-if="histExamenVu" class="btn btn-outline btn-sm btn-back" @click="histExamenVu = null">← Liste des examens</button>
        <CaseSignature v-if="histFeuilleVisible" :prescripteur-id="historiqueDetail?.medecinId" class="case-signature-barre" />
        <!-- Onglet Ordonnance : réimpression au format demi-A4 (2 par page, ligne ✂) -->
        <button
          v-if="histOnglet === 'ordonnance' && histOrdonnances.length"
          class="btn btn-primary btn-sm"
          @click="imprimerOrdonnancesHistorique()"
        >
          🖨️ {{ histOrdonnances.length > 1 ? `Imprimer toutes les ordonnances (${histOrdonnances.length})` : 'Imprimer l\'ordonnance' }}
        </button>
        <button
          v-else-if="histFeuilleVisible && histOnglet !== 'ordonnance'"
          class="btn btn-primary btn-sm"
          @click="lancerImpression('historique')"
        >
          🖨️ Imprimer (A4)
        </button>
        <button class="btn btn-outline btn-sm btn-back" @click="historiqueDetail = null">✖ Fermer</button>
      </div>
    </div>

    <!-- Examens hors clinique : simple tableau à l'écran (pas de feuille A4), avec le bouton pour joindre le résultat -->
    <div v-if="historiqueDetail && histOnglet === 'externes'" class="hist-panneau">
      <h2>📎 Examens réalisés hors clinique</h2>
      <p class="text-muted small-note">
        Le patient rapporte le résultat d'un examen fait ailleurs : joignez ici le document scanné (image ou PDF).
      </p>
      <div v-if="!histExternes.length" class="empty-state">
        Aucun examen hors clinique pour ce passage. Ajoutez-en un ci-dessous pour y joindre le résultat.
      </div>
      <div v-else class="table-wrap">
        <table v-data-table="'ConsultationView-7'">
          <thead>
            <tr>
              <th>Examen</th>
              <th>Date de l'examen</th>
              <th>Réalisé à</th>
              <th>Conclusion</th>
              <th>Résultat</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in histExternes" :key="e.id">
              <td>
                <strong>{{ e.libelle }}</strong>
                <div v-if="e.statut === 'EN_ATTENTE'" class="text-muted">Prescrit à la clinique, non réalisé ici</div>
              </td>
              <td>{{ e.resultatExterne?.dateExamen ? formatDateFr(e.resultatExterne.dateExamen) : '—' }}</td>
              <td>{{ e.resultatExterne?.lieu || '—' }}</td>
              <td class="hist-texte">{{ e.resultatExterne?.conclusion || '—' }}</td>
              <td>
                <span v-if="e.resultatExterne" class="badge badge-success" :title="e.resultatExterne.nomFichier">✓ Joint</span>
                <span v-else class="badge badge-warning">Non joint</span>
              </td>
              <td class="hist-actions">
                <!-- Le patient rapporte souvent le résultat à une visite suivante : on le joint d'ici -->
                <button v-if="!e.resultatExterne" class="btn btn-primary btn-sm" @click="joindreDepuisHistorique(e)">
                  📎 Joindre le résultat
                </button>
                <template v-else>
                  <button class="btn btn-outline btn-sm" @click="voirResultatExterne(e.id, e.libelle, true)">👁️ Voir</button>
                  <button class="btn btn-outline btn-sm" @click="ouvrirJoindreResultat(e)">🔄 Remplacer</button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Examen fait ailleurs et non listé : le médecin l'ajoute puis joint le résultat -->
      <div class="hist-ajout">
        <input
          v-model.trim="nouvelExamenExterne"
          class="search-input"
          placeholder="Autre examen fait hors clinique (ex : SCANNER THORACIQUE)…"
          @keyup.enter="ajouterExamenExterneHistorique"
        />
        <button
          class="btn btn-outline btn-sm"
          :disabled="!nouvelExamenExterne || ajoutExterneEnCours"
          @click="ajouterExamenExterneHistorique"
        >
          ＋ Ajouter et joindre le résultat
        </button>
      </div>
    </div>

    <!-- Onglets 2 et 3 : tableau des examens du passage, avec le bouton « Voir le résultat » -->
    <div v-if="historiqueDetail && ['labo', 'imagerie'].includes(histOnglet) && !histExamenVu" class="hist-panneau">
      <h2>{{ histOnglet === 'labo' ? '🔬 Examens de laboratoire' : "🩻 Examens d'imagerie" }}</h2>
      <p class="text-muted small-note">
        Tous les examens prescrits sur ce passage. Cliquez sur « Voir le résultat » pour afficher le compte rendu et l'imprimer.
      </p>
      <div v-if="!histTableauExamens.length" class="empty-state">
        Aucun examen {{ histOnglet === 'labo' ? 'de laboratoire' : "d'imagerie" }} prescrit ni réalisé pour ce passage.
      </div>
      <div v-else class="table-wrap">
        <table v-data-table="'ConsultationView-8'">
          <thead>
            <tr>
              <th>Examen</th>
              <th>État</th>
              <th>Date</th>
              <th>Validé par</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in histTableauExamens" :key="x.cle">
              <td><strong>{{ x.libelle }}</strong></td>
              <td><span class="badge" :class="x.classe">{{ x.etat }}</span></td>
              <td>{{ x.date ? formatDateFr(x.date) : '—' }}</td>
              <td>{{ x.validePar || '—' }}</td>
              <td class="hist-actions">
                <button v-if="x.resultat" class="btn btn-primary btn-sm" @click="histExamenVu = x.resultat">
                  👁️ Voir le résultat
                </button>
                <span v-else class="text-muted">Pas encore de résultat</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Masquée pendant l'impression des ordonnances demi-A4 (sinon elle sortirait aussi) -->
    <div v-if="histFeuilleVisible && zoneImpression !== 'ordonnance'" id="hist-print">
      <div class="ordo-ex-a4 hist-a4">
        <div class="fiche-a4-head">
          <h1>{{ cliniqueNom }}</h1>
          <p v-if="cliniqueAdresse">{{ cliniqueAdresse }}</p>
        </div>
        <div class="fiche-a4-titre">{{ histOnglets.find((o) => o.cle === histOnglet)?.titre }}</div>

        <!-- En-tête commun : identité du patient et du passage -->
        <div class="ordo-ex-infos">
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Patient</span>
            <span>
              <strong>{{ detail?.passage?.patient?.nom }} {{ detail?.passage?.patient?.prenom }}</strong>
              ({{ detail?.passage?.patient?.age ?? '—' }} ans, {{ detail?.passage?.patient?.sexe ?? '—' }})
            </span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Code dossier patient</span>
            <span>{{ detail?.passage?.patient?.code }}</span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">N° de passage</span>
            <span>{{ historiqueDetail.passage?.numeroOrdre || '—' }} — {{ formatDateFr(historiqueDetail.createdAt) }}</span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Service</span>
            <span>{{ historiqueDetail.passage?.service?.nom || '—' }}</span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Médecin</span>
            <span>{{ histMedecin }}</span>
          </div>
        </div>

        <!-- ══ Onglet 1 : résultat de la consultation ══ -->
        <template v-if="histOnglet === 'consultation'">
          <h2 class="fiche-a4-section">CONSTANTES</h2>
          <p class="fiche-a4-ligne">
            Poids : {{ historiqueDetail.passage?.poids ?? '—' }} kg &nbsp;&nbsp; Taille : {{ historiqueDetail.passage?.taille || '—' }} cm
            &nbsp;&nbsp; Température : {{ historiqueDetail.passage?.temperature ?? '—' }} °C &nbsp;&nbsp; Pouls : {{ historiqueDetail.passage?.pouls ?? '—' }}
          </p>
          <p class="fiche-a4-ligne">
            TA bras gauche : {{ historiqueDetail.passage?.tensionGauche || '—' }} &nbsp;&nbsp; TA bras droit : {{ historiqueDetail.passage?.tensionDroite || '—' }}
            &nbsp;&nbsp; IMC :
            <!-- Ancien dossier sans IMC enregistré : recalculé à partir du poids et de la taille du passage -->
            <span
              class="imc-historique"
              :class="histImcClasse ? `imc-texte-${histImcClasse.niveau}` : histImc && histMineur ? 'imc-texte-enfant' : ''"
            >
              {{ histImc || '—' }}<template v-if="histImc"> kg/m²</template>
              <template v-if="histImcClasse"> ({{ histImcClasse.libelle }})</template>
              <template v-else-if="histImc && histMineur"> (Enfant : se référer au Z-score)</template>
            </span>
          </p>

          <h2 class="fiche-a4-section">ANTÉCÉDENTS</h2>
          <p class="fiche-a4-ligne">Traitement médicamenteux antérieur / en cours : {{ historiqueDetail.traitementAnterieur || '—' }}</p>
          <p class="fiche-a4-ligne">
            HTA : {{ ouiNon(historiqueDetail.hta) }} &nbsp;&nbsp; Diabète : {{ ouiNon(historiqueDetail.diabete) }}
            &nbsp;&nbsp; Tabac : {{ ouiNon(historiqueDetail.tabac) }} &nbsp;&nbsp; Alcool : {{ ouiNon(historiqueDetail.alcool) }}
          </p>
          <p class="fiche-a4-ligne">Antécédents médicaux : {{ historiqueDetail.antecedentsMedicaux || '—' }}</p>
          <p class="fiche-a4-ligne">
            Antécédents chirurgicaux : {{ ouiNon(historiqueDetail.chirurgie) }}
            <template v-if="historiqueDetail.antecedentsChirurgicaux"> — {{ historiqueDetail.antecedentsChirurgicaux }}</template>
          </p>

          <h2 class="fiche-a4-section">EXAMEN CLINIQUE</h2>
          <p class="fiche-a4-ligne">Motif de consultation : {{ historiqueDetail.motif || '—' }}</p>
          <p class="fiche-a4-ligne">Examen physique : {{ historiqueDetail.observation || '—' }}</p>

          <h2 class="fiche-a4-section">EXAMENS COMPLÉMENTAIRES</h2>
          <p class="fiche-a4-ligne">
            TDR paludisme : {{ historiqueDetail.tdrPaludisme || '—' }} &nbsp;&nbsp; Goutte épaisse : {{ historiqueDetail.goutteEpaisse || '—' }}
            &nbsp;&nbsp; Test VIH réalisé : {{ ouiNon(historiqueDetail.cdipRealise) }}
          </p>
          <p class="fiche-a4-ligne">
            Taux d'hémoglobine : {{ historiqueDetail.tauxHemoglobine || '—' }} &nbsp;&nbsp; Syphilis : {{ historiqueDetail.testSyphilis || '—' }}
            &nbsp;&nbsp; Hépatite : {{ historiqueDetail.testHepatite || '—' }}
          </p>
          <p class="fiche-a4-ligne">
            Glycémie : à jeun {{ historiqueDetail.glycemieAjeun || '—' }} / non à jeun {{ historiqueDetail.glycemieNonAjeun || '—' }}
          </p>
          <p class="fiche-a4-ligne">Autres examens demandés : {{ historiqueDetail.autresExamens || '—' }}</p>

          <h2 class="fiche-a4-section">DIAGNOSTIC</h2>
          <p class="fiche-a4-ligne">Diagnostic retenu : <strong>{{ historiqueDetail.diagnostic || '—' }}</strong></p>
          <p class="fiche-a4-ligne">Autres pathologies associées : {{ historiqueDetail.pathologiesAssociees || '—' }}</p>

          <h2 class="fiche-a4-section">ISSUE DE LA CONSULTATION</h2>
          <p class="fiche-a4-ligne">
            {{ LIBELLES_ISSUE[historiqueDetail.issueSortie] || historiqueDetail.issueSortie || 'Retour à domicile' }}
            <template v-if="historiqueDetail.hospitalisation">
              — Hospitalisation
              <template v-if="historiqueDetail.hospitalisationDureeJours">({{ historiqueDetail.hospitalisationDureeJours }} jour(s))</template>
            </template>
          </p>
        </template>

        <!-- ══ Onglet 2 : résultat de l'examen de laboratoire choisi dans le tableau ══ -->
        <template v-else-if="histOnglet === 'labo'">
          <div v-if="histExamenVu?.type === 'labo'" class="hist-bloc">
            <h2 class="fiche-a4-section">
              {{ histExamenVu.item.libelle }} — {{ histExamenVu.item.statut === 'VALIDE' ? 'validé' : 'en cours' }}
            </h2>
            <table v-if="histExamenVu.item.lignes?.length" class="ordo-ex-table">
              <thead>
                <tr><th>Paramètre</th><th>Résultat</th><th>Unité</th><th>Normes</th></tr>
              </thead>
              <tbody>
                <tr v-for="lg in histExamenVu.item.lignes" :key="lg.id">
                  <td>{{ lg.parametre || '—' }}</td>
                  <td><strong>{{ lg.valeur || '—' }}</strong></td>
                  <td>{{ lg.unite || '—' }}</td>
                  <td>{{ lg.normes || '—' }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else class="fiche-a4-ligne">Résultats non encore saisis.</p>
            <p v-if="histExamenVu.item.conclusion" class="fiche-a4-ligne">
              <strong>Conclusion :</strong> {{ histExamenVu.item.conclusion }}
            </p>
            <p v-if="histExamenVu.item.validePar?.personnel" class="fiche-a4-ligne hist-valide">
              Validé par {{ histExamenVu.item.validePar.personnel.nom }} {{ histExamenVu.item.validePar.personnel.prenom }}
              <template v-if="histExamenVu.item.valideLe"> le {{ formatDateFr(histExamenVu.item.valideLe) }}</template>
            </p>
          </div>
        </template>

        <!-- ══ Onglet 3 : résultat de l'examen d'imagerie choisi dans le tableau ══ -->
        <template v-else-if="histOnglet === 'imagerie'">
          <div v-if="histExamenVu?.type === 'imagerie'" class="hist-bloc">
            <h2 class="fiche-a4-section">
              {{ histExamenVu.item.libelle }} — {{ histExamenVu.item.statut === 'VALIDE' ? 'validé' : 'en cours' }}
            </h2>
            <p v-if="histExamenVu.item.indication" class="fiche-a4-ligne"><strong>Indication :</strong> {{ histExamenVu.item.indication }}</p>
            <p v-if="histExamenVu.item.technique" class="fiche-a4-ligne"><strong>Technique :</strong> {{ histExamenVu.item.technique }}</p>
            <p v-if="histExamenVu.item.resultat" class="fiche-a4-ligne hist-texte"><strong>Résultat :</strong> {{ histExamenVu.item.resultat }}</p>
            <p v-if="histExamenVu.item.conclusion" class="fiche-a4-ligne hist-texte"><strong>Conclusion :</strong> {{ histExamenVu.item.conclusion }}</p>
            <p v-if="histExamenVu.item.validePar?.personnel" class="fiche-a4-ligne hist-valide">
              Validé par {{ histExamenVu.item.validePar.personnel.nom }} {{ histExamenVu.item.validePar.personnel.prenom }}
              <template v-if="histExamenVu.item.valideLe"> le {{ formatDateFr(histExamenVu.item.valideLe) }}</template>
            </p>
          </div>
          <div v-else-if="histExamenVu?.type === 'fiche'" class="hist-bloc">
            <h2 class="fiche-a4-section">{{ histExamenVu.item.libelleType }} — {{ formatDateFr(histExamenVu.item.createdAt) }}</h2>
            <p class="fiche-a4-ligne hist-texte" v-html="marquerValeurs(histExamenVu.item.texte, histExamenVu.item.valeurs)"></p>
          </div>
        </template>

        <!-- ══ Onglet 4 : ordonnance ══ -->
        <template v-else>
          <p v-if="!histMedicaments.length" class="hist-vide">Aucun médicament prescrit lors de ce passage.</p>
          <div v-for="g in histOrdonnances" :key="g.cle" class="hist-bloc">
            <h2 class="fiche-a4-section">
              {{ g.numero ? `Ordonnance N° ${g.numero}` : 'Ordonnance' }}
              <template v-if="g.statut"> — {{ g.statut === 'TRAITEE' ? 'délivrée par la pharmacie' : 'non délivrée' }}</template>
              <button
                v-if="histOrdonnances.length > 1"
                class="btn btn-outline btn-sm hist-imprimer-une"
                @click="imprimerOrdonnancesHistorique(g)"
              >
                🖨️ Imprimer seulement {{ g.numero || 'celle-ci' }}
              </button>
            </h2>
            <table class="ordo-ex-table">
              <thead>
                <tr><th>Médicament</th><th>Posologie</th><th>Quantité</th><th>Durée</th></tr>
              </thead>
              <tbody>
                <tr v-for="m in g.medicaments" :key="m.id">
                  <td>
                    <strong>{{ m.medicamentNom }}</strong>
                    <template v-if="m.forme"> ({{ m.forme }})</template>
                  </td>
                  <td>{{ m.posologie || '—' }}</td>
                  <td>{{ m.quantite || '—' }}</td>
                  <td>{{ m.duree || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div class="ordo-ex-sign">
          <div class="ordo-ex-sign-date">Imprimé le {{ formatDate(new Date()) }}</div>
          <div class="ordo-ex-sign-doc">
            <p>Le médecin : {{ histMedecin }}</p>
            <BlocSignature :prescripteur-id="historiqueDetail?.medecinId" compact>
              <div class="fiche-a4-cachet">Signature et cachet</div>
            </BlocSignature>
          </div>
        </div>
      </div>
    </div>

    <!-- Modale : joindre le résultat scanné d'un examen hors clinique -->
    <div v-if="ligneJoindre" class="modal-backdrop doc-externe-voile">
      <div class="modal">
        <h2>📎 Résultat de l'examen — {{ ligneJoindre.libelle }}</h2>
        <p class="text-muted small-note">
          Scannez le résultat rapporté par le patient (ou prenez-le en photo), puis choisissez le fichier.
          Formats acceptés : image (JPG, PNG) ou PDF, 7 Mo maximum.
        </p>
        <p v-if="ligneJoindre.statut === 'EN_ATTENTE'" class="alert-info-examen">
          ℹ️ Cet examen était prescrit à la clinique. En joignant un résultat, il sera marqué
          <strong>« fait hors clinique »</strong> et ne sera plus à payer à la caisse.
        </p>
        <div class="field">
          <label>Fichier du résultat <span v-if="ligneJoindre.resultatExterne">(laisser vide pour garder le document actuel)</span><span v-else class="requis">*</span></label>
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" @change="onFichierResultat" />
          <span v-if="formJoindre.nomFichier" class="text-muted">
            ✓ {{ formJoindre.nomFichier }} ({{ formJoindre.tailleLisible }})
          </span>
          <span v-else-if="ligneJoindre.resultatExterne" class="text-muted">
            Document actuel : {{ ligneJoindre.resultatExterne.nomFichier }}
          </span>
        </div>
        <div class="form-row">
          <div class="field">
            <label>Date de l'examen</label>
            <DateSaisie v-model="formJoindre.dateExamen" />
          </div>
          <div class="field">
            <label>Réalisé à (laboratoire, centre…)</label>
            <input v-model.trim="formJoindre.lieu" placeholder="Ex : CHU de Cocody" />
          </div>
        </div>
        <div class="field">
          <label>Conclusion / résultat principal</label>
          <textarea v-model.trim="formJoindre.conclusion" rows="3" placeholder="Résumé du résultat (facultatif)"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="ligneJoindre = null">✖ Annuler</button>
          <button class="btn btn-primary" :disabled="joindreEnCours" @click="enregistrerResultatExterne">
            {{ joindreEnCours ? 'Enregistrement…' : '💾 Enregistrer le fichier' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Visionneuse du document joint (au-dessus de tout, y compris de l'historique) -->
    <div v-if="documentExterne" class="modal-backdrop doc-externe-voile">
      <div class="modal doc-externe">
        <h2>📎 {{ documentExterne.libelle }}</h2>
        <p class="text-muted small-note">
          {{ documentExterne.nomFichier }}
          <template v-if="documentExterne.dateExamen"> · examen du {{ formatDateFr(documentExterne.dateExamen) }}</template>
          <template v-if="documentExterne.lieu"> · {{ documentExterne.lieu }}</template>
        </p>
        <p v-if="documentExterne.conclusion" class="historique-diag">Conclusion : {{ documentExterne.conclusion }}</p>
        <div class="doc-externe-zone">
          <img v-if="documentExterne.typeMime.startsWith('image/')" :src="documentExterne.url" :alt="documentExterne.libelle" />
          <iframe v-else :src="documentExterne.url" title="Résultat de l'examen"></iframe>
        </div>
        <div class="modal-actions">
          <button
            v-if="documentExterne.supprimable"
            class="btn btn-danger"
            title="Supprimer le document joint"
            @click="supprimerResultatExterne"
          >
            🗑️ Supprimer
          </button>
          <a class="btn btn-outline" :href="documentExterne.url" :download="documentExterne.nomFichier">⬇️ Télécharger</a>
          <button class="btn btn-outline" @click="ouvrirDocumentExterne">🖨️ Ouvrir / imprimer</button>
          <button class="btn btn-primary" @click="fermerDocumentExterne">✖ Fermer</button>
        </div>
      </div>
    </div>

    <!-- Modale : résultat d'examen (labo / imagerie) -->
    <div v-if="resultatVisible" class="modal-backdrop">
      <div class="modal">
        <h2>📋 Résultat d'examen — {{ resultatCourant?.exam?.libelle || resultatCourant?.libelle }}</h2>
        <template v-if="resultatCourant?.type === 'LABO'">
          <table class="resultat-table">
            <thead>
              <tr>
                <th>Paramètre</th>
                <th>Résultat</th>
                <th>Unité</th>
                <th>Normes</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(lg, i) in resultatCourant.exam.lignes" :key="i">
                <td>{{ lg.parametre || '—' }}</td>
                <td><strong>{{ lg.valeur || '—' }}</strong></td>
                <td>{{ lg.unite || '—' }}</td>
                <td>{{ lg.normes || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <p class="resultat-conclusion">
            <strong>Conclusion :</strong> {{ resultatCourant.exam.conclusion || '—' }}
          </p>
        </template>
        <template v-else-if="resultatCourant?.type === 'IMAGERIE'">
          <template v-if="resultatCourant.exam">
            <p><strong>Indication :</strong> {{ resultatCourant.exam.indication || '—' }}</p>
            <p><strong>Technique :</strong> {{ resultatCourant.exam.technique || '—' }}</p>
            <p><strong>Résultat :</strong> {{ resultatCourant.exam.resultat || '—' }}</p>
            <p class="resultat-conclusion">
              <strong>Conclusion :</strong> {{ resultatCourant.exam.conclusion || '—' }}
            </p>
          </template>

          <!-- Fiches d'échographie du passage (texte complet établi par l'imagerie) -->
          <div v-if="fichesPassage.length" class="resultat-fiches">
            <h3>📄 Fiches d'échographie du passage</h3>
            <div v-for="f in fichesPassage" :key="f.id" class="resultat-fiche">
              <p class="resultat-fiche-titre">
                {{ f.libelleType }} — {{ new Date(f.createdAt).toLocaleDateString('fr-FR') }}
                <span v-if="f.medecin?.personnel" class="text-muted">
                  · Dr {{ f.medecin.personnel.nom }} {{ f.medecin.personnel.prenom }}
                </span>
              </p>
              <p class="resultat-fiche-texte" v-html="marquerValeurs(f.texte, f.valeurs)"></p>
            </div>
          </div>
        </template>
        <p v-if="resultatCourant?.exam.valideLe" class="text-muted small-note">
          Validé le {{ new Date(resultatCourant.exam.valideLe).toLocaleString('fr-FR') }}
          <template v-if="auteurExamen(resultatCourant.exam)"> par {{ auteurExamen(resultatCourant.exam) }}</template>
        </p>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="resultatVisible = false">✖ Fermer</button>
        </div>
      </div>
    </div>

    <!-- Modale : ajout médicament -->
    <div v-if="ajoutVisible" class="modal-backdrop">
      <div class="modal">
        <h2>Prescrire un médicament</h2>
        <p v-if="ajoutError" class="alert alert-error">{{ ajoutError }}</p>
        <form @submit.prevent="confirmerAjoutMedicament">
          <div class="field">
            <label>
              Médicament (catalogue)
              <span v-if="estInterne" class="text-muted"> — uniquement les médicaments disponibles</span>
            </label>
            <SelectSearch
              v-model="ajoutMedicamentId"
              :options="optionsMedicaments"
              placeholder="— Saisie libre ci-dessous —"
              @change="onMedicamentChoisi"
            />
          </div>
          <div class="field">
            <label>Nom du médicament (saisie libre)</label>
            <input v-model.trim="ajoutNom" placeholder="Ex : Paracétamol 500 mg" />
          </div>
          <div class="form-row">
            <div class="field">
              <label>Posologie <span class="requis">*</span></label>
              <SelectSearch v-model="ajoutPosologie" :options="listesParams.POSOLOGIE.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="Ex : 1 comprimé 3x/j" />
            </div>
            <div class="field">
              <label>Quantité à acheter <span class="requis">*</span></label>
              <input v-model.number="ajoutQuantite" type="number" min="1" placeholder="Ex : 2" />
              <small class="text-muted">{{ uniteDuMedicament(ajoutMedicamentId, ajoutQuantite) }}</small>
            </div>
            <div class="field">
              <label>Durée</label>
              <input v-model.trim="ajoutDuree" placeholder="Ex : 4 jours" />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="ajoutVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary" :disabled="ajoutEnCours">
              {{ ajoutEnCours ? 'Ajout…' : 'Ajouter' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modale : prescription d'un soin -->
    <div v-if="soinVisible" class="modal-backdrop">
      <div class="modal modal-soin">
        <h2>💉 Prescrire un soin</h2>
        <p v-if="soinErreur" class="alert alert-error">{{ soinErreur }}</p>
        <form @submit.prevent="confirmerSoin">
          <div class="form-row">
            <div class="field">
              <label>Type de soin <span class="requis">*</span></label>
              <SelectSearch
                v-model="formSoin.typeSoinId"
                :options="listesParams.TYPE_SOIN.map((x) => ({ value: x.id, label: x.libelle }))"
                placeholder="— Choisir le type de soin —"
              />
            </div>
            <div class="field">
              <label>Fois par jour <span class="requis">*</span></label>
              <input v-model.number="formSoin.foisParJour" type="number" min="1" max="24" required />
            </div>
            <div class="field">
              <label>Durée (jours) <span class="requis">*</span></label>
              <input v-model.number="formSoin.dureeJours" type="number" min="1" max="365" required />
            </div>
          </div>
          <p class="text-muted small-note">
            Soit <strong>{{ totalAdministrationsSoin }}</strong> administration(s) à confirmer par l'infirmier.
          </p>

          <h3 class="section-title">Médicaments à administrer</h3>
          <p v-if="optionsConsommables.length === 0" class="text-muted small-note">
            Aucun médicament consommable disponible en stock.
          </p>
          <!-- Saisie d'un médicament (champs avec libellés) + « Ajouter » → tableau en dessous -->
          <div class="soin-saisie">
            <div class="field">
              <label>Médicament consommable <span class="requis">*</span></label>
              <SelectSearch v-model="ligneSaisie.medicamentId" :options="optionsConsommables" placeholder="— Choisir —" />
            </div>
            <div class="field">
              <label>Qté par prise <span class="requis">*</span></label>
              <input v-model.trim="ligneSaisie.dose" placeholder="1, 1/2" @keydown.enter.prevent="ajouterLigneSoin" />
            </div>
            <div class="field">
              <label>Unité</label>
              <SelectSearch
                v-model="ligneSaisie.unite"
                :options="UNITES_SOIN.map((u) => ({ value: u, label: u }))"
                libre
                brut
                placeholder="ampoule"
              />
            </div>
            <div class="field">
              <label>Voie</label>
              <SelectSearch v-model="ligneSaisie.voie" :options="VOIES_SOIN" placeholder="— Voie —" />
            </div>
            <div class="field">
              <label>Posologie</label>
              <SelectSearch
                v-model="ligneSaisie.posologie"
                :options="listesParams.POSOLOGIE.map((x) => ({ value: x.libelle, label: x.libelle }))"
                libre
                placeholder="matin et soir"
              />
            </div>
            <div class="field">
              <label>À retirer</label>
              <input
                v-model.number="ligneSaisie.quantitePharmacie"
                type="number"
                min="1"
                title="Unités à retirer à la pharmacie pour tout le traitement"
                @input="ligneSaisie.quantiteManuelle = true"
                @keydown.enter.prevent="ajouterLigneSoin"
              />
            </div>
            <div class="field soin-saisie-bouton">
              <button type="button" class="btn btn-primary" @click="ajouterLigneSoin">＋ Ajouter</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="soin-tableau">
              <thead>
                <tr>
                  <th>Médicament consommable</th>
                  <th>Qté par prise</th>
                  <th>Unité</th>
                  <th>Voie</th>
                  <th>Posologie</th>
                  <th>À retirer</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(l, i) in formSoin.lignes" :key="i">
                  <td><strong>{{ nomConsommable(l.medicamentId) }}</strong></td>
                  <td>{{ l.dose }}</td>
                  <td>{{ l.unite || '—' }}</td>
                  <td>{{ l.voie ? libelleVoie(l.voie) : '—' }}</td>
                  <td>{{ l.posologie || '—' }}</td>
                  <td>
                    <input
                      v-model.number="l.quantitePharmacie"
                      class="soin-qte"
                      type="number"
                      min="1"
                      title="Unités à retirer à la pharmacie"
                      @input="l.quantiteManuelle = true"
                    />
                  </td>
                  <td>
                    <button type="button" class="btn btn-danger btn-sm" title="Retirer ce médicament" @click="formSoin.lignes.splice(i, 1)">✕</button>
                  </td>
                </tr>
                <tr v-if="formSoin.lignes.length === 0">
                  <td colspan="7" class="text-muted soin-vide">
                    Aucun médicament ajouté (un pansement peut s'en passer).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="field">
            <label>Instructions complémentaires</label>
            <textarea v-model.trim="formSoin.instructions" rows="2" placeholder="Ex : injecter lentement, surveiller la tension…" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="soinVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary" :disabled="soinEnCours">
              {{ soinEnCours ? 'Enregistrement…' : '💾 Prescrire le soin' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modale : aperçu des ordonnances (demi-A4 : deux par page, séparées par la ligne ✂) -->
    <div v-if="apercuVisible" class="modal-backdrop">
      <div class="modal modal-a4">
        <h2>
          📋 {{ numerosImpr.length > 1
            ? `Aperçu de toutes les ordonnances : ${numerosImpr.join(', ')}`
            : `Aperçu de l'ordonnance${numerosImpr[0] ? ' ' + numerosImpr[0] : ''}` }}
        </h2>
        <div v-for="(o, i) in ordonnancesImpr" :key="i" class="ordo-a4 apercu-a4">
          <div class="ordo-a4-head">
            <img :src="logoClinique" alt="Logo" class="ordo-a4-logo" />
            <div class="ordo-a4-titre">
              <h1>{{ cliniqueNom }}</h1>
              <p v-if="cliniqueAdresse">{{ cliniqueAdresse }}</p>
            </div>
            <div class="ordo-a4-date">
              <div>Date : {{ formatDate(o.date) }}</div>
              <div>N° ordre : {{ o.passage?.numeroOrdre }}</div>
              <div v-if="o.numero">Ordonnance : {{ o.numero }}</div>
            </div>
          </div>
          <h2 class="ordo-a4-title">ORDONNANCE MÉDICALE<span v-if="o.total > 1" class="ordo-a4-page">{{ o.page > 1 ? `suite ${o.page}/${o.total}` : `${o.page}/${o.total}` }}</span></h2>
          <div class="ordo-a4-infos">
            <div><strong>Patient :</strong> {{ o.patient?.nom }} {{ o.patient?.prenom }}</div>
            <div><strong>Âge :</strong> {{ o.patient?.age || '—' }} ans &nbsp;·&nbsp; <strong>Sexe :</strong> {{ o.patient?.sexe === 'M' ? 'Masculin' : o.patient?.sexe === 'F' ? 'Féminin' : '—' }}</div>
            <div><strong>Code :</strong> {{ o.patient?.code }}</div>
            <div><strong>Médecin :</strong> {{ o.medecinNom }}</div>
          </div>

          <table class="ordo-a4-table">
            <thead>
              <tr>
                <th>N°</th>
                <th>Médicament</th>
                <th>Posologie</th>
                <th>Quantité</th>
                <th>Durée</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="o.medicaments.length === 0">
                <td colspan="5" class="ordo-a4-vide">Aucun médicament prescrit.</td>
              </tr>
              <tr v-for="(m, j) in o.medicaments" :key="m.id">
                <td>{{ o.decalage + j + 1 }}</td>
                <td>
                  <strong>{{ m.medicamentNom }}</strong>
                  <span v-if="m.forme" class="ordo-a4-sous"> ({{ m.forme }})</span>
                </td>
                <td>{{ m.posologie || '—' }}</td>
                <td>{{ m.quantite || '—' }}</td>
                <td>{{ m.duree || '—' }}</td>
              </tr>
            </tbody>
          </table>

          <div class="ordo-a4-footer">
            <div class="ordo-a4-signature">
              <BlocSignature :prescripteur-id="o.medecinId" compact>Signature et cachet du médecin</BlocSignature>
            </div>
            <div class="ordo-a4-merci">Merci de votre visite.</div>
          </div>
          <div v-if="i % 2 === 0" class="ordo-a4-cut" aria-hidden="true">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂</div>
        </div>
        <div class="modal-actions">
          <CaseSignature :prescripteur-id="consultation?.medecinId" class="case-signature-gauche" />
          <button class="btn btn-outline" @click="apercuVisible = false">✖ Fermer</button>
          <button class="btn btn-primary" @click="imprimerNavigateur">🖨️ Imprimer (A4)</button>
        </div>
      </div>
    </div>

    <!-- Aperçu flottant avant impression (fiche ou ordonnance d'examens) -->
    <div v-if="apercuFicheVisible || apercuExamensVisible" class="apercu-voile"></div>
    <div v-if="apercuFicheVisible || apercuExamensVisible" class="apercu-barre">
      <span>
        👁️ {{ apercuFicheVisible ? 'Aperçu de la fiche' : 'Aperçu de la demande d\'examens' }} — vérifiez avant
        d'imprimer
      </span>
      <div class="apercu-barre-actions">
        <CaseSignature :prescripteur-id="consultation?.medecinId" class="case-signature-barre" />
        <button class="btn btn-primary btn-sm" @click="imprimerDepuisApercu">🖨️ Imprimer</button>
        <button
          class="btn btn-outline btn-sm btn-back"
          @click="apercuFicheVisible = false; apercuExamensVisible = false"
        >
          Fermer
        </button>
      </div>
    </div>

    <!-- Fiche de consultation imprimable (A4, format papier) -->
    <div
      v-if="passageCourant && (zoneImpression === 'fiche' || apercuFicheVisible)"
      id="fiche-print"
      :class="{ 'apercu-flottant': apercuFicheVisible }"
    >
      <div class="fiche-a4">
        <div class="fiche-a4-head">
          <h1>{{ cliniqueNom }}</h1>
          <p v-if="cliniqueAdresse">{{ cliniqueAdresse }}</p>
        </div>
        <h2 class="fiche-a4-titre">FICHE DE CONSULTATION CURATIVE</h2>

        <!-- Données administratives -->
        <h2 class="fiche-a4-section">DONNÉES ADMINISTRATIVES</h2>
        <p class="fiche-a4-ligne">Numéro d'ordre : <strong>{{ passageCourant.numeroOrdre }}</strong></p>
        <p class="fiche-a4-ligne">
          Mode d'entrée :
          {{ caseCoche(formConsult.modeEntree === 'VENUE_DIRECTE') }} Venue du même &nbsp;&nbsp;
          {{ caseCoche(formConsult.modeEntree === 'REFERE_CENTRE') }} Référée d'un centre de santé<br />
          {{ caseCoche(formConsult.modeEntree === 'AUTRE') }} Autre : {{ formConsult.modeEntreeAutre }} &nbsp;&nbsp;
          {{ caseCoche(formConsult.modeEntree === 'REFERE_MEDECIN') }} Référée par un médecin/praticien
        </p>
        <p class="fiche-a4-ligne">
          Nom : <strong>{{ passageCourant.patient.nom }}</strong> &nbsp;&nbsp;&nbsp;
          Prénoms : <strong>{{ passageCourant.patient.prenom }}</strong>
        </p>
        <p class="fiche-a4-ligne">
          Profession : {{ formConsult.profession }} &nbsp;&nbsp;&nbsp;
          Nationalité : {{ formConsult.nationalite }}
        </p>
        <p class="fiche-a4-ligne">
          Âge : <strong>{{ passageCourant.patient.age }} ans</strong> &nbsp;&nbsp;&nbsp;
          Tranche d'âge :
          <span v-for="t in TRANCHES_AGE" :key="t">{{ caseCoche(trancheAge === t) }} {{ t }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">
          Sexe :
          {{ caseCoche(passageCourant.patient.sexe === 'F') }} Féminin &nbsp;&nbsp;
          {{ caseCoche(passageCourant.patient.sexe === 'M') }} Masculin
        </p>
        <p class="fiche-a4-ligne">
          En cours de scolarisation :
          <span v-for="o in OUI_NON_NA" :key="o">{{ caseCoche(formConsult.scolarisation === o) }} {{ o }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">Résidence habituelle : {{ formConsult.residenceHabituelle }}</p>
        <p class="fiche-a4-ligne">Résidence actuelle : {{ formConsult.residenceActuelle }}</p>
        <p class="fiche-a4-ligne">
          Statut conjugal :
          <span v-for="o in STATUTS_CONJUGAUX" :key="o">{{ caseCoche(formConsult.statutConjugal === o) }} {{ o }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">
          Type de population :
          <span v-for="o in TYPES_POPULATION" :key="o">{{ caseCoche(formConsult.typePopulation === o) }} {{ o }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">
          Autres populations à haut risque : {{ caseCoche(formConsult.populationsRisque === 'Oui') }} Oui
          {{ caseCoche(formConsult.populationsRisque === 'Non') }} Non
        </p>
        <p class="fiche-a4-ligne">Contacts téléphoniques : {{ formConsult.telephone }}</p>
        <p class="fiche-a4-ligne">
          Protection sociale :
          <span v-for="o in PROTECTIONS_SOCIALES" :key="o">{{ caseCoche(formConsult.protectionSociale === o) }} {{ o }} &nbsp;</span>
        </p>

        <!-- Antécédents -->
        <h2 class="fiche-a4-section">ANTÉCÉDENTS</h2>
        <p class="fiche-a4-ligne">Traitement médicamenteux antérieur / en cours : {{ traitementAnterieurTexte(formConsult.traitementAnterieurOuiNon, formConsult) || '' }}</p>
        <p class="fiche-a4-ligne">
          Médicaux : HTA : {{ caseCoche(formConsult.hta === true) }} Oui {{ caseCoche(formConsult.hta === false) }} Non &nbsp;&nbsp;
          DIABÈTE : {{ caseCoche(formConsult.diabete === true) }} Oui {{ caseCoche(formConsult.diabete === false) }} Non<br />
          Autres : {{ formConsult.antecedentsMedicaux }}
        </p>
        <p class="fiche-a4-ligne">
          Chirurgicaux : {{ caseCoche(formConsult.chirurgie === true) }} Oui {{ caseCoche(formConsult.chirurgie === false) }} Non
          <span v-if="formConsult.chirurgie === true"> — {{ chirurgieTexte(formConsult) }}</span>
        </p>
        <p v-if="!patientMasculin" class="fiche-a4-ligne">Gynéco-obstétricaux : DDR : {{ formConsult.ddr }} &nbsp;&nbsp;
          Grossesse en cours : {{ caseCoche(formConsult.grossesseEnCours === true) }} Oui {{ caseCoche(formConsult.grossesseEnCours === false) }} Non</p>
        <p class="fiche-a4-ligne">
          Modes de vie : Tabac : {{ caseCoche(formConsult.tabac === true) }} Oui {{ caseCoche(formConsult.tabac === false) }} Non &nbsp;&nbsp;
          Alcool : {{ caseCoche(formConsult.alcool === true) }} Oui {{ caseCoche(formConsult.alcool === false) }} Non
        </p>
        <p class="fiche-a4-ligne">Type de suivi : {{ formConsult.typeSuivi }} &nbsp;&nbsp; Consultant : {{ formConsult.consultantType }}</p>

        <!-- Examen clinique -->
        <h2 class="fiche-a4-section">EXAMEN CLINIQUE ET CONSTANTES PHYSIQUES DU PATIENT</h2>
        <p class="fiche-a4-ligne">Motifs de consultation : {{ formConsult.motif }}</p>
        <p class="fiche-a4-ligne">
          Constantes physiques : Poids : {{ formConsult.poids }} kg &nbsp; Taille : {{ formConsult.taille }} cm &nbsp;
          IMC : {{ imcCalcule || formConsult.imc }} kg/m²
          <template v-if="classerImc(imcCalcule || formConsult.imc, passageCourant?.patient?.age)">
            ({{ classerImc(imcCalcule || formConsult.imc, passageCourant?.patient?.age).libelle }})
          </template>
          &nbsp; Z-score : {{ formConsult.zscore }}<br />
          Température : {{ formConsult.temperature }} °C &nbsp; Fréquence respiratoire : {{ formConsult.frequenceRespiratoire }} cycles/min<br />
          TA : {{ formConsult.tension }} mmHg &nbsp; Pouls : {{ formConsult.pouls }} batt/min<br />
          Périmètre brachial : {{ formConsult.perimetreBrachial }} cm &nbsp; Périmètre crânien : {{ formConsult.perimetreCranien }} cm
        </p>
        <p class="fiche-a4-ligne">
          Recherche active de la tuberculose :
          <span v-for="o in OUI_NON_NA" :key="o">{{ caseCoche(formConsult.rechercheTB === o) }} {{ o }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">Examen physique : {{ formConsult.observation }}</p>
        <p class="fiche-a4-ligne">Diagnostic retenu : <strong>{{ formConsult.diagnostic }}</strong></p>
        <p class="fiche-a4-ligne">Autres pathologies associées : {{ formConsult.pathologiesAssociees }}</p>

        <h2 class="fiche-a4-section">EXAMENS COMPLÉMENTAIRES</h2>
        <p class="fiche-a4-ligne">
          TDR Paludisme : {{ caseCoche(formConsult.tdrPaludisme === 'positif') }} positif
          {{ caseCoche(formConsult.tdrPaludisme === 'négatif') }} Négatif
          {{ caseCoche(formConsult.tdrPaludisme === 'non réalisé') }} Non réalisé
          {{ caseCoche(formConsult.tdrPaludisme === 'NA') }} NA<br />
          Goutte épaisse : {{ caseCoche(formConsult.goutteEpaisse === 'positive') }} positive
          {{ caseCoche(formConsult.goutteEpaisse === 'négative') }} Négative
          {{ caseCoche(formConsult.goutteEpaisse === 'non réalisée') }} Non réalisée
          {{ caseCoche(formConsult.goutteEpaisse === 'NA') }} NA
        </p>
        <p class="fiche-a4-ligne">
          MILDA Enfant de 12 à 59 mois : Éligible :
          <span v-for="o in OUI_NON_NA" :key="o">{{ caseCoche(formConsult.mildaEligible === o) }} {{ o }} &nbsp;</span>
          &nbsp; Remise :
          <span v-for="o in OUI_NON_NA" :key="o">{{ caseCoche(formConsult.mildaRemise === o) }} {{ o }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">
          CDIP proposé : {{ caseCoche(formConsult.cdipPropose === true) }} Oui {{ caseCoche(formConsult.cdipPropose === false) }} Non &nbsp;&nbsp;
          CDIP réalisé : {{ caseCoche(formConsult.cdipRealise === true) }} Oui {{ caseCoche(formConsult.cdipRealise === false) }} Non
        </p>
        <p class="fiche-a4-ligne">Code dépistage client : {{ formConsult.codeDepistage }}</p>
        <p class="fiche-a4-ligne">Glycémie : à jeun {{ formConsult.glycemieAjeun }} / non à jeun {{ formConsult.glycemieNonAjeun }}</p>
        <p class="fiche-a4-ligne">
          Taux d'hémoglobine : {{ formConsult.tauxHemoglobine }} g/dl &nbsp;&nbsp; Test de syphilis : {{ formConsult.testSyphilis }} &nbsp;&nbsp;
          Test d'hépatite : {{ formConsult.testHepatite }}
        </p>
        <p class="fiche-a4-ligne">Autres examens : {{ formConsult.autresExamens }}</p>

        <!-- Conduite à tenir -->
        <h2 class="fiche-a4-section">CONDUITE À TENIR — TRAITEMENT</h2>
        <p class="fiche-a4-ligne">Médicaments, posologie, voie d'administration, durée ; conseils hygiéno-diététiques :</p>
        <p class="fiche-a4-texte">{{ textePrescriptions || '—' }}</p>

        <!-- Issue -->
        <h2 class="fiche-a4-section">ISSUE DE LA CONSULTATION</h2>
        <p class="fiche-a4-ligne">
          Sortie :
          <span v-for="o in ISSUES_SORTIE" :key="o.value">{{ caseCoche(formConsult.issueSortie === o.value) }} {{ o.label }} &nbsp;</span>
        </p>
        <p class="fiche-a4-ligne">
          Cas présumé de TB référé :
          {{ caseCoche(formConsult.casPresumeTB === 'A_REVOIR') }} À revoir &nbsp;&nbsp;
          {{ caseCoche(formConsult.casPresumeTB === 'DECEDE') }} Décédé(e)
        </p>
        <p class="fiche-a4-ligne" v-if="formConsult.issueSortie === 'MO'">
          Si M.O. préciser la durée : {{ formConsult.moDureeHeures }} h {{ formConsult.moDureeMinutes }} mn<br />
          Date et heure de début M.O. : {{ formConsult.moDebut }} &nbsp;&nbsp;
          Date et heure de fin M.O. : {{ formConsult.moFin }}<br />
          Chambre / lit : {{ optionsLitsLibres.find((o) => o.value === formConsult.litId)?.label ?? '—' }}
        </p>

        <!-- Signature et cachet -->
        <div class="fiche-a4-sign">
          <div class="fiche-a4-sign-date">
            Fait le {{ formatDate(new Date()) }}
          </div>
          <div class="fiche-a4-sign-doc">
            <p>Le médecin : {{ nomPrescripteur }}</p>
            <BlocSignature :prescripteur-id="consultation?.medecinId" compact>
              <div class="fiche-a4-cachet">Signature et cachet</div>
            </BlocSignature>
          </div>
        </div>
      </div>
    </div>

    <!-- Ordonnance d'examens imprimable (A4, navigateur) -->
    <div v-if="(apercuExamensVisible || zoneImpression === 'examens') && detail" id="ordo-examens-print" class="apercu-flottant">
      <div class="ordo-ex-a4">
        <div class="fiche-a4-head">
          <h1>{{ cliniqueNom }}</h1>
          <p v-if="cliniqueAdresse">{{ cliniqueAdresse }}</p>
        </div>
        <div class="fiche-a4-titre">Demande d'examens</div>

        <div class="ordo-ex-infos">
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Patient</span>
            <span>
              <strong>{{ detail.passage.patient.nom }} {{ detail.passage.patient.prenom }}</strong>
              ({{ detail.passage.patient.age ?? '—' }} ans, {{ detail.passage.patient.sexe ?? '—' }})
            </span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Code dossier patient</span>
            <span>{{ detail.passage.patient.code }}</span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">N° d'ordre</span>
            <span>{{ detail.passage.numeroOrdre }}</span>
          </div>
          <div class="fiche-a4-ligne">
            <span class="ordo-ex-label">Médecin prescripteur</span>
            <span>{{ nomPrescripteur }}</span>
          </div>
          <div v-if="renseignementsCliniques" class="fiche-a4-ligne">
            <span class="ordo-ex-label">Renseignements cliniques</span>
            <span>{{ renseignementsCliniques }}</span>
          </div>
        </div>

        <table class="ordo-ex-table">
          <thead>
            <tr>
              <th>Examen</th>
              <th>Type</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in examensPrescrits" :key="l.id">
              <td>{{ l.libelle }}</td>
              <td>{{ typeExamen(l) }}</td>
              <td>
                <span v-if="estFait(l)" class="ordo-ex-fait">✓ Déjà fait</span>
                <span v-else class="ordo-ex-reste">● Reste à faire</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div class="ordo-ex-sign">
          <div class="ordo-ex-sign-date">Fait le {{ formatDate(new Date()) }}</div>
          <div class="ordo-ex-sign-doc">
            <p>Le médecin : {{ nomPrescripteur }}</p>
            <BlocSignature :prescripteur-id="consultation?.medecinId" compact>
              <div class="fiche-a4-cachet">Signature et cachet</div>
            </BlocSignature>
          </div>
        </div>
      </div>
    </div>

    <!-- Ordonnances imprimables : une demi-page A4 chacune, deux par page séparées par la ligne ✂ -->
    <div v-if="ordonnancesImpr.length && zoneImpression === 'ordonnance'" id="ordo-print">
      <div v-for="(o, i) in ordonnancesImpr" :key="i" class="ordo-a4" :class="{ 'ordo-a4-bas': i % 2 === 1 }">
        <div class="ordo-a4-head">
          <img :src="logoClinique" alt="Logo" class="ordo-a4-logo" />
          <div class="ordo-a4-titre">
            <h1>{{ cliniqueNom }}</h1>
            <p v-if="cliniqueAdresse">{{ cliniqueAdresse }}</p>
          </div>
          <div class="ordo-a4-date">
            <div>Date : {{ formatDate(o.date) }}</div>
            <div>N° ordre : {{ o.passage.numeroOrdre }}</div>
            <div v-if="o.numero">Ordonnance : {{ o.numero }}</div>
          </div>
        </div>
        <h2 class="ordo-a4-title">ORDONNANCE MÉDICALE<span v-if="o.total > 1" class="ordo-a4-page">{{ o.page > 1 ? `suite ${o.page}/${o.total}` : `${o.page}/${o.total}` }}</span></h2>
        <div class="ordo-a4-infos">
          <div><strong>Patient :</strong> {{ o.patient.nom }} {{ o.patient.prenom }}</div>
          <div><strong>Âge :</strong> {{ o.patient.age || '—' }} ans &nbsp;·&nbsp; <strong>Sexe :</strong> {{ o.patient.sexe === 'M' ? 'Masculin' : o.patient.sexe === 'F' ? 'Féminin' : '—' }}</div>
          <div><strong>Code :</strong> {{ o.patient.code }}</div>
          <div><strong>Médecin :</strong> {{ o.medecinNom }}</div>
        </div>

        <table class="ordo-a4-table">
          <thead>
            <tr>
              <th>N°</th>
              <th>Médicament</th>
              <th>Posologie</th>
              <th>Quantité</th>
              <th>Durée</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="o.medicaments.length === 0">
              <td colspan="5" class="ordo-a4-vide">Aucun médicament prescrit.</td>
            </tr>
            <tr v-for="(m, j) in o.medicaments" :key="m.id">
              <td>{{ o.decalage + j + 1 }}</td>
              <td>
                <strong>{{ m.medicamentNom }}</strong>
                <span v-if="m.forme" class="ordo-a4-sous"> ({{ m.forme }})</span>
              </td>
              <td>{{ m.posologie || '—' }}</td>
              <td>{{ m.quantite || '—' }}</td>
              <td>{{ m.duree || '—' }}</td>
            </tr>
          </tbody>
        </table>

        <div class="ordo-a4-footer">
          <div class="ordo-a4-signature">
            <BlocSignature :prescripteur-id="o.medecinId" compact>Signature et cachet du médecin</BlocSignature>
          </div>
          <div class="ordo-a4-merci">Merci de votre visite.</div>
        </div>
        <!-- Ligne de découpe sous l'ordonnance du haut : sépare les deux moitiés de la feuille -->
        <div v-if="i % 2 === 0" class="ordo-a4-cut" aria-hidden="true">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂</div>
      </div>
    </div>

    <!-- ============ Certificat d'arrêt de travail (modèle officiel, A4) ============ -->
    <div v-if="zoneImpression === 'certificat'" id="certificat-print">
      <div class="certificat-a4">
        <!-- En-tête (comme l'original) : logo, nom de la clinique, téléphone -->
        <header class="cert-entete">
          <img :src="logoParametre || logoCertificat" alt="Logo" class="cert-logo" />
          <div class="cert-entete-texte">
            <div class="cert-clinique">{{ cliniqueNom }}</div>
            <div class="cert-coord">Tel : {{ cliniqueTel || TEL_CERTIFICAT }}</div>
          </div>
          <!-- Numéro du certificat enregistré (CERT-0001…) -->
          <div class="cert-logo-equilibre cert-numero">
            <span v-if="numeroCertificat">N° {{ numeroCertificat }}</span>
          </div>
        </header>

        <h1 class="cert-titre">Certificat d'arrêt de travail</h1>

        <div class="cert-corps">
          <p>
            Je soussigné(e), <span class="cert-val">{{ formCertificat.medecin || 'Dr ……………………………' }}</span>,
            Médecin traitant au <span class="cert-val">{{ cliniqueNom }}</span>, certifie avoir examiné ce jour :
          </p>

          <p class="cert-ident">
            <span v-for="(c, i) in ['Mme', 'Mlle', 'M.']" :key="c">
              <span :class="formCertificat.civilite === c ? 'cert-civ-choisie' : 'cert-civ'">{{ c }}</span>
              <span v-if="i < 2" class="cert-civ"> / </span>
            </span>
            : <span class="cert-val cert-nom">{{ formCertificat.nomPatient || '…………………………………………' }}</span>
          </p>

          <p class="cert-ident cert-deux-colonnes">
            <span>
              Né(e) le :
              <span class="cert-val">{{
                /^\d{4}-\d{2}-\d{2}/.test(formCertificat.dateNaissance || '')
                  ? formatDateFr(formCertificat.dateNaissance)
                  : formCertificat.dateNaissance || '……………………'
              }}</span>
            </span>
            <span>Profession : <span class="cert-val">{{ formCertificat.profession || '……………………' }}</span></span>
          </p>

          <p>
            Après examen clinique, l'état de santé de l'intéressé(e) nécessite un arrêt de travail de :
            <span class="cert-val">{{ formCertificat.dureeJours || '……' }}</span>
            (<span class="cert-val">{{ nombreEnLettres(Number(formCertificat.dureeJours) || 0) }}</span>) jours.
          </p>

          <p>
            Période de l'arrêt : du <span class="cert-val">{{ formatDateFr(formCertificat.debut) }}</span>
            au <span class="cert-val">{{ formatDateFr(formCertificat.fin) }}</span>, sous réserve de l'évolution
            de son état de santé et en l'absence de toute complication.
          </p>

          <p>
            Cet arrêt de travail est prescrit afin de permettre au patient de bénéficier du repos nécessaire à son
            rétablissement.
          </p>

          <p>
            En foi de quoi, le présent certificat est délivré à l'intéressé(e) pour servir et valoir ce que de droit.
          </p>
        </div>

        <!-- Date, puis signature à droite (comme l'original) -->
        <div class="cert-fin">
          <p class="cert-fait">
            Fait à <span class="cert-val">{{ lieuCertificat }}</span>,
            le <span class="cert-val">{{ formatDateFr(formCertificat.dateJour) }}</span>
          </p>
          <div class="cert-medecin">
            <div class="cert-medecin-titre">LE MÉDECIN TRAITANT</div>
            <div class="cert-medecin-nom">{{ formCertificat.medecin }}</div>
            <BlocSignature :prescripteur-id="certificatPrescripteurId">
              <div class="cert-cachet"></div>
            </BlocSignature>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import DateHeureSaisie from '../components/DateHeureSaisie.vue'
import DateSaisie from '../components/DateSaisie.vue'
import FiltresHeureUtilisateur from '../components/FiltresHeureUtilisateur.vue'
import FiltresPeriode from '../components/FiltresPeriode.vue'
import { jourLocal } from '../utils/dates'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import http from '../api/http'
import { marquerValeurs } from '../utils/texteFiche'
import { confirmer, toastError, toastSuccess } from '../utils/notifications'
import { attendreImages } from '../utils/impression'
import logoClinique from '../assets/logoclinique.jpeg'
// Certificat d'arrêt : logo, lieu et téléphone du modèle officiel (CERTIFICAT ARRET T.docx)
import logoCertificat from '../assets/logo-certificat.jpeg'
const LIEU_CERTIFICAT = 'Bloléquin'
const TEL_CERTIFICAT = '27 24 45 26 01'
/** Logo paramétré (Paramétrage → Paramètres → image de connexion), sinon logo du modèle. */
const logoParametre = ref('')
import SelectSearch from '../components/SelectSearch.vue'
import BlocSignature from '../components/BlocSignature.vue'
import CaseSignature from '../components/CaseSignature.vue'
import { quantiteDemandee, uniteVenteTexte } from '../utils/quantite'
import {
  UNITES_SOIN,
  VOIES_SOIN,
  badgeStatutSoin,
  libelleStatutSoin,
  libelleVoie,
  quantiteSuggeree,
} from '../utils/soins'
import ReferenceFiche from '../components/ReferenceFiche.vue'

const auth = useAuthStore()
// Onglets autorisés par utilisateur (Paramétrage → Utilisateurs) : codes CONSULTATION.<ONGLET>
const voirOnglet = (cle) => auth.canAccessOnglet(`CONSULTATION.${cle.toUpperCase()}`)
const router = useRouter()

const cliniqueId = computed(() => auth.user?.clinique?.id ?? null)
const cliniqueNom = computed(() => auth.user?.clinique?.nom || 'Gestion Clinique')
const cliniqueAdresse = ref('')
const cliniqueTel = computed(() => auth.user?.clinique?.telephone || '')

const todayLabel = computed(() =>
  new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
)

// Recherche + passage courant
const recherche = ref('')
const resultats = ref([])
const passageCourant = ref(null)
const detail = ref(null)
const consultation = ref(null)
let rechercheTimer = null

// ── File d'attente des médecins (affectation automatique) ──
const estMedecin = computed(() => auth.user?.role?.code === 'MEDECIN')
const disponibilite = ref('INDISPONIBLE')
const file = ref({ enAttente: [], terminees: [] })
const vueFile = ref('attente')
let affectationOuverteId = ref(null)
let pingTimer = null
const filtreJourFile = ref(new Date().toISOString().slice(0, 10))

// Filtres facultatifs : heures et utilisateur (combinables avec la date)
const fileHeureDebut = ref('')
const fileHeureFin = ref('')
const fileUtilisateur = ref('')

async function chargerFile() {
  if (!estMedecin.value) return
  try {
    const { data } = await http.get('/consultations/moi', {
      params: {
        jour: filtreJourFile.value || undefined,
        heureDebut: fileHeureDebut.value || undefined,
        heureFin: fileHeureFin.value || undefined,
      },
    })
    disponibilite.value = data.disponibilite
    file.value = { enAttente: data.enAttente ?? [], terminees: data.terminees ?? [] }
  } catch {
    /* file vide */
  }
}

async function basculerDisponibilite() {
  const cible = disponibilite.value === 'DISPONIBLE' ? 'INDISPONIBLE' : 'DISPONIBLE'
  try {
    const { data } = await http.put('/consultations/disponibilite', { disponibilite: cible })
    disponibilite.value = data.disponibilite
    toastSuccess(cible === 'DISPONIBLE' ? 'Vous êtes disponible — les patients non affectés vous sont redistribués.' : 'Vous êtes indisponible.')
    await chargerFile()
  } catch (e) {
    toastError(e.response?.data?.message || 'Changement de disponibilité impossible.')
  }
}

async function consulterAffectation(a) {
  try {
    await http.post(`/consultations/affectations/${a.id}/ouvrir`)
    affectationOuverteId.value = a.id
  } catch {
    /* l'ouverture est tolérante */
  }
  passageCourant.value = {
    id: a.passage.id,
    numeroOrdre: a.passage.numeroOrdre,
    statut: a.passage.statut,
    patient: a.passage.patient,
    service: a.passage.service,
    consultable: true,
  }
  resultats.value = []
  await chargerDetail()
}

/** Rouvre le dossier d'une consultation terminée (prescriptions encore possibles). */
async function ouvrirTerminee(a) {
  affectationOuverteId.value = null // déjà TERMINE : rien à refermer
  passageCourant.value = {
    id: a.passage.id,
    numeroOrdre: a.passage.numeroOrdre,
    statut: 'ACTIF',
    patient: a.passage.patient,
    service: a.passage.service,
    consultable: true,
  }
  resultats.value = []
  await chargerDetail()
}

// Onglets de la consultation
const ONGLETS_CONSULTATION = ['fiche', 'medicaments', 'soins', 'examens', 'certificat', 'historique', 'reference']
const onglet = ref(auth.premierOnglet('CONSULTATION', ONGLETS_CONSULTATION))

// ── Certificat d'arrêt de travail (modèle officiel) ──
const formCertificat = reactive({
  civilite: 'Mme',
  nomPatient: '',
  dateNaissance: '',
  profession: '',
  dureeJours: 7,
  debut: '',
  fin: '',
  medecin: '',
  lieu: '',
  dateJour: '',
})

function nombreEnLettres(n) {
  // Conversion simple des nombres 1-365 en lettres (français)
  const unites = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
    'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf']
  const dizaines = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix']
  if (n < 20) return unites[n]
  if (n < 100) {
    const d = Math.floor(n / 10)
    const u = n % 10
    if (u === 0) return dizaines[d]
    if (d === 7 || d === 9) return `${dizaines[d - 1]}-${unites[10 + u]}`
    return `${dizaines[d]}-${unites[u]}`
  }
  if (n < 1000) {
    const c = Math.floor(n / 100)
    const r = n % 100
    const cent = c === 1 ? 'cent' : `${unites[c]} cent${c > 1 ? 's' : ''}`
    return r === 0 ? cent : `${cent} ${nombreEnLettres(r)}`
  }
  return String(n)
}

/** Date de naissance déduite de l'âge (aujourd'hui − âge), comme à l'Accueil. */
function naissanceDepuisAge(age) {
  const n = parseInt(age, 10)
  if (isNaN(n) || n < 0 || n > 150) return ''
  const d = new Date()
  d.setFullYear(d.getFullYear() - n)
  return d.toISOString().slice(0, 10)
}

function initCertificat() {
  const p = detail.value?.passage?.patient
  const personnel = auth.user?.personnel
  const aujourdHui = new Date()
  const iso = (d) => d.toISOString().slice(0, 10)
  const fin = new Date(aujourdHui)
  fin.setDate(fin.getDate() + (Number(formCertificat.dureeJours) || 7) - 1)
  Object.assign(formCertificat, {
    civilite: p?.sexe === 'M' ? 'M.' : 'Mme',
    nomPatient: p ? `${p.nom} ${p.prenom}` : '',
    // Comme le modèle : « Né(e) le ». Patient enregistré avec l'âge seulement →
    // date déduite de l'âge (même règle qu'à l'Accueil), modifiable par le médecin.
    dateNaissance: p?.dateNaissance ? p.dateNaissance.slice(0, 10) : naissanceDepuisAge(p?.age),
    profession: p?.profession ?? '',
    dureeJours: formCertificat.dureeJours || 7,
    debut: iso(aujourdHui),
    fin: iso(fin),
    medecin: personnel ? `Dr ${personnel.nom} ${personnel.prenom}` : '',
    lieu: LIEU_CERTIFICAT,
    dateJour: iso(aujourdHui),
  })
}

watch(() => formCertificat.dureeJours, (duree) => {
  if (!formCertificat.debut) return
  const debut = new Date(formCertificat.debut)
  const fin = new Date(debut)
  fin.setDate(fin.getDate() + (Number(duree) || 1) - 1)
  formCertificat.fin = fin.toISOString().slice(0, 10)
})

watch(onglet, (o) => {
  if (o === 'certificat') {
    initCertificat()
    chargerCertificats()
  }
})

const certificatsEnregistres = ref([])
/**
 * « Fait à » : Bloléquin par défaut. Les anciens certificats reprenaient le nom
 * ou l'adresse de la clinique (« Centre médical… », « Abidjan… ») : remplacés.
 */
const lieuCertificat = computed(() => {
  const l = (formCertificat.lieu || '').trim()
  const c = auth.user?.clinique
  if (!l || l === (c?.nom || '').trim() || l === (c?.adresse || '').trim() || /centre m[ée]dical/i.test(l)) {
    return LIEU_CERTIFICAT
  }
  return l
})

/** Numéro du certificat imprimé (CERT-0001…), affiché en haut à droite. */
const numeroCertificat = ref('')
// Prescripteur du certificat imprimé : le médecin qui l'établit, ou celui d'un certificat réimprimé
const certificatPrescripteurId = ref(null)
const certificatEnCours = ref(false)

/** Charge les certificats déjà établis pour cette consultation. */
async function chargerCertificats() {
  if (!consultation.value) return
  try {
    const { data } = await http.get(`/consultations/${consultation.value.id}/certificats-arret`)
    certificatsEnregistres.value = data ?? []
  } catch {
    certificatsEnregistres.value = []
  }
}

/** Recharge un certificat enregistré dans le formulaire pour le réimprimer. */
function rechargerCertificat(c) {
  Object.assign(formCertificat, {
    civilite: c.civilite,
    nomPatient: c.nomPatient,
    dateNaissance:
      c.dateNaissance ||
      detail.value?.passage?.patient?.dateNaissance?.slice(0, 10) ||
      naissanceDepuisAge(detail.value?.passage?.patient?.age),
    profession: c.profession ?? '',
    dureeJours: c.dureeJours,
    debut: c.debut ? c.debut.slice(0, 10) : '',
    fin: c.fin ? c.fin.slice(0, 10) : '',
    medecin: c.medecin,
    lieu: c.lieu ?? '',
    dateJour: new Date(c.createdAt).toISOString().slice(0, 10),
  })
  numeroCertificat.value = c.numero ?? ''
  certificatPrescripteurId.value = c.medecinId ?? null
  onglet.value = 'certificat'
  lancerImpression('certificat')
}

async function imprimerCertificat() {
  // Le formulaire n'est PAS réinitialisé ici : on imprime ce que le médecin a saisi
  // Enregistrement du certificat (numéro séquentiel, horodaté, médecin tracé)
  certificatEnCours.value = true
  try {
    // Si la fiche n'a pas encore été enregistrée, on crée la consultation
    // pour pouvoir y rattacher le certificat.
    if (!consultation.value) {
      const { data } = await http.post(`/consultations/passages/${passageCourant.value.id}`, {})
      consultation.value = data
    }
    const { data: cert } = await http.post(`/consultations/${consultation.value.id}/certificat-arret`, {
      civilite: formCertificat.civilite,
      nomPatient: formCertificat.nomPatient || detail.value?.passage?.patient?.nom || '',
      dateNaissance: formCertificat.dateNaissance || undefined,
      profession: formCertificat.profession || undefined,
      dureeJours: Number(formCertificat.dureeJours) || 1,
      debut: formCertificat.debut,
      fin: formCertificat.fin,
      medecin: formCertificat.medecin,
      lieu: lieuCertificat.value,
    })
    numeroCertificat.value = cert?.numero ?? ''
    certificatPrescripteurId.value = cert?.medecinId ?? auth.user?.id ?? null
    await chargerCertificats()
    toastSuccess('Certificat enregistré — prêt pour l’impression.')
  } catch (e) {
    toastError(e.response?.data?.message || 'Enregistrement du certificat impossible.')
  } finally {
    certificatEnCours.value = false
  }
  lancerImpression('certificat')
}

/** Date au format jj/mm/aaaa (format du certificat officiel). */
function formatDateFr(d) {
  if (!d) return '……/……/……'
  const date = new Date(d)
  if (isNaN(date.getTime())) return '……/……/……'
  const p = (n) => String(n).padStart(2, '0')
  return `${p(date.getDate())}/${p(date.getMonth() + 1)}/${date.getFullYear()}`
}

// Formulaire consultation (fiche curative)
const formConsult = reactive({})
const savingConsult = ref(false)

const OUI_NON_NA = ['Oui', 'Non', 'NA']
// NA : non applicable (enfant…) ou non renseigné
const STATUTS_CONJUGAUX = ['Marié(e)', 'Concubinage', 'Célibataire', 'Séparé(e)', 'Veuf/Veuve', 'Autre', 'NA']
const TYPES_POPULATION = ['Population générale', 'TS', 'OEV', 'HSH', 'PC']
const PROTECTIONS_SOCIALES = ['Non assuré', 'CMU', 'Assurance privée (AP)', 'CMU + AP', 'Indigent']
// Une seule issue à la fois (l'hospitalisation en fait partie)
const ISSUES_SORTIE = [
  { value: 'DOMICILE', label: 'Retour à domicile' },
  { value: 'HOSPITALISE', label: 'Hospitalisé(e)' },
  { value: 'MO', label: 'M.O.' },
  { value: 'REFERE_INTERNE', label: 'Référé(e) en interne' },
  { value: 'REFERE_EXTERNE', label: 'Référé(e) externe' },
]

const TRANCHES_AGE = ['0–4 ans', '5–9 ans', '10–14 ans', '15–19 ans', '20–24 ans', '25–49 ans', '50 ans et plus']

/**
 * IMC calculé automatiquement : poids (kg) ÷ taille (m)² — champ grisé de la fiche.
 * La taille est saisie en cm à l'accueil (ex. 165) ; une taille en m (1,65) reste acceptée.
 */
const imcCalcule = computed(() => {
  const nombre = (v) => Number(String(v ?? '').replace(',', '.'))
  const poids = nombre(formConsult.poids)
  let taille = nombre(formConsult.taille)
  if (!poids || !taille) return ''
  if (taille > 3) taille = taille / 100
  return (poids / (taille * taille)).toFixed(1)
})

/**
 * Classification OMS de l'IMC (adultes uniquement : chez l'enfant, on se réfère au Z-score).
 * niveau : « bas » (bleu, inférieur à la normale), « normal » (vert), « haut » (rouge, supérieur).
 */
const CLASSES_IMC = [
  { max: 16, niveau: 'bas', libelle: 'Maigreur sévère' },
  { max: 17, niveau: 'bas', libelle: 'Maigreur modérée' },
  { max: 18.5, niveau: 'bas', libelle: 'Maigreur légère' },
  { max: 25, niveau: 'normal', libelle: 'Corpulence normale' },
  { max: 30, niveau: 'haut', libelle: 'Surpoids' },
  { max: 35, niveau: 'haut', libelle: 'Obésité de classe I' },
  { max: 40, niveau: 'haut', libelle: 'Obésité de classe II' },
  { max: Infinity, niveau: 'haut', libelle: 'Obésité de classe III' },
]

function classerImc(valeur, age) {
  const imc = Number(String(valeur ?? '').replace(',', '.'))
  if (!imc || (age != null && age !== '' && Number(age) < 18)) return null
  return CLASSES_IMC.find((c) => imc < c.max)
}

const patientMineur = computed(() => {
  const age = passageCourant.value?.patient?.age
  return age != null && age !== '' && Number(age) < 18
})
const imcClasse = computed(() => classerImc(imcCalcule.value, passageCourant.value?.patient?.age))
/** IMC (kg/m²) à partir d'un poids et d'une taille (en cm, ou en m). */
function calculerImc(poidsBrut, tailleBrute) {
  const nombre = (v) => Number(String(v ?? '').replace(',', '.'))
  const poids = nombre(poidsBrut)
  let taille = nombre(tailleBrute)
  if (!poids || !taille) return ''
  if (taille > 3) taille = taille / 100
  return (poids / (taille * taille)).toFixed(1)
}

// Historique : IMC enregistré, sinon recalculé (anciens dossiers saisis avant l'enregistrement de l'IMC)
const histImc = computed(() => {
  const h = historiqueDetail.value
  if (!h) return ''
  return h.imc || calculerImc(h.passage?.poids, h.passage?.taille)
})
const histImcClasse = computed(() => classerImc(histImc.value, detail.value?.passage?.patient?.age))
const histMineur = computed(() => {
  const age = detail.value?.passage?.patient?.age
  return age != null && age !== '' && Number(age) < 18
})

/** Prix affiché sur l'ordonnance (tests automatiques), ex. 1 500. */
function formatPrix(v) {
  return String(Math.round(Number(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

/** Tests cochés dans la fiche qui seront inscrits sur l'ordonnance (règle du serveur). */
const testsOrdonnance = computed(() => {
  const fait = (v) => ['positif', 'négatif'].includes(String(v ?? '').toLowerCase())
  const t = []
  if (fait(formConsult.tdrPaludisme)) t.push('Test de diagnostic rapide')
  if (formConsult.cdipRealise === true) t.push('Test de VIH')
  if (String(formConsult.tauxHemoglobine ?? '').trim()) t.push("Taux d'hémoglobine")
  if (fait(formConsult.testSyphilis)) t.push('Test de syphilis')
  if (fait(formConsult.testHepatite)) t.push("Test d'hépatite")
  return t
})

/** Texte des prescriptions pour l'impression de la fiche (conduite à tenir). */
const textePrescriptions = computed(() =>
  (consultation.value?.medicaments ?? [])
    .map((m) => `${m.medicamentNom} — ${[m.posologie, m.quantite, m.duree].filter(Boolean).join(' · ') || '—'}`)
    .join(' ; '),
)

// ── Prescription intégrée à la fiche (en plus de l'onglet Médicaments) ──
const ficheMedId = ref(null)
const ficheMedNom = ref('')
const ficheMedPoso = ref('')
const ficheMedQte = ref('')
const ficheMedDuree = ref('')
const ficheMedEnCours = ref(false)
const ficheMedError = ref('')

async function ajouterMedicamentFiche() {
  if (!(await assurerConsultation())) return
  if (!ficheMedId.value && !ficheMedNom.value.trim()) {
    ficheMedError.value = 'Choisissez un médicament du catalogue ou saisissez un nom.'
    return
  }
  if (!String(ficheMedPoso.value ?? '').trim()) {
    ficheMedError.value = 'Indiquez la posologie.'
    return
  }
  if (!quantiteValide(ficheMedQte.value)) {
    ficheMedError.value = 'Indiquez la quantité à acheter (nombre de boîtes ou de plaquettes).'
    return
  }
  ficheMedEnCours.value = true
  ficheMedError.value = ''
  try {
    await http.post(`/consultations/${consultation.value.id}/medicaments`, {
      medicamentId: ficheMedId.value ?? undefined,
      nom: ficheMedNom.value.trim() || undefined,
      posologie: ficheMedPoso.value || undefined,
      quantite: String(ficheMedQte.value),
      duree: ficheMedDuree.value || undefined,
    })
    alimenterListe('POSOLOGIE', ficheMedPoso.value)
    ficheMedId.value = null
    ficheMedNom.value = ''
    ficheMedPoso.value = ''
    ficheMedQte.value = ''
    ficheMedDuree.value = ''
    toastSuccess('Médicament ajouté à la prescription.')
    await chargerDetail()
  } catch (e) {
    ficheMedError.value = e.response?.data?.message || 'Ajout impossible.'
  } finally {
    ficheMedEnCours.value = false
  }
}

// ── Listes paramétrées (datalists + saisie libre auto-alimentée) ──
// Chaque liste a sa table dédiée et son endpoint dédié.
const ROUTES_LISTES = {
  NATIONALITE: '/nationalites',
  RESIDENCE: '/residences',
  DIAGNOSTIC: '/diagnostics',
  PATHOLOGIE: '/pathologies',
  POSOLOGIE: '/posologies',
  PROFESSION: '/professions',
  MOTIF: '/motifs',
  ANTECEDENT: '/antecedents-medicaux',
  EXAMEN: '/autres-examens',
  INTERVENTION: '/interventions-chirurgicales',
  TYPE_SOIN: '/types-soins',
}

/** Patient de sexe masculin : la DDR et « Grossesse en cours » sont masquées. */
const patientMasculin = computed(() => passageCourant.value?.patient?.sexe === 'M')

// ── Traitement antérieur : Oui / Non + commentaire dans un seul champ texte ──
// Enregistré « NON », ou le commentaire saisi (« OUI » si le commentaire est vide).
function traitementAnterieurChoix(texte) {
  const t = (texte ?? '').trim()
  if (!t) return null
  return t.toUpperCase() !== 'NON'
}
/**
 * Les trois précisions (médicaments, durée, dose) sont rangées dans le même champ texte :
 * « PARACÉTAMOL ; Durée : 2 MOIS ; Dose : 1 CP X 2 ». Un ancien commentaire libre est
 * repris tel quel dans « Médicaments ».
 */
function traitementAnterieurDetails(texte) {
  const t = (texte ?? '').trim()
  const details = { medicaments: '', duree: '', dose: '' }
  if (!t || ['OUI', 'NON'].includes(t.toUpperCase())) return details
  const morceaux = t.split(/(?:^|\s*;\s*)(DUR[ÉE]E|DOSE)\s*:\s*/i)
  details.medicaments = morceaux[0].trim()
  for (let i = 1; i < morceaux.length; i += 2) {
    const cle = morceaux[i].toUpperCase().startsWith('DOSE') ? 'dose' : 'duree'
    details[cle] = (morceaux[i + 1] ?? '').trim()
  }
  return details
}
/**
 * Antécédents chirurgicaux : type d'intervention et durée / année rangés dans le même
 * champ texte, « APPENDICECTOMIE ; Durée / année : 2019 ». Un ancien texte libre est
 * repris tel quel dans « Type d'intervention ».
 */
function chirurgieDetails(texte) {
  const morceaux = (texte ?? '').trim().split(/(?:^|\s*;\s*)DUR[ÉE]E\s*\/\s*ANN[ÉE]E\s*:\s*/i)
  return { type: (morceaux[0] ?? '').trim(), annee: (morceaux[1] ?? '').trim() }
}
function chirurgieTexte(f) {
  const annee = (f.chirurgieAnnee ?? '').trim()
  return [(f.chirurgieType ?? '').trim(), annee && `Durée / année : ${annee}`].filter(Boolean).join(' ; ')
}
function traitementAnterieurTexte(choix, f) {
  if (choix === false) return 'NON'
  const texte = [
    (f.traitementMedicaments ?? '').trim(),
    (f.traitementDuree ?? '').trim() && `Durée : ${f.traitementDuree.trim()}`,
    (f.traitementDose ?? '').trim() && `Dose : ${f.traitementDose.trim()}`,
  ]
    .filter(Boolean)
    .join(' ; ')
  if (choix === true) return texte || 'OUI'
  return texte || null
}

// ── Listes à choix multiple : plusieurs valeurs dans un seul champ texte « A ; B ; C » ──
function separerValeurs(texte) {
  return (texte ?? '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
}
const separerExamens = separerValeurs
function joindreValeurs(valeurs) {
  return valeurs.join(' ; ')
}
/** Options d'une liste paramétrée ; les valeurs déjà cochées absentes de la liste restent décochables. */
function optionsMultiples(code, texte) {
  const options = listesParams[code].map((x) => ({ value: x.libelle, label: x.libelle }))
  for (const v of separerValeurs(texte)) {
    if (!options.some((o) => o.value === v)) options.unshift({ value: v, label: v })
  }
  return options
}
const autresExamensListe = computed(() => separerExamens(formConsult.autresExamens))
// Examens de la liste + ceux saisis à la main sur cette fiche (restent cochés)
/** Normalise un libellé d'examen pour les comparaisons (accents, casse, espaces). */
function cleExamen(t) {
  return (t ?? '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
}
/** Examens du catalogue (laboratoire / imagerie) : ils partent en prescription à l'enregistrement. */
const examensCatalogue = computed(() =>
  prestationsCatalogue.value.filter((p) => p.actif && ['EXAMEN_LABO', 'IMAGERIE'].includes(p.type)),
)
function libelleExamenPropose(ex) {
  const p = examensCatalogue.value.find((c) => cleExamen(c.libelle) === cleExamen(ex))
  if (!p) return ex
  return `${p.type === 'IMAGERIE' ? '🩻' : '🔬'} ${ex}`
}
// Examens proposés : catalogue labo / imagerie, liste paramétrée, puis ceux saisis à la main sur cette fiche
const examensProposes = computed(() => {
  const vus = new Set()
  const liste = []
  for (const ex of [
    ...examensCatalogue.value.map((p) => p.libelle),
    ...listesParams.EXAMEN.map((x) => x.libelle),
    ...autresExamensListe.value,
  ]) {
    const k = cleExamen(ex)
    if (!k || vus.has(k)) continue
    vus.add(k)
    liste.push(ex)
  }
  return liste
})

const listesParams = reactive({
  NATIONALITE: [],
  RESIDENCE: [],
  DIAGNOSTIC: [],
  PATHOLOGIE: [],
  POSOLOGIE: [],
  PROFESSION: [],
  MOTIF: [],
  ANTECEDENT: [],
  EXAMEN: [],
  INTERVENTION: [],
  TYPE_SOIN: [],
})

async function chargerListesParams(cliniqueId) {
  if (!cliniqueId) return
  try {
    const codes = Object.keys(listesParams)
    // allSettled : une liste indisponible ne vide pas toutes les autres
    const reponses = await Promise.allSettled(
      codes.map((code) =>
        http.get(ROUTES_LISTES[code], { params: { cliniqueId } }),
      ),
    )
    codes.forEach((code, i) => {
      if (reponses[i].status === 'fulfilled') listesParams[code] = reponses[i].value.data ?? []
    })
  } catch {
    /* listes vides */
  }
}

/** Ajoute silencieusement une valeur saisie librement à sa liste dédiée. */
async function alimenterListe(code, libelle) {
  if (!libelle?.trim() || !auth.user?.clinique?.id || !ROUTES_LISTES[code]) return
  try {
    await http.post(ROUTES_LISTES[code], {
      cliniqueId: auth.user.clinique.id,
      libelle: libelle.trim(),
    })
    await chargerListesParams(auth.user.clinique.id)
  } catch {
    /* facultatif */
  }
}

const trancheAge = computed(() => {
  const age = Number(passageCourant.value?.patient?.age)
  if (!age) return '—'
  if (age <= 4) return '0–4 ans'
  if (age <= 9) return '5–9 ans'
  if (age <= 14) return '10–14 ans'
  if (age <= 19) return '15–19 ans'
  if (age <= 24) return '20–24 ans'
  if (age <= 49) return '25–49 ans'
  return '50 ans et plus'
})

/** Case cochée ☑ ou vide ☐ pour la fiche imprimée. */
function caseCoche(valeur) {
  return valeur ? '☑' : '☐'
}

// Zone d'impression active : UNE seule à la fois (évite que la fiche ou
// l'ordonnance sortent quand on imprime le certificat, et inversement).
const zoneImpression = ref(null) // 'fiche' | 'ordonnance' | 'examens' | 'certificat' | 'historique'

async function lancerImpression(zone) {
  zoneImpression.value = zone
  await nextTick() // attendre le RENDU de la zone avant d'imprimer
  // Signature, cachet et logo chargés avant l'impression (certificat, ordonnance…)
  await attendreImages('#certificat-print, #ordo-print, #fiche-print, #ordo-examens-print, #hist-print')
  window.print()
  zoneImpression.value = null
}

function imprimerFiche() {
  lancerImpression('fiche')
}

/** Imprime la zone affichée dans l'aperçu flottant (fiche ou ordonnance d'examens). */
function imprimerDepuisApercu() {
  lancerImpression(apercuFicheVisible.value ? 'fiche' : 'examens')
}

// Aperçu de la fiche (flottant) avant impression
const apercuFicheVisible = ref(false)

// Aperçu de l'ordonnance d'examens (A4 flottant)
const apercuExamensVisible = ref(false)

/**
 * Examens prescrits (demande d'examens) : laboratoire, imagerie et examens saisis librement
 * (hors clinique) — la consultation, les soins… du passage n'y figurent pas.
 * Rangés laboratoire → imagerie → autres.
 */
const ORDRE_TYPES_EXAMEN = { EXAMEN_LABO: 0, IMAGERIE: 1 }
const examensPrescrits = computed(() =>
  (detail.value?.passage.prestations ?? [])
    .filter(
      (l) =>
        l.statut !== 'NON_PRESCRITE' &&
        l.statut !== 'ANNULEE' &&
        (['EXAMEN_LABO', 'IMAGERIE'].includes(l.prestation?.type) || !l.prestationId),
    )
    .sort((a, b) => (ORDRE_TYPES_EXAMEN[a.prestation?.type] ?? 2) - (ORDRE_TYPES_EXAMEN[b.prestation?.type] ?? 2)),
)

function typeExamen(l) {
  if (l.prestation?.type === 'EXAMEN_LABO') return '🔬 Laboratoire'
  if (l.prestation?.type === 'IMAGERIE') return '🩻 Imagerie'
  return 'Autre'
}

/** Motif et diagnostic, utiles au laboratoire ou au centre d'imagerie extérieur. */
const renseignementsCliniques = computed(() => {
  const c = consultation.value ?? {}
  const motif = (formConsult.motif || c.motif || '').trim()
  const diagnostic = (formConsult.diagnostic || c.diagnostic || '').trim()
  return [motif && `Motif : ${motif}`, diagnostic && `Diagnostic : ${diagnostic}`].filter(Boolean).join(' — ')
})

/** Un examen est « déjà fait » si le service concerné l'a validé (labo ou imagerie). */
function estFait(l) {
  const labo = (detail.value?.passage.examensLabo ?? []).find(
    (e) => e.passagePrestationId === l.id,
  )
  const imagerie = (detail.value?.passage.examensImagerie ?? []).find(
    (e) => e.passagePrestationId === l.id,
  )
  return labo?.statut === 'VALIDE' || imagerie?.statut === 'VALIDE'
}

// ── Résultats des examens (visibles par le médecin) ──
const resultatVisible = ref(false)
const resultatCourant = ref(null) // { type: 'LABO' | 'IMAGERIE', exam, libelle? }

/** Fiches d'échographie établies par l'imagerie pour ce passage. */
const fichesPassage = computed(() => detail.value?.passage?.fiches ?? [])

/** Consultations antérieures du patient (historique enrichi : médicaments + examens + fiches). */
const historiquePatient = computed(() => detail.value?.historique ?? [])

// Filtres de l'onglet Historique (aucun par défaut : dossier complet du patient)
const dossierDebut = ref('')
const dossierFin = ref('')
const dossierRecherche = ref('')
const dossierService = ref('')
const dossierServices = computed(() =>
  [...new Set(historiquePatient.value.map((h) => h.passage?.service?.nom).filter(Boolean))].sort(),
)
const historiqueFiltre = computed(() => {
  const norm = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
  const q = norm(dossierRecherche.value.trim())
  return historiquePatient.value.filter((h) => {
    const jour = jourLocal(new Date(h.createdAt))
    if (dossierDebut.value && jour < dossierDebut.value) return false
    if (dossierFin.value && jour > dossierFin.value) return false
    if (dossierService.value && h.passage?.service?.nom !== dossierService.value) return false
    if (!q) return true
    const medecin = h.medecin?.personnel
    return norm(
      [h.diagnostic, h.motif, h.passage?.numeroOrdre, medecin?.nom, medecin?.prenom].join(' '),
    ).includes(q)
  })
})
// Changement de patient : les filtres du dossier précédent ne doivent rien masquer
watch(
  () => detail.value?.passage?.id,
  () => {
    dossierDebut.value = ''
    dossierFin.value = ''
    dossierRecherche.value = ''
    dossierService.value = ''
  },
)

/**
 * Synthèse du dossier, tous passages confondus : antécédents connus, diagnostics
 * déjà retenus et pathologies associées (sans doublon, avec la date du dernier).
 */
const syntheseDossier = computed(() => {
  const liste = historiquePatient.value // du plus récent au plus ancien
  const cle = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()
  const cumuler = (valeurs) => {
    const vus = new Map()
    for (const { libelle, date } of valeurs) {
      const k = cle(libelle)
      if (!k) continue
      const e = vus.get(k)
      if (e) e.nb += 1
      else vus.set(k, { libelle, date, nb: 1 }) // 1re rencontre = passage le plus récent
    }
    return [...vus.values()]
  }
  const antecedents = new Map()
  const noter = (texte) => {
    const k = cle(texte)
    if (k && !antecedents.has(k)) antecedents.set(k, texte)
  }
  for (const h of liste) {
    if (h.hta === true) noter('HTA')
    if (h.diabete === true) noter('Diabète')
    if (h.tabac === true) noter('Tabac')
    if (h.alcool === true) noter('Alcool')
    ;(h.antecedentsMedicaux ?? '').split(/[;,]/).forEach((a) => noter(a.trim()))
    if (h.antecedentsChirurgicaux?.trim()) noter(`Chirurgie : ${h.antecedentsChirurgicaux.trim()}`)
    const traitement = (h.traitementAnterieur ?? '').trim()
    if (traitement && !['OUI', 'NON'].includes(traitement.toUpperCase())) noter(`Traitement en cours : ${traitement}`)
  }
  return {
    antecedents: [...antecedents.values()],
    diagnostics: cumuler(
      liste.filter((h) => h.diagnostic?.trim()).map((h) => ({ libelle: h.diagnostic.trim(), date: h.createdAt })),
    ),
    pathologies: cumuler(
      liste.flatMap((h) =>
        (h.pathologiesAssociees ?? '')
          .split(/[;,]/)
          .map((x) => x.trim())
          .filter(Boolean)
          .map((libelle) => ({ libelle, date: h.createdAt })),
      ),
    ),
  }
})

/** Détail d'une consultation passée affiché en modale (ordonnance, examens, résultats). */
const historiqueDetail = ref(null)

// Onglets de la fenêtre d'historique (une feuille A4 imprimable par onglet)
const histOnglet = ref('consultation')
const histLabo = computed(() => historiqueDetail.value?.passage?.examensLabo ?? [])
const histImagerie = computed(() => historiqueDetail.value?.passage?.examensImagerie ?? [])
const histFiches = computed(() => historiqueDetail.value?.passage?.fichesExamenImagerie ?? [])
const histMedicaments = computed(() => historiqueDetail.value?.medicaments ?? [])
/** Médicaments de l'historique regroupés par ordonnance. */
const histOrdonnances = computed(() => {
  const meds = histMedicaments.value
  const groupes = (historiqueDetail.value?.ordonnances ?? [])
    .map((o) => ({
      cle: o.id,
      numero: o.numero,
      statut: o.statut,
      medicaments: meds.filter((m) => m.ordonnanceId === o.id),
    }))
    .filter((g) => g.medicaments.length > 0)
  const sans = meds.filter((m) => !groupes.some((g) => g.medicaments.includes(m)))
  if (sans.length) groupes.push({ cle: 'sans', numero: null, statut: null, medicaments: sans })
  return groupes
})
// Examens prescrits hors clinique sur ce passage (avec le document joint, s'il y en a un)
// Valeurs saisies pour dire « rien » dans « Autres examens » : ce ne sont pas des examens
const EXAMENS_VIDES = ['RAS', 'NEANT', 'AUCUN', 'AUCUNE', 'NON', 'NA', '-', '/']
// Examens prescrits sur le passage (labo / imagerie) : réalisés ici ou non
const histLignesExamens = computed(() => historiqueDetail.value?.passage?.prestations ?? [])
const examenRealiseIci = (l) => !!(l.examenLabo || l.examenImagerie)
/** Prescrits, pas faits hors clinique, et sans résultat saisi par le service. */
const histPrescritsLabo = computed(() =>
  histLignesExamens.value.filter(
    (l) => l.prestation?.type === 'EXAMEN_LABO' && l.statut !== 'EXTERNE' && !examenRealiseIci(l),
  ),
)
// Une fiche d'échographie du passage vaut compte rendu : on ne signale alors rien « non réalisé »
const histPrescritsImagerie = computed(() =>
  histFiches.value.length
    ? []
    : histLignesExamens.value.filter(
        (l) => l.prestation?.type === 'IMAGERIE' && l.statut !== 'EXTERNE' && !examenRealiseIci(l),
      ),
)
// Examen dont le résultat est affiché sur la feuille A4 (choisi dans le tableau des onglets 2 et 3)
const histExamenVu = ref(null) // { type: 'labo' | 'imagerie' | 'fiche', item }
watch(histOnglet, () => {
  histExamenVu.value = null
})
/** La feuille A4 : compte rendu de consultation, ordonnance, ou résultat d'un examen choisi. */
const histFeuilleVisible = computed(
  () =>
    !!historiqueDetail.value &&
    (['consultation', 'ordonnance'].includes(histOnglet.value) || !!histExamenVu.value),
)
const nomValidateur = (e) =>
  e.validePar?.personnel ? `${e.validePar.personnel.nom} ${e.validePar.personnel.prenom}` : ''
/** Lignes du tableau de l'onglet labo ou imagerie : examens réalisés, puis prescrits non réalisés. */
const histTableauExamens = computed(() => {
  const realise = (type, e) => ({
    cle: `${type}-${e.id}`,
    libelle: e.libelle,
    etat: e.statut === 'VALIDE' ? 'Résultat validé' : 'Résultat en cours',
    classe: e.statut === 'VALIDE' ? 'badge-success' : 'badge-warning',
    date: e.valideLe || e.createdAt,
    validePar: nomValidateur(e),
    resultat: { type, item: e },
  })
  const prescrit = (l) => ({
    cle: `ligne-${l.id}`,
    libelle: l.libelle,
    etat: etatExamenPrescrit(l),
    classe: 'badge-muted',
    date: l.createdAt,
    validePar: '',
    resultat: null,
  })
  if (histOnglet.value === 'labo') {
    return [...histLabo.value.map((e) => realise('labo', e)), ...histPrescritsLabo.value.map(prescrit)]
  }
  return [
    ...histImagerie.value.map((e) => realise('imagerie', e)),
    ...histFiches.value.map((f) => ({
      cle: `fiche-${f.id}`,
      libelle: f.libelleType,
      etat: "Fiche d'échographie",
      classe: 'badge-success',
      date: f.createdAt,
      validePar: '',
      resultat: { type: 'fiche', item: f },
    })),
    ...histPrescritsImagerie.value.map(prescrit),
  ]
})

function etatExamenPrescrit(l) {
  return l.statut === 'EN_ATTENTE'
    ? 'Prescrit — en attente de paiement à la caisse'
    : 'Payé — en attente de réalisation par le service'
}

const histExternes = computed(() => {
  // Faits hors clinique, ou prescrits ici mais ni payés ni réalisés (le patient a pu les faire ailleurs)
  const lignes = histLignesExamens.value.filter(
    (l) => l.statut === 'EXTERNE' || (l.statut === 'EN_ATTENTE' && !examenRealiseIci(l)),
  )
  // Examens demandés dans la fiche, absents du catalogue de la clinique et pas encore
  // enregistrés comme ligne : ils sont listés aussi, pour pouvoir y joindre le résultat.
  const demandes = separerExamens(historiqueDetail.value?.autresExamens)
    .filter((ex) => !EXAMENS_VIDES.includes(cleExamen(ex)))
    .filter((ex) => !examensCatalogue.value.some((c) => cleExamen(c.libelle) === cleExamen(ex)))
    .filter((ex) => !lignes.some((l) => cleExamen(l.libelle) === cleExamen(ex)))
    .map((ex) => ({ id: `demande-${ex}`, libelle: ex, resultatExterne: null, aCreer: true }))
  return [...lignes, ...demandes]
})
const histOnglets = computed(() => [
  { cle: 'consultation', label: '🩺 Résultat de la consultation', titre: 'Compte rendu de consultation' },
  {
    cle: 'labo',
    label: '🔬 Examens labo',
    titre: "Résultat d'examen de laboratoire",
    nb: histLabo.value.length + histPrescritsLabo.value.length,
  },
  {
    cle: 'imagerie',
    label: '🩻 Examens imagerie',
    titre: "Résultat d'examen d'imagerie",
    nb: histImagerie.value.length + histFiches.value.length + histPrescritsImagerie.value.length,
  },
  { cle: 'ordonnance', label: '💊 Ordonnance', titre: 'Ordonnance médicale', nb: histMedicaments.value.length },
  {
    cle: 'externes',
    label: '📎 Examens hors clinique',
    titre: 'Examens réalisés hors clinique',
    nb: histExternes.value.length,
  },
])
// Ajout d'un examen hors clinique depuis l'historique (sur le passage affiché)
const nouvelExamenExterne = ref('')
const ajoutExterneEnCours = ref(false)

/** Enregistre l'examen comme « hors clinique » sur le passage de l'historique, puis ouvre la fenêtre du fichier. */
async function creerExamenExterneHistorique(libelle) {
  ajoutExterneEnCours.value = true
  try {
    const { data } = await http.post(`/consultations/${historiqueDetail.value.id}/examens/ajouter`, { libelle })
    await rafraichirApresDocument(data.id)
    ouvrirJoindreResultat({ id: data.id, libelle: data.libelle, resultatExterne: null })
    return true
  } catch (e) {
    toastError(e.response?.data?.message || "Impossible d'ajouter cet examen.")
    return false
  } finally {
    ajoutExterneEnCours.value = false
  }
}

async function ajouterExamenExterneHistorique() {
  const libelle = nouvelExamenExterne.value.trim()
  if (!libelle || ajoutExterneEnCours.value) return
  if (await creerExamenExterneHistorique(libelle)) nouvelExamenExterne.value = ''
}

/** Bouton « Joindre » du tableau : un examen seulement noté dans la fiche est d'abord enregistré. */
async function joindreDepuisHistorique(e) {
  if (e.aCreer) await creerExamenExterneHistorique(e.libelle)
  else ouvrirJoindreResultat(e)
}

/** Après un changement de document : la fenêtre d'historique ouverte reprend les données à jour. */
async function rafraichirApresDocument() {
  await chargerDetail()
  if (historiqueDetail.value) {
    historiqueDetail.value =
      historiquePatient.value.find((h) => h.id === historiqueDetail.value.id) ?? historiqueDetail.value
  }
}

// ── Résultat scanné d'un examen réalisé hors clinique ──
const ligneJoindre = ref(null)
const joindreEnCours = ref(false)
const formJoindre = reactive({ nomFichier: '', tailleLisible: '', contenu: '', dateExamen: '', lieu: '', conclusion: '' })
const TAILLE_MAX_RESULTAT = 7 * 1024 * 1024

function ouvrirJoindreResultat(l) {
  const r = l.resultatExterne
  Object.assign(formJoindre, {
    nomFichier: '',
    tailleLisible: '',
    contenu: '',
    dateExamen: r?.dateExamen ? String(r.dateExamen).slice(0, 10) : '',
    lieu: r?.lieu ?? '',
    conclusion: r?.conclusion ?? '',
  })
  ligneJoindre.value = l
}

function onFichierResultat(event) {
  const fichier = event.target.files?.[0]
  if (!fichier) return
  if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(fichier.type)) {
    toastError('Format non accepté : choisissez une image (JPG, PNG) ou un PDF.')
    event.target.value = ''
    return
  }
  if (fichier.size > TAILLE_MAX_RESULTAT) {
    toastError('Fichier trop volumineux (7 Mo maximum). Scannez en qualité plus faible ou en noir et blanc.')
    event.target.value = ''
    return
  }
  const lecteur = new FileReader()
  lecteur.onload = () => {
    formJoindre.contenu = lecteur.result
    formJoindre.nomFichier = fichier.name
    formJoindre.tailleLisible =
      fichier.size > 1024 * 1024
        ? `${(fichier.size / 1024 / 1024).toFixed(1)} Mo`
        : `${Math.max(1, Math.round(fichier.size / 1024))} Ko`
  }
  lecteur.onerror = () => toastError('Lecture du fichier impossible.')
  lecteur.readAsDataURL(fichier)
}

async function enregistrerResultatExterne() {
  const l = ligneJoindre.value
  if (!l) return
  if (!formJoindre.contenu && !l.resultatExterne) {
    toastError('Choisissez le fichier du résultat.')
    return
  }
  joindreEnCours.value = true
  try {
    await http.post(`/consultations/examens/${l.id}/resultat-externe`, {
      nomFichier: formJoindre.nomFichier || undefined,
      contenu: formJoindre.contenu || undefined,
      dateExamen: formJoindre.dateExamen || undefined,
      lieu: formJoindre.lieu || undefined,
      conclusion: formJoindre.conclusion || undefined,
    })
    toastSuccess(`Résultat de « ${l.libelle} » enregistré dans le dossier.`)
    ligneJoindre.value = null
    await rafraichirApresDocument(l.id)
  } catch (e) {
    toastError(e.response?.data?.message || "Enregistrement du fichier impossible.")
  } finally {
    joindreEnCours.value = false
  }
}

// Visionneuse : le document est chargé à la demande puis affiché depuis une adresse locale
const documentExterne = ref(null)
async function voirResultatExterne(ligneId, libelle, supprimable) {
  try {
    const { data } = await http.get(`/consultations/examens/${ligneId}/resultat-externe`)
    const blob = await (await fetch(data.contenu)).blob()
    documentExterne.value = {
      ligneId,
      libelle,
      supprimable,
      nomFichier: data.nomFichier,
      typeMime: data.typeMime,
      dateExamen: data.dateExamen,
      lieu: data.lieu,
      conclusion: data.conclusion,
      url: URL.createObjectURL(blob),
    }
  } catch (e) {
    toastError(e.response?.data?.message || 'Document introuvable.')
  }
}
function fermerDocumentExterne() {
  if (documentExterne.value?.url) URL.revokeObjectURL(documentExterne.value.url)
  documentExterne.value = null
}
/** Ouvre le document dans un nouvel onglet : le navigateur propose l'impression. */
function ouvrirDocumentExterne() {
  window.open(documentExterne.value.url, '_blank')
}
async function supprimerResultatExterne() {
  const doc = documentExterne.value
  if (!doc) return
  const ok = await confirmer({
    titre: 'Supprimer le document ?',
    texte: `Le résultat joint à « ${doc.libelle} » sera retiré du dossier du patient.`,
    boutonOui: 'Oui, supprimer',
    danger: true,
  })
  if (!ok) return
  try {
    await http.delete(`/consultations/examens/${doc.ligneId}/resultat-externe`)
    toastSuccess('Document supprimé.')
    fermerDocumentExterne()
    await rafraichirApresDocument(doc.ligneId)
  } catch (e) {
    toastError(e.response?.data?.message || 'Suppression impossible.')
  }
}
/** Médecin de la consultation en cours (fiche, demande d'examens) ; à défaut, le compte connecté. */
const nomPrescripteur = computed(() => {
  const p = consultation.value?.medecin?.personnel ?? auth.user?.personnel
  return p ? `Dr ${p.nom} ${p.prenom}` : '—'
})
const histMedecin = computed(() => {
  const p = historiqueDetail.value?.medecin?.personnel
  return p ? `Dr ${p.nom} ${p.prenom}` : '—'
})
const LIBELLES_ISSUE = {
  HOSPITALISE: 'Hospitalisé',
  MO: 'Mise en observation',
  REFERE_INTERNE: 'Référé en interne',
  REFERE_EXTERNE: 'Référé en externe',
}
function ouiNon(v) {
  return v === true ? 'Oui' : v === false ? 'Non' : '—'
}

function ouvrirHistoriqueDetail(h) {
  histOnglet.value = 'consultation'
  histExamenVu.value = null
  historiqueDetail.value = h
}

/** Retourne l'examen réalisé (avec résultats) pour une ligne de prestation. */
function resultatExamen(l) {
  const labo = (detail.value?.passage.examensLabo ?? []).find(
    (e) => e.passagePrestationId === l.id,
  )
  if (labo && (labo.statut === 'VALIDE' || labo.statut === 'RESULTATS')) {
    return { type: 'LABO', exam: labo }
  }
  const imagerie = (detail.value?.passage.examensImagerie ?? []).find(
    (e) => e.passagePrestationId === l.id,
  )
  if (imagerie && (imagerie.statut === 'VALIDE' || imagerie.statut === 'RESULTATS')) {
    return { type: 'IMAGERIE', exam: imagerie }
  }
  return null
}

function ouvrirResultat(l) {
  const r = resultatExamen(l)
  // Fiches seules (pas encore de CR validé) : on ouvre quand même pour le médecin
  resultatCourant.value = r ?? { type: 'IMAGERIE', exam: null, libelle: l.libelle }
  resultatVisible.value = true
}

function auteurExamen(exam) {
  const v = exam.validePar
  if (!v) return ''
  return `${v.personnel?.prenom ?? ''} ${v.personnel?.nom ?? ''}`.trim()
}

/** Bouton Sauvegarder : enregistre la fiche et valide la consultation (sans aperçu). */
async function validerEtEnregistrer() {
  if (!passageCourant.value) return
  // 1. Enregistrer la fiche
  await sauvegarderFiche()
  if (!consultation.value) return
  // 2. Valider la consultation (si ce n'est pas déjà fait)
  if (consultation.value.statut !== 'VALIDEE') {
    try {
      await http.post(`/consultations/${consultation.value.id}/valider`)
      toastSuccess('Consultation validée.')
      affectationOuverteId.value = null // l'affectation passe TERMINE
      await chargerDetail()
      chargerFile()
    } catch (e) {
      toastError(e.response?.data?.message || 'Erreur lors de la validation.')
    }
  }
}

/** Bouton Imprimer : ouvre l'aperçu de la fiche pour tirer l'impression. */
function imprimerFicheApercu() {
  apercuFicheVisible.value = true
}

// Médicaments
const medicaments = ref([])
const ajoutVisible = ref(false)
const ajoutMedicamentId = ref(null)
const ajoutNom = ref('')
const ajoutPosologie = ref('')
const ajoutQuantite = ref('')
const ajoutDuree = ref('')
const ajoutEnCours = ref(false)
const ajoutError = ref('')

// Ordonnances à imprimer (demi-A4 chacune : deux par page)
const ordonnancesImpr = ref([])
const apercuVisible = ref(false)

function onRecherche() {
  clearTimeout(rechercheTimer)
  rechercheTimer = setTimeout(async () => {
    if (recherche.value.trim().length < 2) {
      resultats.value = []
      return
    }
    try {
      const { data } = await http.get('/consultations/recherche', {
        params: { code: recherche.value, cliniqueId: cliniqueId.value },
      })
      resultats.value = data
    } catch {
      resultats.value = []
    }
  }, 300)
}

async function choisirPassage(p) {
  passageCourant.value = p
  resultats.value = []
  recherche.value = ''
  affectationOuverteId.value = null
  onglet.value = auth.premierOnglet('CONSULTATION', ONGLETS_CONSULTATION)
  // Stocks à jour pour la liste « Médicament » de la fiche
  chargerMedicamentsCatalogue()
  await chargerDetail()
}

function quitterPatient() {
  // Refermer l'affectation si le dossier est quitté sans validation
  if (affectationOuverteId.value) {
    http
      .post(`/consultations/affectations/${affectationOuverteId.value}/fermer`)
      .catch(() => {})
    affectationOuverteId.value = null
  }
  passageCourant.value = null
  detail.value = null
  consultation.value = null
  ordonnancesImpr.value = []
  apercuFicheVisible.value = false
  Object.keys(formConsult).forEach((k) => delete formConsult[k])
  chargerFile()
}

async function chargerDetail() {
  if (!passageCourant.value) return
  try {
    const { data } = await http.get(`/consultations/passages/${passageCourant.value.id}`)
    detail.value = data
    consultation.value = data.passage.consultation
    const c = data.passage.consultation ?? {}
    const pat = data.passage.patient ?? {}
    // Listes paramétrées pour les datalists (diagnostic, pathologies, posologie…)
    chargerListesParams(auth.user?.clinique?.id)
    const cons = data.passage.constantes ?? {}
    Object.keys(formConsult).forEach((k) => delete formConsult[k])
    Object.assign(formConsult, {
      // Fiche (déjà saisie ou vide)
      motif: c.motif ?? '',
      observation: c.observation ?? '',
      diagnostic: c.diagnostic ?? '',
      hospitalisation: c.hospitalisation ?? false,
      chirurgie: c.chirurgie ?? (c.antecedentsChirurgicaux ? true : null),
      prescriptionMedicaments: c.prescriptionMedicaments ?? ((c.medicaments ?? []).length > 0 ? true : null),
      hospitalisationDuree: c.hospitalisationDuree ?? '',
      typeHospitalisation: c.typeHospitalisation ?? '',
      hospitalisationDureeJours: c.hospitalisationDureeJours ?? null,
      litId: c.litId ?? null,
      modeEntree: c.modeEntree ?? '',
      modeEntreeAutre: c.modeEntreeAutre ?? '',
      // Oui / Non déduit du texte enregistré (« NON », « OUI » ou le commentaire)
      traitementAnterieurOuiNon: traitementAnterieurChoix(c.traitementAnterieur),
      traitementMedicaments: traitementAnterieurDetails(c.traitementAnterieur).medicaments,
      traitementDuree: traitementAnterieurDetails(c.traitementAnterieur).duree,
      traitementDose: traitementAnterieurDetails(c.traitementAnterieur).dose,
      hta: c.hta ?? null,
      diabete: c.diabete ?? null,
      antecedentsMedicaux: c.antecedentsMedicaux ?? '',
      chirurgieType: chirurgieDetails(c.antecedentsChirurgicaux).type,
      chirurgieAnnee: chirurgieDetails(c.antecedentsChirurgicaux).annee,
      ddr: c.ddr ?? '',
      grossesseEnCours: c.grossesseEnCours ?? null,
      tabac: c.tabac ?? null,
      alcool: c.alcool ?? null,
      typeSuivi: c.typeSuivi ?? '',
      consultantType: c.consultantType ?? '',
      imc: c.imc ?? '',
      zscore: c.zscore ?? '',
      frequenceRespiratoire: c.frequenceRespiratoire ?? '',
      perimetreBrachial: c.perimetreBrachial || cons.perimetreBrachial || '',
      perimetreCranien: c.perimetreCranien || cons.perimetreCranien || '',
      rechercheTB: c.rechercheTB ?? '',
      pathologiesAssociees: c.pathologiesAssociees ?? '',
      tdrPaludisme: c.tdrPaludisme ?? '',
      goutteEpaisse: c.goutteEpaisse ?? '',
      mildaEligible: c.mildaEligible ?? '',
      mildaRemise: c.mildaRemise ?? '',
      cdipPropose: c.cdipPropose ?? null,
      cdipRealise: c.cdipRealise ?? null,
      codeDepistage: c.codeDepistage ?? '',
      glycemieAjeun: c.glycemieAjeun ?? '',
      glycemieNonAjeun: c.glycemieNonAjeun ?? '',
      tauxHemoglobine: c.tauxHemoglobine ?? '',
      testSyphilis: c.testSyphilis ?? '',
      testHepatite: c.testHepatite ?? '',
      autresExamens: c.autresExamens ?? '',
      conduiteTenir: c.conduiteTenir ?? '',
      issueSortie: c.issueSortie || (c.hospitalisation ? 'HOSPITALISE' : ''),
      casPresumeTB: c.casPresumeTB ?? '',
      moDureeHeures: c.moDureeHeures ?? null,
      moDureeMinutes: c.moDureeMinutes ?? null,
      moDebut: c.moDebut ? new Date(c.moDebut).toISOString().slice(0, 16) : '',
      moFin: c.moFin ? new Date(c.moFin).toISOString().slice(0, 16) : '',
      // Données administratives → fiche patient
      profession: pat.profession ?? '',
      nationalite: pat.nationalite ?? '',
      scolarisation: pat.scolarisation ?? '',
      statutConjugal: pat.statutConjugal ?? '',
      typePopulation: pat.typePopulation ?? '',
      populationsRisque: pat.populationsRisque ?? '',
      protectionSociale: pat.protectionSociale ?? '',
      residenceHabituelle: pat.residenceHabituelle ?? pat.ville ?? '',
      residenceActuelle: pat.residenceActuelle ?? '',
      telephone: pat.telephone ?? '',
      // Constantes de l'accueil (modifiables)
      poids: cons.poids ?? '',
      taille: cons.taille ?? '',
      temperature: cons.temperature ?? '',
      pouls: cons.pouls ?? '',
      tension: cons.tensionGauche
        ? `${cons.tensionGauche}${cons.tensionDroite ? ' / ' + cons.tensionDroite : ''}`
        : '',
    })
  } catch (e) {
    toastError('Impossible de charger le passage.')
  }
}

/**
 * Prescription avant la sauvegarde de la fiche : la fiche est d'abord enregistrée en brouillon
 * (consultation « En cours », non validée — le patient reste dans la file du médecin).
 */
async function assurerConsultation() {
  if (consultation.value) return true
  await sauvegarderFiche({ brouillon: true })
  return !!consultation.value
}

async function sauvegarderFiche({ brouillon = false } = {}) {
  if (!passageCourant.value) return
  savingConsult.value = true
  try {
    const f = formConsult
    const vider = (x) => (x === '' || x === null ? undefined : x)
    const payload = {
      motif: vider(f.motif),
      observation: vider(f.observation),
      diagnostic: vider(f.diagnostic),
      // Hospitalisation = issue « Hospitalisé(e) » (une seule issue à la fois)
      hospitalisation: f.issueSortie === 'HOSPITALISE',
      chirurgie: f.chirurgie ?? undefined,
      prescriptionMedicaments: f.prescriptionMedicaments ?? undefined,
      hospitalisationDuree: vider(f.hospitalisationDuree),
      typeHospitalisation: vider(f.typeHospitalisation),
      hospitalisationDureeJours: f.hospitalisationDureeJours ?? undefined,
      litId: ['HOSPITALISE', 'MO'].includes(f.issueSortie) ? f.litId ?? undefined : null,
      modeEntree: vider(f.modeEntree),
      modeEntreeAutre: vider(f.modeEntreeAutre),
      traitementAnterieur: traitementAnterieurTexte(f.traitementAnterieurOuiNon, f),
      hta: f.hta,
      diabete: f.diabete,
      antecedentsMedicaux: vider(f.antecedentsMedicaux),
      antecedentsChirurgicaux: f.chirurgie === false ? null : vider(chirurgieTexte(f)),
      // Patient masculin : ces deux informations ne sont pas enregistrées
      ddr: patientMasculin.value ? null : vider(f.ddr),
      grossesseEnCours: patientMasculin.value ? null : f.grossesseEnCours,
      tabac: f.tabac,
      alcool: f.alcool,
      typeSuivi: vider(f.typeSuivi),
      consultantType: vider(f.consultantType),
      imc: imcCalcule.value || undefined,
      zscore: vider(f.zscore),
      frequenceRespiratoire: vider(f.frequenceRespiratoire),
      perimetreBrachial: vider(f.perimetreBrachial),
      perimetreCranien: vider(f.perimetreCranien),
      rechercheTB: vider(f.rechercheTB),
      pathologiesAssociees: vider(f.pathologiesAssociees),
      tdrPaludisme: vider(f.tdrPaludisme),
      goutteEpaisse: vider(f.goutteEpaisse),
      mildaEligible: vider(f.mildaEligible),
      mildaRemise: vider(f.mildaRemise),
      cdipPropose: f.cdipPropose,
      cdipRealise: f.cdipRealise,
      codeDepistage: vider(f.codeDepistage),
      glycemieAjeun: vider(f.glycemieAjeun),
      glycemieNonAjeun: vider(f.glycemieNonAjeun),
      tauxHemoglobine: vider(f.tauxHemoglobine),
      testSyphilis: vider(f.testSyphilis),
      testHepatite: vider(f.testHepatite),
      autresExamens: vider(f.autresExamens),
      conduiteTenir: vider(f.conduiteTenir) || textePrescriptions.value || undefined,
      issueSortie: vider(f.issueSortie),
      casPresumeTB: vider(f.casPresumeTB),
      moDureeHeures: f.moDureeHeures,
      moDureeMinutes: f.moDureeMinutes,
      moDebut: vider(f.moDebut),
      moFin: vider(f.moFin),
      // Données administratives → fiche patient
      patient: {
        profession: vider(f.profession),
        nationalite: vider(f.nationalite),
        scolarisation: vider(f.scolarisation),
        statutConjugal: vider(f.statutConjugal),
        typePopulation: vider(f.typePopulation),
        populationsRisque: vider(f.populationsRisque),
        protectionSociale: vider(f.protectionSociale),
        residenceHabituelle: vider(f.residenceHabituelle),
        residenceActuelle: vider(f.residenceActuelle),
      },
    }
    const { data } = await http.post(`/consultations/passages/${passageCourant.value.id}`, payload)
    consultation.value = data
    toastSuccess(brouillon ? 'Fiche sauvegardée en brouillon pour la prescription.' : 'Fiche de consultation sauvegardée.')
    // Saisie libre auto-alimentée : les nouvelles valeurs enrichissent les listes paramétrées
    const alimenterValeurs = (code, texte) => separerValeurs(texte).forEach((v) => alimenterListe(code, v))
    alimenterValeurs('DIAGNOSTIC', f.diagnostic)
    alimenterValeurs('PATHOLOGIE', f.pathologiesAssociees)
    alimenterValeurs('NATIONALITE', f.nationalite)
    alimenterValeurs('RESIDENCE', f.residenceActuelle)
    alimenterValeurs('RESIDENCE', f.residenceHabituelle)
    alimenterValeurs('PROFESSION', f.profession)
    alimenterValeurs('MOTIF', f.motif)
    alimenterValeurs('ANTECEDENT', f.antecedentsMedicaux)
    if (f.chirurgie === true) alimenterValeurs('INTERVENTION', f.chirurgieType)
    separerExamens(f.autresExamens)
      .filter((ex) => !examensCatalogue.value.some((c) => cleExamen(c.libelle) === cleExamen(ex)))
      .forEach((ex) => alimenterListe('EXAMEN', ex))
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de l\'enregistrement.')
  } finally {
    savingConsult.value = false
  }
}

// Type du passage courant : interne ou externe (règles de prescription)
const estInterne = computed(() => passageCourant.value?.typePatient !== 'EXTERNE')

const medicamentsDisponibles = computed(() =>
  medicaments.value.filter((m) => m.stock > 0),
)
const medicamentsRupture = computed(() =>
  medicaments.value.filter((m) => m.stock <= 0),
)

/** Options du SelectSearch : disponibles + rupture (externe uniquement). */
const optionsMedicaments = computed(() => {
  const dispo = medicamentsDisponibles.value.map((m) => ({
    value: m.id,
    label: `${m.nom}${m.dosage ? ' — ' + m.dosage : ''} (stock ${m.stock})`,
  }))
  const rupture = estInterne.value
    ? []
    : medicamentsRupture.value.map((m) => ({
        value: m.id,
        label: `${m.nom}${m.dosage ? ' — ' + m.dosage : ''} (rupture)`,
      }))
  return [...dispo, ...rupture]
})

/**
 * Catalogue des médicaments (avec le stock du moment). Chargé dès l'ouverture
 * d'un dossier : la liste de la fiche (« Prescription de médicaments ») et celle
 * de la fenêtre d'ajout utilisent le même catalogue.
 */
async function chargerMedicamentsCatalogue() {
  try {
    const { data } = await http.get('/medicaments', { params: { cliniqueId: cliniqueId.value } })
    medicaments.value = data.filter((m) => m.actif)
  } catch {
    medicaments.value = []
  }
}

async function ouvrirAjoutMedicament() {
  ajoutVisible.value = true
  ajoutMedicamentId.value = null
  ajoutNom.value = ''
  ajoutPosologie.value = ''
  ajoutQuantite.value = ''
  ajoutDuree.value = ''
  ajoutError.value = ''
  await chargerMedicamentsCatalogue()
}

function onMedicamentChoisi(valeur) {
  const m = medicaments.value.find((x) => x.id === valeur)
  if (m) ajoutNom.value = m.nom
}

async function confirmerAjoutMedicament() {
  if (!(await assurerConsultation())) return
  if (!ajoutMedicamentId.value && !ajoutNom.value.trim()) {
    ajoutError.value = 'Sélectionnez un médicament du catalogue ou saisissez un nom.'
    return
  }
  if (!String(ajoutPosologie.value ?? '').trim()) {
    ajoutError.value = 'Indiquez la posologie.'
    return
  }
  if (!quantiteValide(ajoutQuantite.value)) {
    ajoutError.value = 'Indiquez la quantité à acheter (nombre de boîtes ou de plaquettes).'
    return
  }
  ajoutEnCours.value = true
  ajoutError.value = ''
  try {
    await http.post(`/consultations/${consultation.value.id}/medicaments`, {
      medicamentId: ajoutMedicamentId.value ?? undefined,
      ordonnanceId: ordonnanceActive.value?.statut === 'EN_ATTENTE' ? ordonnanceActive.value.id : undefined,
      nom: ajoutNom.value || undefined,
      posologie: ajoutPosologie.value || undefined,
      quantite: String(ajoutQuantite.value),
      duree: ajoutDuree.value || undefined,
    })
    // Posologie saisie librement : ajoutée automatiquement à la liste paramétrée
    alimenterListe('POSOLOGIE', ajoutPosologie.value)
    // La modale reste ouverte pour enchaîner les prescriptions ;
    // seuls les champs sont réinitialisés.
    ajoutMedicamentId.value = null
    ajoutNom.value = ''
    ajoutPosologie.value = ''
    ajoutQuantite.value = ''
    ajoutDuree.value = ''
    toastSuccess('Médicament ajouté — vous pouvez en ajouter un autre.')
    await chargerDetail()
  } catch (e) {
    ajoutError.value = e.response?.data?.message || 'Erreur lors de l\'ajout.'
  } finally {
    ajoutEnCours.value = false
  }
}

/** « Posologie : … · Quantité à acheter : 2 plaquettes · Durée : … » */
function detailPrescription(p) {
  return (
    [
      p.posologie && `Posologie : ${p.posologie}`,
      p.quantite && `Quantité à acheter : ${quantiteDemandee(p)}`,
      p.duree && `Durée : ${p.duree}`,
    ]
      .filter(Boolean)
      .join(' · ') || '—'
  )
}

/** Quantité à acheter : nombre entier ≥ 1 (boîtes ou plaquettes). */
function quantiteValide(q) {
  return Number.isInteger(Number(q)) && Number(q) >= 1
}

/** Unité de vente du médicament choisi, affichée sous la quantité (« plaquettes »). */
function uniteDuMedicament(id, q) {
  const m = medicaments.value.find((x) => x.id === id)
  return m ? uniteVenteTexte(m.uniteVente, q || 2) : 'boîtes ou plaquettes'
}

async function retirerMedicament(p) {
  try {
    await http.delete(`/consultations/medicaments/${p.id}`)
    toastSuccess('Prescription retirée.')
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors du retrait.')
  }
}

// ── Onglet Soins : prescription → module Soins (sans caisse) ──
const soinsPrescrits = computed(() => consultation.value?.soins ?? [])
const soinVisible = ref(false)
const soinEnCours = ref(false)
const soinErreur = ref('')
const formSoin = reactive({ typeSoinId: null, foisParJour: 1, dureeJours: 1, instructions: '', lignes: [] })
const totalAdministrationsSoin = computed(
  () => Math.max(1, Number(formSoin.foisParJour) || 1) * Math.max(1, Number(formSoin.dureeJours) || 1),
)

/** Seuls les médicaments consommables disponibles en stock sont proposés. */
const optionsConsommables = computed(() =>
  medicaments.value
    .filter((m) => m.consommable && m.stock > 0)
    .map((m) => ({
      value: m.id,
      label: `${m.nom}${m.dosage ? ' — ' + m.dosage : ''}${m.forme ? ' (' + m.forme + ')' : ''} · stock ${m.stock}`,
    })),
)

/** Ligne de saisie en bas du tableau : « Ajouter » la reporte dans le tableau. */
const ligneSaisie = reactive({})
function viderLigneSaisie() {
  Object.assign(ligneSaisie, {
    medicamentId: null,
    dose: '1',
    unite: '',
    voie: null,
    posologie: '',
    quantitePharmacie: totalAdministrationsSoin.value,
    quantiteManuelle: false,
  })
}
viderLigneSaisie()

function nomConsommable(id) {
  const m = medicaments.value.find((x) => x.id === id)
  return m ? `${m.nom}${m.dosage ? ' — ' + m.dosage : ''}` : '—'
}

/** Ajoute la ligne saisie au tableau (false si elle est incomplète). */
function ajouterLigneSoin() {
  if (!ligneSaisie.medicamentId) {
    soinErreur.value = 'Choisissez le médicament consommable.'
    return false
  }
  if (!String(ligneSaisie.dose ?? '').trim()) {
    soinErreur.value = 'Indiquez la quantité par prise.'
    return false
  }
  soinErreur.value = ''
  formSoin.lignes.push({ ...ligneSaisie, quantitePharmacie: Number(ligneSaisie.quantitePharmacie) || 1 })
  viderLigneSaisie()
  return true
}

// Quantité à retirer à la pharmacie : dose × nombre d'administrations (tant qu'elle n'est pas saisie à la main)
watch(
  () => [
    totalAdministrationsSoin.value,
    formSoin.lignes.map((l) => l.dose).join('|'),
    ligneSaisie.dose,
  ],
  () => {
    ;[...formSoin.lignes, ligneSaisie].forEach((l) => {
      if (!l.quantiteManuelle) l.quantitePharmacie = quantiteSuggeree(l.dose, totalAdministrationsSoin.value)
    })
  },
)

async function ouvrirPrescriptionSoin() {
  Object.assign(formSoin, { typeSoinId: null, foisParJour: 1, dureeJours: 1, instructions: '', lignes: [] })
  viderLigneSaisie()
  soinErreur.value = ''
  soinVisible.value = true
  await chargerMedicamentsCatalogue()
}

async function confirmerSoin() {
  if (!(await assurerConsultation())) return
  if (!formSoin.typeSoinId) {
    soinErreur.value = 'Choisissez le type de soin.'
    return
  }
  // Médicament choisi dans la ligne de saisie mais pas encore ajouté : on l'ajoute
  if (ligneSaisie.medicamentId && !ajouterLigneSoin()) return
  const lignes = formSoin.lignes
  soinEnCours.value = true
  soinErreur.value = ''
  try {
    await http.post(`/consultations/${consultation.value.id}/soins`, {
      typeSoinId: formSoin.typeSoinId,
      foisParJour: Number(formSoin.foisParJour),
      dureeJours: Number(formSoin.dureeJours),
      instructions: formSoin.instructions || undefined,
      lignes: lignes.map((l) => ({
        medicamentId: l.medicamentId,
        dose: l.dose,
        unite: l.unite || undefined,
        voie: l.voie || undefined,
        posologie: l.posologie || undefined,
        quantitePharmacie: Number(l.quantitePharmacie) || 1,
      })),
    })
    lignes.forEach((l) => alimenterListe('POSOLOGIE', l.posologie))
    soinVisible.value = false
    toastSuccess('Soin prescrit — il est visible dans le module Soins.')
    await chargerDetail()
  } catch (e) {
    const m = e.response?.data?.message
    soinErreur.value = Array.isArray(m) ? m.join(' · ') : m || 'Erreur lors de la prescription du soin.'
  } finally {
    soinEnCours.value = false
  }
}

async function retirerSoin(s) {
  if (!(await confirmer(`Retirer le soin « ${s.typeSoin} » ?`))) return
  try {
    await http.delete(`/consultations/soins/${s.id}`)
    toastSuccess('Soin retiré.')
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors du retrait.')
  }
}

async function arreterSoin(s) {
  if (!(await confirmer(`Arrêter le soin « ${s.typeSoin} » ? Les administrations restantes ne seront pas faites.`))) return
  try {
    await http.post(`/consultations/soins/${s.id}/arreter`)
    toastSuccess('Soin arrêté.')
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || "Erreur lors de l'arrêt du soin.")
  }
}

async function prescrireExamen(l) {
  if (!consultation.value) return
  try {
    await http.post(`/consultations/${consultation.value.id}/examens`, {
      lignesIds: [l.id],
    })
    toastSuccess(`Examen prescrit : ${l.libelle} — payable à la caisse.`)
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de la prescription.')
  }
}

/** Case « Hors clinique » : examen labo / imagerie prescrit, ni payé ni commencé à la clinique. */
function examenBasculable(l) {
  return (
    !!l.prestationId &&
    ['EXAMEN_LABO', 'IMAGERIE'].includes(l.prestation?.type) &&
    ['EN_ATTENTE', 'EXTERNE'].includes(l.statut) &&
    !resultatExamen(l)
  )
}

const examenHorsCliniqueEnCours = ref(null)
async function basculerExamenHorsClinique(l, horsClinique) {
  examenHorsCliniqueEnCours.value = l.id
  try {
    await http.patch(`/consultations/examens/${l.id}/hors-clinique`, { horsClinique })
    toastSuccess(
      horsClinique
        ? `${l.libelle} : fait hors clinique — il n'apparaît ni à la caisse, ni au labo / à l'imagerie.`
        : `${l.libelle} : à faire à la clinique — renvoyé à la caisse.`,
    )
  } catch (e) {
    toastError(e.response?.data?.message || 'Modification impossible.')
  } finally {
    examenHorsCliniqueEnCours.value = null
    await chargerDetail()
  }
}

async function retirerExamen(l) {
  if (!consultation.value) return
  try {
    await http.delete(`/consultations/examens/${l.id}`)
    toastSuccess('Prescription d\'examen retirée.')
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors du retrait.')
  }
}

// ── Ajout d'un examen depuis le catalogue (labo, imagerie…) ──
const nouvelExamenId = ref(null)
const nouvelExamenLaboId = ref(null)
const nouvelExamenImagerieId = ref(null)
const ajoutExamenEnCours = ref(false)
const prestationsCatalogue = ref([])

// ── Lits libres (prescription d'hospitalisation, §13) ──
const litsLibres = ref([])
const optionsLitsLibres = computed(() =>
  litsLibres.value.map((l) => ({
    value: l.id,
    label: l.label,
  })),
)

async function chargerLits() {
  try {
    const { data } = await http.get('/hospitalisation/lits', {
      params: { cliniqueId: cliniqueId.value },
    })
    litsLibres.value = (Array.isArray(data) ? data : []).filter((l) => l.actif && !l.occupe)
  } catch {
    litsLibres.value = []
  }
}

/** Examens du catalogue proposés au médecin : actifs, hors consultation, pas déjà sur le passage. */
/** Examens prescriptibles, séparés par service : laboratoire et imagerie. */
const optionsExamensCatalogue = computed(() => {
  const deja = new Set(
    (detail.value?.passage.prestations ?? [])
      .map((l) => l.prestationId)
      .filter(Boolean),
  )
  return prestationsCatalogue.value
    .filter((p) => p.actif && p.type !== 'CONSULTATION' && !deja.has(p.id))
    .map((p) => ({ value: p.id, label: p.libelle, type: p.type }))
})

const optionsExamensLabo = computed(() =>
  optionsExamensCatalogue.value
    .filter((o) => o.type === 'EXAMEN_LABO')
    .map(({ value, label }) => ({ value, label })),
)

const optionsExamensImagerie = computed(() =>
  optionsExamensCatalogue.value
    .filter((o) => o.type === 'IMAGERIE')
    .map(({ value, label }) => ({ value, label })),
)

async function chargerPrestations() {
  try {
    const { data } = await http.get('/prestations', {
      params: { perPage: 0, cliniqueId: cliniqueId.value },
    })
    prestationsCatalogue.value = Array.isArray(data) ? data : data.data ?? []
  } catch {
    // catalogue optionnel
  }
}

async function ajouterExamen() {
  if (!nouvelExamenId.value || !(await assurerConsultation())) return
  ajoutExamenEnCours.value = true
  try {
    await http.post(`/consultations/${consultation.value.id}/examens/ajouter`, {
      prestationId: nouvelExamenId.value,
    })
    toastSuccess('Examen ajouté à la prescription — payable à la caisse.')
    nouvelExamenId.value = null
    nouvelExamenLaboId.value = null
    nouvelExamenImagerieId.value = null
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || "Impossible d'ajouter l'examen.")
  } finally {
    ajoutExamenEnCours.value = false
  }
}

// Saisie libre : examen non réalisé dans la clinique (non facturable)
const nouvelExamenLibre = ref('')

async function ajouterExamenLibre() {
  const libelle = nouvelExamenLibre.value.trim()
  if (!libelle || !(await assurerConsultation())) return
  ajoutExamenEnCours.value = true
  try {
    await http.post(`/consultations/${consultation.value.id}/examens/ajouter`, {
      libelle,
    })
    toastSuccess('Examen externe ajouté à la prescription (non facturable).')
    nouvelExamenLibre.value = ''
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || "Impossible d'ajouter l'examen.")
  } finally {
    ajoutExamenEnCours.value = false
  }
}

const savingOrdo = ref(false)

async function sauvegarderOrdonnance() {
  if (!consultation.value) return
  savingOrdo.value = true
  try {
    await http.post(`/consultations/${consultation.value.id}/ordonnance-sauvegarder`)
    await chargerDetail()
    // Affiche l'aperçu de l'ordonnance sauvegardée
    construireApercu()
    apercuVisible.value = true
    toastSuccess('Ordonnance sauvegardée.')
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de la sauvegarde.')
  } finally {
    savingOrdo.value = false
  }
}

// ── Ordonnances multiples : une consultation peut porter plusieurs ordonnances ──
const ordonnanceActiveId = ref(null)
const creationOrdonnance = ref(false)
const ordonnancesConsult = computed(() => consultation.value?.ordonnances ?? [])
const ordonnanceActive = computed(
  () => ordonnancesConsult.value.find((o) => o.id === ordonnanceActiveId.value) ?? null,
)
/** Médicaments de l'ordonnance sélectionnée (tous s'il n'y a pas encore d'ordonnance). */
const medicamentsOrdonnance = computed(() => {
  const tous = consultation.value?.medicaments ?? []
  return ordonnanceActive.value ? tous.filter((m) => m.ordonnanceId === ordonnanceActive.value.id) : tous
})
function nbMedicamentsOrdonnance(id) {
  return (consultation.value?.medicaments ?? []).filter((m) => m.ordonnanceId === id).length
}
// À chaque rechargement : garder l'ordonnance choisie, sinon se placer sur la plus récente
watch(ordonnancesConsult, (liste) => {
  if (!liste.some((o) => o.id === ordonnanceActiveId.value)) {
    ordonnanceActiveId.value = liste.length ? liste[liste.length - 1].id : null
  }
}, { immediate: true })

// « Le patient achète hors de la clinique » : l'ordonnance sort de la liste « en attente » de la pharmacie
const horsCliniqueEnCours = ref(false)
async function basculerHorsClinique(horsClinique) {
  if (!ordonnanceActive.value || !passageCourant.value) return
  horsCliniqueEnCours.value = true
  try {
    await http.patch(`/consultations/ordonnances/${ordonnanceActive.value.id}/hors-clinique`, { horsClinique })
    toastSuccess(
      horsClinique
        ? `Ordonnance ${ordonnanceActive.value.numero} : achat hors clinique — elle n'apparaît pas à la pharmacie.`
        : `Ordonnance ${ordonnanceActive.value.numero} : renvoyée à la pharmacie de la clinique.`,
    )
    await chargerDetail()
  } catch (e) {
    toastError(e.response?.data?.message || 'Modification impossible.')
    await chargerDetail()
  } finally {
    horsCliniqueEnCours.value = false
  }
}

async function nouvelleOrdonnance() {
  if (!(await assurerConsultation())) return
  creationOrdonnance.value = true
  try {
    const { data } = await http.post(`/consultations/${consultation.value.id}/ordonnances`)
    await chargerDetail()
    ordonnanceActiveId.value = data.id
    toastSuccess(`Ordonnance ${data.numero} prête : ajoutez les médicaments.`)
  } catch (e) {
    toastError(e.response?.data?.message || 'Création de l\'ordonnance impossible.')
  } finally {
    creationOrdonnance.value = false
  }
}

/** Numéros des ordonnances présentes dans l'aperçu (une ordonnance peut occuper plusieurs demi-pages). */
const numerosImpr = computed(() => [...new Set(ordonnancesImpr.value.map((o) => o.numero).filter(Boolean))])

/** Ordonnances de la consultation qui portent au moins un médicament. */
const ordonnancesAvecMedicaments = computed(() =>
  ordonnancesConsult.value.filter((o) => nbMedicamentsOrdonnance(o.id) > 0),
)

/** Nombre maximal de médicaments par demi-page : au-delà, la suite passe sur la demi-page suivante. */
const MEDICAMENTS_PAR_DEMI_PAGE = 8

/** Découpe une ordonnance en demi-pages de 8 médicaments (numérotation continue, « 1/2 », « 2/2 »…). */
function decouperEnDemiPages(base, numero, liste) {
  const medicaments = [...liste].sort((a, b) => a.id - b.id) // ordre de saisie
  const total = Math.max(1, Math.ceil(medicaments.length / MEDICAMENTS_PAR_DEMI_PAGE))
  return Array.from({ length: total }, (_, k) => ({
    ...base,
    numero,
    page: k + 1,
    total,
    decalage: k * MEDICAMENTS_PAR_DEMI_PAGE,
    medicaments: medicaments.slice(k * MEDICAMENTS_PAR_DEMI_PAGE, (k + 1) * MEDICAMENTS_PAR_DEMI_PAGE),
  }))
}

/** Construit l'ordonnance sélectionnée (ou toutes) pour l'aperçu et l'impression. */
function construireApercu(toutes = false) {
  if (!consultation.value || !passageCourant.value) return
  const base = {
    patient: passageCourant.value.patient,
    passage: passageCourant.value,
    date: new Date(),
    medecinNom: `Dr ${auth.user?.personnel?.nom ?? ''} ${auth.user?.personnel?.prenom ?? ''}`.trim(),
    medecinId: consultation.value.medecinId,
  }
  const meds = consultation.value.medicaments ?? []
  ordonnancesImpr.value = toutes
    ? ordonnancesAvecMedicaments.value.flatMap((o) =>
        decouperEnDemiPages(base, o.numero, meds.filter((m) => m.ordonnanceId === o.id)),
      )
    : // Par défaut, seule l'ordonnance sélectionnée est imprimée (elles sont indépendantes)
      decouperEnDemiPages(base, ordonnanceActive.value?.numero ?? null, medicamentsOrdonnance.value)
}

/** L'ordonnance s'imprime sur une demi-page A4 : ouvre l'aperçu avant impression. */
async function imprimerOrdonnance() {
  construireApercu()
  apercuVisible.value = true
}

/**
 * Historique : réimprime une ordonnance d'un passage antérieur (ou toutes) au format demi-A4,
 * avec la date de la consultation et le médecin qui l'a prescrite.
 */
function imprimerOrdonnancesHistorique(groupe = null) {
  const h = historiqueDetail.value
  if (!h) return
  const base = {
    patient: detail.value?.passage?.patient ?? {},
    passage: h.passage ?? {},
    date: h.createdAt,
    medecinNom: histMedecin.value,
    medecinId: h.medecinId,
  }
  ordonnancesImpr.value = (groupe ? [groupe] : histOrdonnances.value).flatMap((g) =>
    decouperEnDemiPages(base, g.numero, g.medicaments),
  )
  if (ordonnancesImpr.value.length) lancerImpression('ordonnance')
}

/** Toutes les ordonnances de la consultation, deux par page A4. */
function imprimerToutesOrdonnances() {
  construireApercu(true)
  apercuVisible.value = true
}

/** Imprime ce que montre l'aperçu (une ordonnance ou toutes). */
async function imprimerNavigateur() {
  lancerImpression('ordonnance')
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('fr-FR')
}

function formatDateHeure(d) {
  return new Date(d).toLocaleString('fr-FR')
}

onMounted(async () => {
  // Logo de la clinique paramétré (même image que la page de connexion)
  http
    .get('/auth/config-public')
    .then(({ data }) => (logoParametre.value = data?.loginImage || ''))
    .catch(() => {})
  chargerPrestations()
  chargerMedicamentsCatalogue()
  chargerLits()
  chargerFile()
  // Signal de vie du poste : un médecin DISPONIBLE sans heartbeat est considéré
  // « poste éteint » et ne reçoit plus de patients (seuil : 2 minutes).
  if (estMedecin.value) {
    pingTimer = setInterval(() => {
      http.post('/consultations/ping').catch(() => {})
    }, 60000)
    http.post('/consultations/ping').catch(() => {})
  }
  try {
    const { data } = await http.get('/cliniques')
    cliniqueAdresse.value =
      data.find((x) => x.id === cliniqueId.value)?.adresse ?? ''
  } catch {
    // adresse vide si l'API ne répond pas
  }
})
onUnmounted(() => {
  clearTimeout(rechercheTimer)
  clearInterval(pingTimer)
})
</script>

<style scoped>
/* Fiches d'échographie dans la modale de résultat (visibles par le médecin) */
.resultat-fiches {
  margin-top: 14px;
  border-top: 1px dashed var(--border);
  padding-top: 10px;
}
.resultat-fiches h3 {
  font-size: 13px;
  color: #0f766e;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 8px;
}
.resultat-fiche {
  background: #f8fafc;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 8px;
}
.resultat-fiche-titre {
  font-weight: 700;
  font-size: 13.5px;
  margin-bottom: 6px;
}
.resultat-fiche-texte {
  white-space: pre-wrap;
  font-size: 13px;
  line-height: 1.5;
  color: #334155;
}
.resultat-fiche-texte .val {
  font-weight: 800;
  font-family: 'Georgia', 'Times New Roman', serif;
}
.btn-lien {
  background: none;
  border: none;
  color: #0d9488;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
  padding: 0;
  font-size: 13px;
}
.btn-lien:hover {
  color: #0f766e;
}

.consultation-page {
  min-height: 100vh;
  background: linear-gradient(170deg, #ffffff 0%, #eef9f7 55%, #e3f4f0 100%);
  display: flex;
  flex-direction: column;
}

.consultation-header {
  background: linear-gradient(120deg, #0d9488 0%, #0f766e 55%, #115e59 100%);
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 6px 24px rgba(13, 71, 67, 0.28);
}
.header-inner {
  max-width: none;
  margin: 0 auto;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-logo {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 21px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 13px;
}
.brand-text {
  display: flex;
  flex-direction: column;
}
.brand-text strong {
  color: #fff;
  font-size: 16px;
  font-weight: 800;
}
.brand-text span {
  color: rgba(236, 253, 245, 0.75);
  font-size: 12px;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.date-pill {
  padding: 5px 13px;
  font-size: 12.5px;
  font-weight: 600;
  color: #ecfdf5;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  text-transform: capitalize;
}
.btn-back {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.45);
}
.btn-back:hover {
  background: rgba(255, 255, 255, 0.16);
}

.consultation-content {
  flex: 1;
  width: 100%;
  max-width: none;
  margin: 0 auto;
  padding: 20px 24px;
}

.search-card {
  margin-bottom: 16px;
}
.resultats {
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 8px;
  max-height: 220px;
  overflow-y: auto;
}
.resultats li {
  padding: 10px 14px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--border);
}
.resultats li:hover {
  background: var(--primary-light);
}
.resultats li.non-consultable {
  opacity: 0.6;
}
.resultats span {
  font-size: 12px;
  color: var(--text-muted);
}

.fiche-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  background: #f0fdfa;
  border-color: #c9ece5;
}
.fiche-info {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}
.fiche-ligne {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13.5px;
}
.fiche-label {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}
.code-chip {
  font-family: Consolas, monospace;
  font-weight: 700;
  color: #0f766e;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 12.5px;
  width: fit-content;
}

.consultation-tabs {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.tabs-nav {
  display: flex;
  gap: 6px;
  border-bottom: 2px solid #d5eee9;
  flex-wrap: wrap;
}
.tab-btn {
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  color: #5f857f;
  background: transparent;
  border: none;
  border-bottom: 3px solid transparent;
  margin-bottom: -2px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}
.tab-btn:hover {
  color: #0f766e;
}
.tab-btn.active {
  color: #0f766e;
  border-bottom-color: #0d9488;
}

/* Bascule disponibilité du médecin */
.dispo-btn {
  border-radius: 999px;
  font-weight: 800;
  padding: 8px 16px;
  border: 1.5px solid;
}
.dispo-on {
  background: #dcfce7;
  color: #166534;
  border-color: #86efac;
}
.dispo-off {
  background: #fee2e2;
  color: #991b1b;
  border-color: #fca5a5;
}

/* Badge compteur de la file d'attente */
.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  margin-left: 6px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #475569;
  font-size: 12px;
  font-weight: 800;
}
.tab-count-actif {
  background: #0d9488;
  color: #ffffff;
}

/* Ancien layout deux colonnes (conservé, non utilisé) */
.consultation-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 16px;
  align-items: start;
}
@media (max-width: 1000px) {
  .consultation-grid {
    grid-template-columns: 1fr;
  }
}

.bloc-inactif .prescriptions-fiche {
  opacity: 0.45;
  pointer-events: none;
}
.prix-ligne {
  font-weight: 700;
  color: var(--primary);
}
.section-title {
  font-size: 13px;
  font-weight: 700;
  color: #0f766e;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin: 18px 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid #ddf1ee;
}
.constantes-box {
  background: #f8fdfb;
  border: 1px solid #d5eee9;
  border-radius: 10px;
  padding: 6px 14px 10px;
  margin-bottom: 8px;
}

/* Ajout d'un examen depuis le catalogue */
.ajout-examen {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.ajout-examen-select {
  flex: 1;
  min-width: 280px;
}

/* Cases à cocher façon fiche papier */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
/* Traitement antérieur : médicaments, durée et dose sur une même ligne */
.traitement-champs {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 0 16px;
}
.traitement-champs .field {
  margin-bottom: 0;
}
/* Variante à deux champs (antécédents chirurgicaux) */
.traitement-champs.deux {
  grid-template-columns: 2fr 1fr;
}
@media (max-width: 640px) {
  .traitement-champs {
    grid-template-columns: 1fr;
  }
}
.chip {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
  background: #fbfefd;
  border: 1.5px solid #c9ece5;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s, color 0.12s;
  user-select: none;
}
.chip:hover {
  border-color: #8bc34a;
}
.chip.actif {
  background: #d9f2e8;
  border-color: #0f766e;
  color: #0f5f59;
}
.chip input {
  display: none;
}
.mt-6 {
  margin-top: 6px;
}
.fiche-constantes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px 12px;
  background: #f8fdfb;
  border: 1px solid #d5eee9;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 10px;
}
.constante-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}
/* IMC : bleu = inférieur à la normale, vert = normal, rouge = supérieur (classification OMS, adultes) */
.constante-item input.imc-bas {
  background: #dbeafe !important;
  color: #1d4ed8 !important;
  border-color: #3b82f6 !important;
  font-weight: 800;
}
.constante-item input.imc-normal {
  background: #dcfce7 !important;
  color: #15803d !important;
  border-color: #22c55e !important;
  font-weight: 800;
}
.constante-item input.imc-haut {
  background: #fee2e2 !important;
  color: #b91c1c !important;
  border-color: #ef4444 !important;
  font-weight: 800;
}
.imc-classe {
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
}
.imc-texte-bas {
  color: #1d4ed8;
}
.imc-texte-normal {
  color: #15803d;
}
.imc-texte-haut {
  color: #b91c1c;
}
/* Historique : IMC coloré (couleur conservée à l'impression) */
.imc-historique {
  font-weight: 700;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
/* Enfant (< 18 ans) : orange, se référer au Z-score */
.constante-item input.imc-enfant {
  background: #ffedd5 !important;
  color: #c2410c !important;
  border-color: #f97316 !important;
  font-weight: 800;
}
.imc-texte-enfant {
  color: #c2410c;
  font-weight: 700;
}
.constante-item input {
  padding: 7px 10px;
  border: 1px solid #d7e9e6;
  border-radius: 8px;
  font-size: 13.5px;
  font-family: inherit;
  background: #fff;
}
.constante-item input:focus {
  outline: none;
  border-color: #8bc34a;
  box-shadow: 0 0 0 3px rgba(139, 195, 74, 0.15);
}
.constantes-grid {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 13.5px;
}
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 14px;
}
.validation-row {
  border-top: 1px solid var(--border);
  padding-top: 14px;
  justify-content: space-between;
  flex-wrap: wrap;
}
.ordo-save-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.ordo-saved-badge {
  font-size: 12px;
}
.btn-validate {
  background: #16a34a;
}
.small-note {
  font-size: 13px;
}
.modal-soin {
  max-width: 1280px;
  width: 96vw;
}
/* Ligne de saisie : les colonnes rétrécissent sans déborder (min-width: 0) */
.soin-saisie {
  display: grid;
  grid-template-columns: minmax(0, 2.4fr) minmax(0, 0.9fr) minmax(0, 1.1fr) minmax(0, 1.3fr) minmax(0, 1.6fr) minmax(0, 0.9fr) auto;
  gap: 10px;
  align-items: end;
  background: var(--primary-light);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 12px 0;
  margin-bottom: 12px;
}
.soin-saisie .field {
  min-width: 0;
}
.soin-saisie .field input {
  width: 100%;
  box-sizing: border-box;
}
.soin-saisie-bouton .btn {
  white-space: nowrap;
}
@media (max-width: 900px) {
  .soin-saisie {
    grid-template-columns: 1fr 1fr;
  }
}
.soin-tableau {
  width: 100%;
  margin-bottom: 12px;
}
.soin-tableau th,
.soin-tableau td {
  padding: 6px 8px;
  vertical-align: middle;
}
.soin-tableau .soin-qte {
  width: 70px;
  padding: 4px 6px;
}
.soin-nowrap {
  white-space: nowrap;
}
.soin-vide {
  text-align: center;
  font-style: italic;
}
.btn-add {
  margin-top: 8px;
}
.checkbox-field {
  display: flex;
  align-items: center;
}

.historique-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.historique-item {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.historique-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.historique-head span {
  color: var(--text-muted);
  font-size: 12px;
}
.synthese-dossier {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.synthese-bloc {
  padding: 12px 14px;
  background: #f8fafc;
  border: 1px solid #dbe7e4;
  border-radius: 10px;
}
.synthese-bloc h3 {
  margin: 0 0 6px;
  font-size: 13.5px;
  color: #0f5f59;
}
.synthese-bloc ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.6;
}
.historique-diag {
  font-weight: 600;
}
.historique-meds {
  color: #475569;
  font-size: 12.5px;
}

/* ---------- Fiche de consultation imprimable (format papier) ---------- */
@media screen {
  #fiche-print {
    position: fixed;
    left: -10000px;
    top: 0;
  }
  /* Aperçu avant impression : la fiche flotte au-dessus de la page */
  #fiche-print.apercu-flottant {
    left: 50% !important;
    transform: translateX(-50%);
    top: 62px;
    z-index: 150;
    max-height: calc(100vh - 82px);
    overflow-y: auto;
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
  }
  /* Ordonnance d'examens : flottante quand son aperçu est ouvert */
  #ordo-examens-print {
    position: fixed;
    left: 50% !important;
    transform: translateX(-50%);
    top: 62px;
    z-index: 150;
    max-height: calc(100vh - 82px);
    overflow-y: auto;
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
  }
}
/* Pendant l'aperçu de l'ordonnance d'examens, la fiche ne doit pas s'imprimer */
@media print {
  .masque-impression {
    display: none !important;
  }
}
.apercu-voile {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  z-index: 140;
}
.apercu-barre {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 160;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 20px;
  background: #134e4a;
  color: #ecfdf5;
  font-size: 13.5px;
  flex-wrap: wrap;
}
.apercu-barre-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
.apercu-barre .btn-back {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.45);
}
.apercu-barre .btn-back:hover {
  background: rgba(255, 255, 255, 0.16);
}

/* ---------- Résultat scanné d'un examen hors clinique ---------- */
.doc-externe-voile {
  z-index: 400; /* au-dessus de la fenêtre d'historique */
}
.doc-externe {
  width: min(1000px, 96vw);
  max-width: none;
}
.doc-externe-zone {
  height: 68vh;
  overflow: auto;
  text-align: center;
  background: #0f172a;
  border-radius: 8px;
}
.doc-externe-zone img {
  max-width: 100%;
}
.doc-externe-zone iframe {
  width: 100%;
  height: 100%;
  border: none;
  background: #fff;
}
@media screen {
  .hist-panneau {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    top: 118px;
    z-index: 150;
    width: min(1150px, calc(100vw - 24px));
    max-height: calc(100vh - 134px);
    overflow-y: auto;
    padding: 20px 22px;
    background: #fff;
    border-radius: 10px;
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
  }
}
.hist-panneau h2 {
  margin: 0 0 4px;
  font-size: 17px;
}
.alert-info-examen {
  margin-bottom: 10px;
  padding: 8px 12px;
  font-size: 13px;
  color: #1e3a8a;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
}
.hist-ajout {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.hist-ajout input {
  flex: 1;
}
.hist-actions {
  white-space: nowrap;
}
.hist-document {
  display: block;
  max-width: 100%;
  margin: 8px auto 0;
  border: 1px solid #cbd5e1;
}

/* ---------- Ordonnances multiples : puces de sélection ---------- */
/* Ordonnance « achat hors clinique » */
.ordo-hors-clinique {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 14px 0 4px;
  padding: 10px 12px;
  border: 1.5px dashed var(--border-champ);
  border-radius: 10px;
  cursor: pointer;
  font-size: 13.5px;
}
.ordo-hors-clinique input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  accent-color: #b45309;
  flex-shrink: 0;
}
.ordo-hors-clinique small {
  display: block;
  margin-top: 2px;
  color: var(--text-muted);
}
.ordo-hors-clinique.actif {
  border-color: #f59e0b;
  background: #fffbeb;
}
.ordo-barre {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.ordo-puce {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  font-size: 13px;
  font-weight: 700;
  color: #475569;
  background: #fbfefd;
  border: 1.5px solid #c9ece5;
  border-radius: 999px;
  cursor: pointer;
}
.ordo-puce.actif {
  color: #0f5f59;
  background: #d9f2e8;
  border-color: #0f766e;
}
.ordo-puce.traitee {
  border-style: dashed;
}
.ordo-puce-etat {
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
}
.ordo-puce-nb {
  padding: 1px 7px;
  font-size: 11px;
  border-radius: 999px;
  background: rgba(15, 118, 110, 0.15);
}

/* ---------- Historique : fenêtre à onglets + feuille A4 ---------- */
.hist-barre {
  align-items: center;
}
.hist-onglets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.hist-onglet {
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 700;
  color: #d1fae5;
  background: rgba(255, 255, 255, 0.1);
  border: 1.5px solid rgba(255, 255, 255, 0.3);
  border-radius: 999px;
  cursor: pointer;
}
.hist-onglet:hover {
  background: rgba(255, 255, 255, 0.2);
}
.hist-onglet.actif {
  color: #134e4a;
  background: #fff;
  border-color: #fff;
}
.hist-onglet-nb {
  margin-left: 6px;
  padding: 1px 7px;
  font-size: 11px;
  border-radius: 999px;
  background: rgba(15, 118, 110, 0.25);
}
@media screen {
  #hist-print {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    top: 118px;
    z-index: 150;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 134px);
    overflow-y: auto;
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
  }
}
.hist-a4 {
  min-height: 240mm;
  font-size: 12.5px;
}
.hist-bloc {
  margin-bottom: 10px;
  page-break-inside: avoid;
}
.hist-texte {
  white-space: pre-wrap;
}
.hist-imprimer-une {
  float: right;
  font-size: 11px;
  text-transform: none;
  letter-spacing: 0;
}
.hist-valide {
  font-style: italic;
  color: #475569;
}
.hist-vide {
  margin: 24px 0;
  text-align: center;
  color: #64748b;
  font-style: italic;
}
@media print {
  .hist-a4 {
    min-height: 0;
  }
}

/* ---------- Ordonnance d'examens (A4) ---------- */
.ordo-ex-a4 {
  width: 210mm;
  max-width: 100%;
  margin: 0 auto;
  background: #fff;
  padding: 10mm 12mm;
  font-family: 'Segoe UI', system-ui, sans-serif;
  color: #111;
  font-size: 12px;
  line-height: 1.5;
}
.ordo-ex-infos {
  margin-bottom: 8px;
}
.ordo-ex-infos .fiche-a4-ligne {
  display: flex;
  gap: 10px;
  margin: 3px 0;
}
.ordo-ex-label {
  font-weight: 700;
  min-width: 110px;
  flex-shrink: 0;
}
.examens-impression {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px dashed var(--primary);
  border-radius: 10px;
  background: #f0faf8;
}
.ordo-ex-table {
  width: 100%;
  border-collapse: collapse;
  margin: 6px 0;
}
.ordo-ex-table th,
.ordo-ex-table td {
  border: 1px solid #111;
  padding: 5px 8px;
  text-align: left;
}
.ordo-ex-table th {
  background: #f1f5f9;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.ordo-ex-fait {
  display: inline-block;
  background: #dcfce7;
  color: #166534;
  border: 1px solid #86efac;
  border-radius: 999px;
  padding: 2px 10px;
  font-weight: 700;
  font-size: 11px;
}
.ordo-ex-reste {
  display: inline-block;
  background: #fee2e2;
  color: #991b1b;
  border: 1px solid #fca5a5;
  border-radius: 999px;
  padding: 2px 10px;
  font-weight: 700;
  font-size: 11px;
}
.ordo-ex-sign {
  margin-top: 14px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
}
.ordo-ex-sign-date {
  font-size: 11.5px;
  align-self: center;
}
.ordo-ex-sign-doc {
  text-align: center;
  font-size: 11.5px;
}
.ordo-ex-sign-doc p {
  margin: 0 0 2px;
  font-weight: 600;
}
@media print {
  .ordo-ex-a4 {
    width: 100%;
    padding: 0;
    margin: 0;
  }
  .ordo-ex-a4 * {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .ordo-ex-infos,
  .ordo-ex-table,
  .ordo-ex-sign {
    page-break-inside: avoid;
  }
}
.fiche-a4 {
  width: 210mm;
  max-width: 100%;
  margin: 0 auto;
  background: #fff;
  padding: 8mm 10mm;
  font-family: 'Segoe UI', system-ui, sans-serif;
  color: #111;
  font-size: 11px;
  line-height: 1.3;
}
.fiche-a4-head {
  text-align: center;
  margin-bottom: 4px;
}
.fiche-a4-head h1 {
  font-size: 15px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin: 0;
}
.fiche-a4-head p {
  font-size: 10.5px;
  margin: 1px 0 0;
  color: #333;
}
.fiche-a4-titre {
  text-align: center;
  font-size: 13px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin: 0 0 6px;
  text-decoration: underline;
}
.fiche-a4-section {
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1px solid #111;
  margin: 7px 0 3px;
  padding-bottom: 1px;
}
.fiche-a4-ligne {
  margin: 1.5px 0;
}
.fiche-a4-ligne strong {
  margin-right: 2px;
}
.fiche-a4-texte {
  margin: 2px 0;
  white-space: pre-wrap;
  min-height: 12px;
}
.fiche-a4-sign {
  margin-top: 10px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
}
.fiche-a4-sign-date {
  font-size: 11px;
  align-self: center;
}
.fiche-a4-sign-doc {
  text-align: center;
  font-size: 11px;
}
.fiche-a4-sign-doc p {
  margin: 0 0 2px;
  font-weight: 600;
}
/* À l'impression, les hauteurs fixes sont neutralisées (règle globale) : le cadre
   garde sa taille grâce à une marge interne. */
@media print {
  .fiche-a4-cachet {
    padding: 20px 8px;
  }
}
.fiche-a4-cachet {
  border: 1px solid #111;
  border-radius: 6px;
  width: 160px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #555;
  font-style: italic;
}
@media print {
  .fiche-a4 {
    width: 100%;
    padding: 0;
    margin: 0;
  }
  .fiche-a4-titre,
  .fiche-a4-section,
  .fiche-a4-ligne,
  .fiche-a4-sign {
    page-break-inside: avoid;
  }
}

.examen-hors-clinique {
  text-align: center;
}
.examen-hors-clinique input {
  width: 18px;
  height: 18px;
  cursor: pointer;
}
/* ---------- Ordonnance format A4 ---------- */
@media screen {
  #ordo-print {
    position: fixed;
    left: -10000px;
    top: 0;
  }
}
/* Pas de « size » : l'utilisateur choisit le papier et l'orientation dans la boîte d'impression */
@media print {
  @page {
    margin: 16mm 14mm;
  }
}
/* ── Certificat d'arrêt de travail (modèle officiel) ── */
@media screen {
  #certificat-print {
    position: fixed;
    left: -10000px;
    top: 0;
  }
}
.certificat-a4 {
  width: 182mm;
  max-width: 100%;
  min-height: 262mm; /* toute la page A4 (marges d'impression déduites) */
  margin: 0 auto;
  background: #fff;
  padding: 10mm 12mm;
  font-family: Arial, Helvetica, sans-serif; /* police du modèle Word */
  color: #111;
  font-size: 15px;
  line-height: 1.8;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  text-transform: none;
}
/* En paysage, la hauteur A4 portrait déborderait sur une 2ᵉ page */
@media print and (orientation: landscape) {
  .certificat-a4 {
    min-height: auto;
  }
}
.cert-entete {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 4mm;
  border-bottom: 3px double #0d6e63;
}
.cert-logo,
.cert-logo-equilibre {
  width: 30mm;
  height: 28mm;
  flex-shrink: 0;
}
.cert-logo {
  object-fit: contain;
}
.cert-numero {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  font-size: 13px;
  font-weight: 800;
  white-space: nowrap;
}
.cert-entete-texte {
  flex: 1;
  text-align: center;
}
.cert-clinique {
  font-size: 19px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: #0d6e63;
  line-height: 1.3;
}
.cert-coord {
  font-size: 13px;
  font-weight: 700;
  margin-top: 1mm;
}
.cert-titre {
  text-align: center;
  font-size: 22px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1.5px;
  margin: 16mm 0 12mm;
}
.cert-corps {
  font-weight: 700; /* le modèle Word est entièrement en gras */
}
.cert-corps p {
  margin: 0 0 7mm;
  text-align: justify;
}
.cert-ident {
  padding-left: 6mm;
}
.cert-deux-colonnes {
  display: flex;
  justify-content: space-between;
  gap: 8mm;
}
.cert-val {
  font-weight: 800;
  color: #0b4f47;
}
.cert-nom {
  font-size: 16px;
  letter-spacing: 0.3px;
}
.cert-civ {
  color: #9aa5a3;
  font-weight: 400;
}
.cert-civ-choisie {
  font-weight: 800;
}
.cert-fin {
  margin-top: auto; /* signature repoussée en bas de page */
  padding-top: 8mm;
  font-weight: 700;
}
.cert-fait {
  margin: 0 0 8mm;
}
.cert-medecin {
  margin-left: auto;
  width: 78mm;
  text-align: center;
}
.cert-medecin-titre {
  font-weight: 800;
  letter-spacing: 1px;
}
.cert-medecin-nom {
  font-weight: 400;
  margin-top: 1mm;
}
.cert-cachet {
  height: 38mm; /* place pour la signature et le cachet */
}
@media print {
  .certificat-a4 {
    width: 100%;
    padding: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  /* Une seule page A4, signature et cachet compris : espacements resserrés à l'impression */
  .cert-titre {
    margin: 10mm 0 8mm;
  }
  .cert-corps p {
    margin: 0 0 4.5mm;
  }
  .cert-fin {
    padding-top: 4mm;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .cert-fait {
    margin: 0 0 4mm;
  }
  /* Sans signature apposée : la case garde la place de la signature à la main (la règle
     d'impression globale neutralise les hauteurs, d'où la marge interne) */
  .cert-cachet {
    padding-top: 30mm;
  }
}
.modal-a4 {
  max-width: 960px;
}
/* Ordonnance au format demi-A4 (148 mm de haut) : deux tiennent sur une page A4,
   séparées par la ligne de découpe ✂ */
.ordo-a4 {
  width: 210mm;
  max-width: 100%;
  min-height: 148mm;
  margin: 0 auto 16px;
  background: #ffffff;
  padding: 8mm 12mm 4mm;
  font-family: 'Segoe UI', system-ui, sans-serif;
  color: #1e293b;
  box-shadow: 0 10px 30px rgba(13, 148, 136, 0.12);
  border: 1px solid #d5eee9;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}
.ordo-a4-head {
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 2px solid #134e4a;
  padding-bottom: 6px;
}
.ordo-a4-logo {
  width: 44px;
  height: 44px;
  object-fit: cover;
  border-radius: 8px;
  flex-shrink: 0;
}
.ordo-a4-titre h1 {
  font-size: 17px;
  color: #134e4a;
  font-weight: 800;
  letter-spacing: 0.02em;
}
.ordo-a4-titre p {
  font-size: 11.5px;
  color: #475569;
  margin-top: 1px;
}
.ordo-a4-date {
  margin-left: auto;
  text-align: right;
  font-size: 11.5px;
  color: #1e293b;
  white-space: nowrap;
}
.ordo-a4-title {
  text-align: center;
  font-size: 15px;
  letter-spacing: 3px;
  color: #134e4a;
  margin: 8px 0 6px;
  text-transform: uppercase;
}
/* « 1/2 », « suite 2/2 » : ordonnance de plus de 8 médicaments répartie sur plusieurs demi-pages */
.ordo-a4-page {
  margin-left: 10px;
  font-size: 11px;
  letter-spacing: 1px;
  text-transform: none;
  color: #475569;
}
.ordo-a4-infos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px 16px;
  font-size: 12px;
  border: 1px solid #d5eee9;
  border-radius: 8px;
  padding: 6px 10px;
  margin-bottom: 8px;
}
.ordo-a4-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  table-layout: fixed;
  word-wrap: break-word;
}
.ordo-a4-table th,
.ordo-a4-table td {
  border: 1px solid #cbd5e1;
  padding: 4px 6px;
  text-align: left;
  vertical-align: top;
  overflow-wrap: break-word;
}
.ordo-a4-table th:first-child,
.ordo-a4-table td:first-child {
  width: 8%;
}
.ordo-a4-table th:nth-child(2),
.ordo-a4-table td:nth-child(2) {
  width: 34%;
}
.ordo-a4-table th:nth-child(3),
.ordo-a4-table td:nth-child(3) {
  width: 24%;
}
.ordo-a4-table th:nth-child(4),
.ordo-a4-table td:nth-child(4) {
  width: 15%;
}
.ordo-a4-table th:nth-child(5),
.ordo-a4-table td:nth-child(5) {
  width: 14%;
}
.ordo-a4-table th {
  background: #f0fdfa;
  color: #134e4a;
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.ordo-a4-sous {
  color: #64748b;
  font-weight: 400;
}
.ordo-a4-vide {
  text-align: center;
  color: #64748b;
  padding: 10px !important;
}
.ordo-a4-footer {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  border-top: 1px solid #d5eee9;
  padding-top: 6px;
  margin-top: auto; /* signature en bas de la demi-page */
}
.ordo-a4-cut {
  margin-top: 4mm;
  text-align: center;
  font-size: 12px;
  letter-spacing: 2px;
  color: #94a3b8;
}
.certificat-signature {
  display: flex;
  justify-content: flex-end;
  margin: 2px 0 6px;
}
.certificat-signature:empty {
  display: none;
}
.case-signature-gauche {
  margin-right: auto;
}
.case-signature-barre {
  color: inherit;
}
.ordo-a4-signature {
  font-size: 12px;
  color: #475569;
  font-style: italic;
  min-height: 14mm; /* place pour signer à la main */
}
.ordo-a4-merci {
  font-size: 12px;
  font-weight: 700;
  color: #134e4a;
}
/* Page dédiée aux ordonnances : marges réduites pour loger deux demi-pages */
@page ordo-demi {
  margin: 8mm 12mm;
}
#ordo-print {
  page: ordo-demi;
}
@media print {
  .ordo-a4 {
    box-shadow: none;
    border: none;
    margin: 0;
    min-height: 0;
    width: 100%;
    padding: 0;
  }
  /* Chaque ordonnance occupe une demi-page : la ligne ✂ tombe au milieu de la feuille.
     130 mm × 2 tient aussi avec les marges globales (265 mm utiles).
     !important : la règle globale d'impression remet min-height à 0. */
  #ordo-print .ordo-a4 {
    min-height: 130mm !important;
    padding: 2mm 0 0;
  }
  /* L'ordonnance du bas termine la page : la suivante repart en haut de la page d'après */
  #ordo-print .ordo-a4-bas:not(:last-child) {
    break-after: page;
  }
  .ordo-a4-head,
  .ordo-a4-title,
  .ordo-a4-infos,
  .ordo-a4-table,
  .ordo-a4-footer {
    page-break-inside: avoid;
  }
  .ordo-a4-cut {
    page-break-before: avoid;
  }
}
</style>
