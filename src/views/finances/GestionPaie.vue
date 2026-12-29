<!--
  =============================================================================
  FINANCES — ONGLET « GESTION DE LA PAIE » (paie simple)
  =============================================================================
  Même fonctionnement que la gestion de la paie de l'application pharmacie.
  Trois sous-onglets :
    - Paie du mois : préparation, bulletins, primes et retenues, validation,
      paiement, état de la paie (impression / Excel) ;
    - Salaires de base : salaire mensuel de chaque membre du personnel ;
    - Historique par agent : bulletins d'une personne sur une année.
  Bouton « ⚙️ Paramètres » (ParametresPaie.vue) : libellés des primes et retenues,
  chacun rattaché à son type ; seuls ces libellés se choisissent dans un bulletin.
  Cycle d'un bulletin : BROUILLON (modifiable) -> VALIDÉ -> PAYÉ (date + mode).
  Pas de calcul automatique des cotisations (CNPS, ITS…). Les agents payés à la
  vacation restent dans l'onglet « Fiches de vacation ».
  Les fiches du personnel se gèrent dans Paramétrage → Personnel.
  =============================================================================
-->
<template>
  <section class="card">
    <div class="card-header">
      <h2>💵 Gestion de la paie</h2>
      <nav class="sous-onglets">
        <button v-if="voir.mois" class="sous-onglet" :class="{ actif: sousOnglet === 'mois' }" @click="ouvrirMois">
          🧾 Paie du mois
          <span v-if="aFinir" class="nombre-onglet" title="Bulletins à valider ou à payer">{{ aFinir }}</span>
        </button>
        <button v-if="voir.salaires" class="sous-onglet" :class="{ actif: sousOnglet === 'salaires' }" @click="ouvrirSalaires">
          💰 Salaires de base
        </button>
        <button v-if="voir.historique" class="sous-onglet" :class="{ actif: sousOnglet === 'historique' }" @click="ouvrirHistorique">
          🕘 Historique par agent
        </button>
        <button v-if="voir.parametres" class="sous-onglet" title="Libellés des primes et retenues" @click="ouvrirParametres">
          ⚙️ Paramètres
        </button>
      </nav>
    </div>

    <!-- ═══════════ PAIE DU MOIS ═══════════ -->
    <template v-if="sousOnglet === 'mois'">
      <div class="toolbar">
        <div class="champ-filtre">
          <span class="champ-libelle">Mois</span>
          <DateSaisie v-model="mois" mensuel class="search-input champ-court" @change="chargerMois" />
        </div>
        <select v-model="statutFiltre" class="search-input champ-moyen">
          <option value="">Tous les statuts</option>
          <option v-for="(s, code) in STATUTS" :key="code" :value="code">{{ s.libelle }}</option>
        </select>
        <span class="espace"></span>
        <button class="btn btn-outline btn-sm" :disabled="!bulletinsAffiches.length" @click="imprimerEtat">🖨️ État de la paie</button>
        <button class="btn btn-outline btn-sm" :disabled="!bulletinsAffiches.length" @click="exporterEtatExcel">📥 Excel</button>
        <button class="btn btn-outline btn-sm" :disabled="!sansBulletin.length" @click="ouvrirChoixPersonne">＋ Bulletin</button>
        <button class="btn btn-primary btn-sm" :disabled="occupe" title="Crée les bulletins manquants et met les brouillons au salaire de base actuel" @click="preparer">⚙️ Préparer la paie du mois</button>
        <button v-if="nombres.BROUILLON" class="btn btn-success btn-sm" :disabled="occupe" @click="validerTout">
          ✅ Valider les brouillons ({{ nombres.BROUILLON }})
        </button>
      </div>

      <div class="cartes">
        <div class="carte">
          <small>Bulletins</small>
          <strong>{{ bulletins.length }}</strong>
          <span>{{ nombres.BROUILLON }} brouillon(s) · {{ nombres.VALIDE }} validé(s) · {{ nombres.PAYE }} payé(s)</span>
        </div>
        <div class="carte">
          <small>Salaires de base</small>
          <strong>{{ montant(totaux.base) }}</strong>
          <span>+ {{ montant(totaux.primes) }} primes · − {{ montant(totaux.retenues) }} retenues</span>
        </div>
        <div class="carte bleu">
          <small>Net à payer</small>
          <strong>{{ montant(totaux.net) }}</strong>
          <span>Masse salariale du mois</span>
        </div>
        <div class="carte" :class="totaux.reste > 0 ? 'orange' : 'vert'">
          <small>Reste à payer</small>
          <strong>{{ montant(totaux.reste) }}</strong>
          <span>Déjà payé : {{ montant(totaux.paye) }}</span>
        </div>
      </div>

      <div v-if="chargement" class="empty-state chargement">Chargement…</div>
      <div v-else-if="!bulletins.length" class="empty-state">
        Aucun bulletin pour {{ libelleMois(mois) }}. Renseignez les salaires de base, puis cliquez sur « Préparer la paie du mois ».
      </div>
      <div v-else class="table-wrap">
        <table v-data-table="'paie-mois'">
          <thead>
            <tr>
              <th>Matricule</th><th>Nom et prénoms</th><th>Fonction</th><th>Base</th><th>Primes</th>
              <th>Retenues</th><th>Net à payer</th><th>Statut</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in bulletinsAffiches" :key="b.id">
              <td class="code">{{ b.personnel.matricule }}</td>
              <td><strong>{{ nomAgent(b.personnel) }}</strong></td>
              <td>{{ b.personnel.fonction || '—' }}</td>
              <td class="num">{{ montant(b.salaireBase) }}</td>
              <td class="num">{{ b.totalPrimes ? montant(b.totalPrimes) : '—' }}</td>
              <td class="num">{{ b.totalRetenues ? '− ' + montant(b.totalRetenues) : '—' }}</td>
              <td class="num"><strong>{{ montant(b.netAPayer) }}</strong></td>
              <td>
                <span class="badge" :class="STATUTS[b.statut].classe">{{ STATUTS[b.statut].libelle }}</span>
                <div v-if="b.datePaiement" class="text-muted detail">le {{ date(b.datePaiement) }}</div>
              </td>
              <td class="actions-cellule">
                <button class="btn btn-outline btn-sm" @click="ouvrir(b)">📂 Ouvrir</button>
                <button class="btn btn-outline btn-sm" title="Imprimer le bulletin" @click="imprimerBulletin(b)">🖨️</button>
                <button v-if="b.statut === 'BROUILLON'" class="btn btn-danger btn-sm" title="Supprimer le brouillon" @click="supprimer(b)">🗑️</button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" class="total-libelle">TOTAL</td>
              <td class="num">{{ montant(somme(bulletinsAffiches, 'salaireBase')) }}</td>
              <td class="num">{{ montant(somme(bulletinsAffiches, 'totalPrimes')) }}</td>
              <td class="num">{{ montant(somme(bulletinsAffiches, 'totalRetenues')) }}</td>
              <td class="num"><strong>{{ montant(somme(bulletinsAffiches, 'netAPayer')) }}</strong></td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </template>

    <!-- ═══════════ SALAIRES DE BASE ═══════════ -->
    <template v-else-if="sousOnglet === 'salaires'">
      <div class="toolbar">
        <label class="checkbox-label"><input v-model="afficherInactifs" type="checkbox" /> Afficher les inactifs</label>
        <span class="espace"></span>
        <span class="text-muted">Masse salariale de base : <strong class="total-fort">{{ montant(masseSalariale) }}</strong> / mois</span>
        <button class="btn btn-outline btn-sm" :disabled="!personnelAffiche.length" @click="exporterSalairesExcel">📥 Excel</button>
        <button v-if="salairesModifies.length" class="btn btn-outline btn-sm" :disabled="enregistrementGlobal" @click="annulerSaisiesSalaires">↩️ Annuler les saisies</button>
        <button class="btn btn-primary btn-sm" :disabled="!salairesModifies.length || enregistrementGlobal" @click="enregistrerTousSalaires">
          {{ enregistrementGlobal ? 'Enregistrement…' : `💾 Tout enregistrer${salairesModifies.length ? ` (${salairesModifies.length})` : ''}` }}
        </button>
      </div>
      <p class="small-note text-muted">
        Le salaire de base est repris dans les bulletins du mois. Les bulletins encore en brouillon suivent automatiquement
        le nouveau salaire ; un bulletin validé ou payé garde son montant (remettez-le en brouillon pour le changer).
        Les fiches du personnel se créent dans Paramétrage → Personnel.
      </p>
      <div v-if="!personnelAffiche.length" class="empty-state">Aucun membre du personnel.</div>
      <div v-else class="table-wrap">
        <table v-data-table="'paie-salaires'">
          <thead>
            <tr><th>Matricule</th><th>Nom et prénoms</th><th>Fonction</th><th>Service</th><th>Embauche</th><th>Salaire de base</th><th data-dt-off></th></tr>
          </thead>
          <tbody>
            <tr v-for="p in personnelAffiche" :key="p.id" :class="{ 'ligne-inactive': !p.actif, 'ligne-modifiee': salaireModifie(p) }">
              <td class="code">{{ p.matricule }}</td>
              <td>
                <div class="personne">
                  <img v-if="p.photo" :src="p.photo" alt="" class="avatar" />
                  <span v-else class="avatar avatar-initiales">{{ initiales(p) }}</span>
                  <strong>{{ nomAgent(p) }}</strong>
                  <span v-if="!p.actif" class="badge badge-muted">Inactif</span>
                </div>
              </td>
              <td>{{ p.fonction || '—' }}</td>
              <td>{{ p.service?.nom || '—' }}</td>
              <td>{{ p.dateEmbauche ? date(p.dateEmbauche) : '—' }}</td>
              <td class="num">
                <ChampMontant v-model="saisiesSalaire[p.id]" class="champ-montant" @enter="enregistrerSalaire(p)" />
              </td>
              <td>
                <button class="btn btn-primary btn-sm" :disabled="!salaireModifie(p) || enregistrementSalaire === p.id || enregistrementGlobal" @click="enregistrerSalaire(p)">
                  💾 Enregistrer
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- ═══════════ HISTORIQUE PAR AGENT ═══════════ -->
    <template v-else-if="sousOnglet === 'historique'">
      <div class="toolbar">
        <SelectSearch v-model="historiqueAgentId" :options="optionsAgents" placeholder="Choisir un membre du personnel…" class="champ-agent" @update:model-value="chargerHistorique" />
        <div class="champ-filtre">
          <span class="champ-libelle">Année</span>
          <input v-model.number="annee" type="number" min="2000" max="2100" class="search-input champ-court" @change="chargerHistorique" />
        </div>
        <span class="espace"></span>
        <button class="btn btn-outline btn-sm" :disabled="!historique.length" @click="imprimerHistorique">🖨️ Imprimer</button>
        <button class="btn btn-outline btn-sm" :disabled="!historique.length" @click="exporterHistoriqueExcel">📥 Excel</button>
      </div>
      <div v-if="agentHistorique" class="totaux-bandeau">
        <span>{{ historique.length }} bulletin(s)</span>
        <span>Primes : <strong>{{ montant(somme(historique, 'totalPrimes')) }}</strong></span>
        <span>Retenues : <strong>{{ montant(somme(historique, 'totalRetenues')) }}</strong></span>
        <span class="net">Net de l'année : <strong>{{ montant(somme(historique, 'netAPayer')) }}</strong></span>
      </div>
      <div v-if="!agentHistorique" class="empty-state">Choisissez un membre du personnel.</div>
      <div v-else-if="!historique.length" class="empty-state">Aucun bulletin en {{ annee }}.</div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr><th>Mois</th><th>N°</th><th>Base</th><th>Primes</th><th>Retenues</th><th>Net à payer</th><th>Statut</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-for="b in historique" :key="b.id">
              <td><strong>{{ libelleMois(b.mois) }}</strong></td>
              <td class="code">{{ b.numero }}</td>
              <td class="num">{{ montant(b.salaireBase) }}</td>
              <td class="num">{{ montant(b.totalPrimes) }}</td>
              <td class="num">{{ montant(b.totalRetenues) }}</td>
              <td class="num"><strong>{{ montant(b.netAPayer) }}</strong></td>
              <td>
                <span class="badge" :class="STATUTS[b.statut].classe">{{ STATUTS[b.statut].libelle }}</span>
                <div v-if="b.datePaiement" class="text-muted detail">le {{ date(b.datePaiement) }}</div>
              </td>
              <td class="actions-cellule">
                <button class="btn btn-outline btn-sm" @click="ouvrir(b)">📂 Ouvrir</button>
                <button class="btn btn-outline btn-sm" title="Imprimer le bulletin" @click="imprimerBulletin(b)">🖨️</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <div v-else class="empty-state">Cliquez sur « ⚙️ Paramètres » pour gérer les libellés des primes et retenues.</div>
  </section>

  <ParametresPaie v-if="parametresOuverts" :libelles="libelles" :recharger="chargerLibelles" @fermer="parametresOuverts = false" />

  <!-- ═══════════ Fenêtre : nouveau bulletin pour une personne ═══════════ -->
  <div v-if="choixPersonne" class="modal-backdrop">
    <div class="modal">
      <h2>＋ Nouveau bulletin — {{ libelleMois(mois) }}</h2>
      <div class="field">
        <label>Membre du personnel <span class="requis">*</span></label>
        <SelectSearch v-model="personneChoisie" :options="optionsSansBulletin" placeholder="Personnel actif sans bulletin ce mois…" />
      </div>
      <div class="modal-actions">
        <button class="btn btn-outline" @click="choixPersonne = false">✖ Fermer</button>
        <button class="btn btn-primary" :disabled="!personneChoisie || occupe" @click="creerBulletin">Créer le bulletin</button>
      </div>
    </div>
  </div>

  <!-- ═══════════ Fenêtre : un bulletin ═══════════ -->
  <div v-if="ouvert" class="modal-backdrop">
    <div class="modal fenetre-bulletin">
      <h2>🧾 Bulletin {{ ouvert.numero }} — {{ libelleMois(ouvert.mois) }}</h2>
      <div class="entete-bulletin">
        <span class="avatar avatar-initiales grand">{{ initiales(ouvert.personnel) }}</span>
        <div>
          <strong>{{ nomAgent(ouvert.personnel) }}</strong>
          <small>{{ [ouvert.personnel.matricule, ouvert.personnel.fonction, ouvert.personnel.service?.nom].filter(Boolean).join(' · ') }}</small>
        </div>
        <span class="badge" :class="STATUTS[ouvert.statut].classe">{{ STATUTS[ouvert.statut].libelle }}</span>
      </div>

      <div class="ligne-base">
        <label>Salaire de base</label>
        <ChampMontant v-if="modifiable" v-model="saisie.salaireBase" class="champ-montant" />
        <strong v-else>{{ montant(ouvert.salaireBase) }}</strong>
      </div>

      <div class="table-wrap">
        <table class="lignes-bulletin">
          <thead>
            <tr><th>Type</th><th>Libellé</th><th>Montant</th><th v-if="modifiable"></th></tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in saisie.lignes" :key="i">
              <td>
                <!-- Type fixé par le bouton « ＋ Prime » ou « ＋ Retenue » -->
                <span class="badge" :class="l.type === 'PRIME' ? 'badge-success' : 'badge-warning'">
                  {{ l.type === 'PRIME' ? 'Prime / indemnité' : 'Retenue' }}
                </span>
              </td>
              <td>
                <SelectSearch
                  v-if="modifiable"
                  v-model="l.libelle"
                  :options="optionsLibelles[l.type]"
                  :placeholder="l.type === 'PRIME' ? 'Choisir une prime…' : 'Choisir une retenue…'"
                />
                <span v-else>{{ l.libelle }}</span>
              </td>
              <td class="num">
                <ChampMontant v-if="modifiable" v-model="l.montant" class="champ-montant" />
                <span v-else :class="{ retenue: l.type === 'RETENUE' }">{{ l.type === 'RETENUE' ? '− ' : '' }}{{ montant(l.montant) }}</span>
              </td>
              <td v-if="modifiable">
                <button class="btn btn-outline btn-sm" title="Retirer" @click="saisie.lignes.splice(i, 1)">✕</button>
              </td>
            </tr>
            <tr v-if="!saisie.lignes.length">
              <td :colspan="modifiable ? 4 : 3" class="text-muted">Aucune prime ni retenue.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="modifiable" class="ajouts">
        <button class="btn btn-outline btn-sm" @click="ajouterLigne('PRIME')">＋ Prime</button>
        <button class="btn btn-outline btn-sm" @click="ajouterLigne('RETENUE')">＋ Retenue</button>
      </div>

      <div class="totaux-bandeau">
        <span>Base <strong>{{ montant(totauxSaisie.base) }}</strong></span>
        <span>+ Primes <strong>{{ montant(totauxSaisie.primes) }}</strong></span>
        <span>− Retenues <strong>{{ montant(totauxSaisie.retenues) }}</strong></span>
        <span class="net" :class="{ negatif: totauxSaisie.net < 0 }">Net à payer <strong>{{ montant(totauxSaisie.net) }}</strong></span>
      </div>

      <div class="field">
        <label>Observation</label>
        <input v-if="modifiable" v-model="saisie.observation" class="majuscules" maxlength="255" />
        <p v-else class="text-muted">{{ ouvert.observation || '—' }}</p>
      </div>

      <div v-if="ouvert.statut === 'PAYE'" class="paiement-fait">
        ✅ Payé le <strong>{{ date(ouvert.datePaiement) }}</strong> — {{ libelleMode(ouvert.modePaiement) }}
      </div>
      <div v-else-if="ouvert.statut === 'VALIDE'" class="form-row">
        <div class="field">
          <label>Date de paiement <span class="requis">*</span></label>
          <DateSaisie v-model="paiement.datePaiement" :max="aujourdhui()" />
        </div>
        <div class="field">
          <label>Mode de paiement <span class="requis">*</span></label>
          <select v-model="paiement.modePaiement">
            <option v-for="m in MODES_PAIEMENT" :key="m.id" :value="m.id">{{ m.libelle }}</option>
          </select>
        </div>
      </div>

      <div class="modal-actions">
        <button class="btn btn-outline" @click="imprimerBulletin(ouvert)">🖨️ Imprimer le bulletin</button>
        <span class="espace"></span>
        <button class="btn btn-outline" @click="ouvert = null">✖ Fermer</button>
        <template v-if="ouvert.statut === 'BROUILLON'">
          <button class="btn btn-primary" :disabled="envoi" @click="enregistrerBulletin">💾 Enregistrer</button>
          <button class="btn btn-success" :disabled="envoi" @click="validerBulletin">✅ Valider</button>
        </template>
        <template v-else-if="ouvert.statut === 'VALIDE'">
          <button class="btn btn-outline" :disabled="envoi" @click="actionBulletin('brouillon', 'Bulletin remis en brouillon.')">↩️ Remettre en brouillon</button>
          <button class="btn btn-success" :disabled="envoi" @click="payerBulletin">💵 Enregistrer le paiement</button>
        </template>
      </div>
    </div>
  </div>

  <!-- ═══════════ Feuilles A4 imprimables ═══════════ -->
  <Teleport to="body">
    <div v-if="impression" id="paie-print" class="paie-print">
      <!-- Le bulletin sort en deux exemplaires identiques sur la même feuille (ligne ✂ au milieu) -->
      <div
        v-for="exemplaire in impression.type === 'bulletin' ? 2 : 1"
        :key="exemplaire"
        class="a4"
        :class="{
          'a4-demi': impression.type === 'bulletin',
          'a4-serre': impression.type === 'bulletin' && impression.b.lignes.length > 5,
        }"
      >
        <div v-if="exemplaire === 2" class="a4-coupe" aria-hidden="true">✂</div>
        <h1 class="a4-clinique">{{ cliniqueNom }}</h1>

        <!-- Bulletin de paie -->
        <template v-if="impression.type === 'bulletin'">
          <h2 class="a4-titre">BULLETIN DE PAIE — {{ libelleMois(impression.b.mois) }}</h2>
          <p class="a4-numero">N° {{ impression.b.numero }} · {{ STATUTS[impression.b.statut].libelle }}</p>
          <div class="a4-encadres">
            <table class="a4-infos">
              <thead><tr><th colspan="2">Salarié</th></tr></thead>
              <tbody>
                <tr><td>Matricule</td><td>{{ impression.b.personnel.matricule }}</td></tr>
                <tr><td>Nom et prénoms</td><td><strong>{{ nomAgent(impression.b.personnel) }}</strong></td></tr>
                <tr><td>Fonction</td><td>{{ impression.b.personnel.fonction || '—' }}</td></tr>
                <tr><td>Service</td><td>{{ impression.b.personnel.service?.nom || '—' }}</td></tr>
                <tr><td>Embauché le</td><td>{{ impression.b.personnel.dateEmbauche ? date(impression.b.personnel.dateEmbauche) : '—' }}</td></tr>
              </tbody>
            </table>
            <table class="a4-infos">
              <thead><tr><th colspan="2">Période</th></tr></thead>
              <tbody>
                <tr><td>Mois de paie</td><td>{{ libelleMois(impression.b.mois) }}</td></tr>
                <tr><td>Payé le</td><td>{{ impression.b.datePaiement ? date(impression.b.datePaiement) : '—' }}</td></tr>
                <tr><td>Mode de paiement</td><td>{{ impression.b.modePaiement ? libelleMode(impression.b.modePaiement) : '—' }}</td></tr>
              </tbody>
            </table>
          </div>
          <table>
            <thead><tr><th>Libellé</th><th class="etat-montant">Gains (FCFA)</th><th class="etat-montant">Retenues (FCFA)</th></tr></thead>
            <tbody>
              <tr><td>SALAIRE DE BASE</td><td class="etat-montant">{{ montantEtat(impression.b.salaireBase) }}</td><td></td></tr>
              <tr v-for="l in impression.b.lignes" :key="l.id">
                <td>{{ l.libelle }}</td>
                <td class="etat-montant">{{ l.type === 'PRIME' ? montantEtat(l.montant) : '' }}</td>
                <td class="etat-montant">{{ l.type === 'RETENUE' ? montantEtat(l.montant) : '' }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAUX</td>
                <td class="etat-montant">{{ montantEtat(impression.b.salaireBase + impression.b.totalPrimes) }}</td>
                <td class="etat-montant">{{ montantEtat(impression.b.totalRetenues) }}</td>
              </tr>
              <tr class="a4-net"><td>NET À PAYER (FCFA)</td><td colspan="2" class="etat-montant">{{ montantEtat(impression.b.netAPayer) }}</td></tr>
            </tfoot>
          </table>
          <p v-if="impression.b.observation" class="a4-obs">Observation : {{ impression.b.observation }}</p>
          <div class="a4-sign">
            <div>L'employeur<br /><small>Signature et cachet</small></div>
            <div>Le salarié<br /><small>{{ nomAgent(impression.b.personnel) }}</small></div>
          </div>
        </template>

        <!-- État de la paie du mois -->
        <template v-else-if="impression.type === 'etat'">
          <h2 class="a4-titre">ÉTAT DE LA PAIE — {{ libelleMois(mois) }}</h2>
          <p class="a4-numero">{{ statutFiltre ? STATUTS[statutFiltre].libelle : 'Tous les bulletins' }}</p>
          <table>
            <thead>
              <tr><th>Matricule</th><th>Nom et prénoms</th><th>Fonction</th><th class="etat-montant">Base (FCFA)</th><th class="etat-montant">Primes (FCFA)</th><th class="etat-montant">Retenues (FCFA)</th><th class="etat-montant">Net à payer (FCFA)</th><th>Statut</th></tr>
            </thead>
            <tbody>
              <tr v-for="b in impression.lignes" :key="b.id">
                <td>{{ b.personnel.matricule }}</td>
                <td>{{ nomAgent(b.personnel) }}</td>
                <td>{{ b.personnel.fonction }}</td>
                <td class="etat-montant">{{ montantEtat(b.salaireBase) }}</td>
                <td class="etat-montant">{{ montantEtat(b.totalPrimes) }}</td>
                <td class="etat-montant">{{ montantEtat(b.totalRetenues) }}</td>
                <td class="etat-montant"><strong>{{ montantEtat(b.netAPayer) }}</strong></td>
                <td>{{ STATUTS[b.statut].libelle }}{{ b.datePaiement ? ` (${date(b.datePaiement)})` : '' }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">TOTAL ({{ impression.lignes.length }})</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'salaireBase')) }}</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'totalPrimes')) }}</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'totalRetenues')) }}</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'netAPayer')) }}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          <div class="a4-sign">
            <span>Imprimé le {{ dateHeure(new Date()) }}</span>
            <div>Le responsable<br /><small>Signature et cachet</small></div>
          </div>
        </template>

        <!-- Historique d'un agent -->
        <template v-else>
          <h2 class="a4-titre">PAIE DE {{ nomAgent(impression.agent).toUpperCase() }} — {{ impression.annee }}</h2>
          <p class="a4-numero">Matricule {{ impression.agent.matricule }} · {{ impression.agent.fonction }}</p>
          <table>
            <thead>
              <tr><th>Mois</th><th>N°</th><th class="etat-montant">Base (FCFA)</th><th class="etat-montant">Primes (FCFA)</th><th class="etat-montant">Retenues (FCFA)</th><th class="etat-montant">Net (FCFA)</th><th>Statut</th></tr>
            </thead>
            <tbody>
              <tr v-for="b in impression.lignes" :key="b.id">
                <td>{{ libelleMois(b.mois) }}</td>
                <td>{{ b.numero }}</td>
                <td class="etat-montant">{{ montantEtat(b.salaireBase) }}</td>
                <td class="etat-montant">{{ montantEtat(b.totalPrimes) }}</td>
                <td class="etat-montant">{{ montantEtat(b.totalRetenues) }}</td>
                <td class="etat-montant"><strong>{{ montantEtat(b.netAPayer) }}</strong></td>
                <td>{{ STATUTS[b.statut].libelle }}{{ b.datePaiement ? ` (${date(b.datePaiement)})` : '' }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="2">TOTAL</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'salaireBase')) }}</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'totalPrimes')) }}</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'totalRetenues')) }}</td>
                <td class="etat-montant">{{ montantEtat(somme(impression.lignes, 'netAPayer')) }}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          <div class="a4-sign">
            <span>Imprimé le {{ dateHeure(new Date()) }}</span>
            <div>Le responsable<br /><small>Signature et cachet</small></div>
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { telechargerExcel, depuisObjets } from '../../utils/excel'
import { montantEtat } from '../../utils/etats'
import ChampMontant from '../../components/ChampMontant.vue'
import DateSaisie from '../../components/DateSaisie.vue'
import SelectSearch from '../../components/SelectSearch.vue'
import ParametresPaie from './ParametresPaie.vue'
import http from '../../api/http'
import { useAuthStore } from '../../stores/auth'
import { confirmer, toastError, toastSuccess } from '../../utils/notifications'

const props = defineProps({
  cliniqueId: { type: Number, default: null },
  cliniqueNom: { type: String, default: 'Gestion Clinique' },
})

const STATUTS = {
  BROUILLON: { libelle: 'Brouillon', classe: 'badge-muted' },
  VALIDE: { libelle: 'Validé', classe: 'badge-warning' },
  PAYE: { libelle: 'Payé', classe: 'badge-success' },
}
const MODES_PAIEMENT = [
  { id: 'ESPECES', libelle: 'Espèces' },
  { id: 'VIREMENT', libelle: 'Virement bancaire' },
  { id: 'MOBILE_MONEY', libelle: 'Mobile money' },
  { id: 'CHEQUE', libelle: 'Chèque' },
]

// ── Formats ──
const montant = (x) => `${Math.round(Number(x ?? 0)).toLocaleString('fr-FR')} F`
const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : '')
const dateHeure = (d) =>
  new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const aujourdhui = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const moisCourant = () => aujourdhui().slice(0, 7)
function libelleMois(m) {
  const [a, mm] = (m ?? '').split('-').map(Number)
  return a ? new Date(a, mm - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : ''
}
const libelleMode = (code) => MODES_PAIEMENT.find((m) => m.id === code)?.libelle || code || '—'
const nomAgent = (p) => `${p?.nom ?? ''} ${p?.prenom ?? ''}`.trim()
const initiales = (p) => `${(p?.nom ?? '?')[0] ?? ''}${(p?.prenom ?? '')[0] ?? ''}`.toUpperCase()
const somme = (liste, champ) => liste.reduce((s, b) => s + Number(b[champ] || 0), 0)

// Sous-onglets autorisés (Paramétrage → Utilisateurs) : FINANCES.PAIE_MOIS / _SALAIRES / _HISTORIQUE / _PARAMETRES
const auth = useAuthStore()
const voir = {
  mois: auth.canAccessOnglet('FINANCES.PAIE_MOIS'),
  salaires: auth.canAccessOnglet('FINANCES.PAIE_SALAIRES'),
  historique: auth.canAccessOnglet('FINANCES.PAIE_HISTORIQUE'),
  parametres: auth.canAccessOnglet('FINANCES.PAIE_PARAMETRES'),
}
// '' = droit aux seuls paramètres : aucun sous-onglet à afficher
const sousOnglet = ref(['mois', 'salaires', 'historique'].find((c) => voir[c]) ?? '')

// ═══════════ Paramètres : libellés des primes et retenues ═══════════
const libelles = ref([])
const parametresOuverts = ref(false)

async function chargerLibelles() {
  try {
    const { data } = await http.get('/finances/paie/libelles')
    libelles.value = data
  } catch (e) {
    toastError(e.response?.data?.message || 'Libellés des primes et retenues indisponibles.')
  }
}
function ouvrirParametres() {
  parametresOuverts.value = true
  chargerLibelles()
}

// ═══════════ Personnel + salaires de base ═══════════
const personnel = ref([])
const saisiesSalaire = ref({})
const afficherInactifs = ref(false)
const enregistrementSalaire = ref(null)

async function chargerPersonnel() {
  try {
    const { data } = await http.get('/finances/paie/salaires', { params: { cliniqueId: props.cliniqueId } })
    personnel.value = data
    saisiesSalaire.value = Object.fromEntries(data.map((p) => [p.id, Number(p.salaireBase)]))
  } catch (e) {
    toastError(e.response?.data?.message || 'Liste du personnel indisponible.')
  }
}
const personnelAffiche = computed(() => personnel.value.filter((p) => afficherInactifs.value || p.actif))
const masseSalariale = computed(() => personnel.value.filter((p) => p.actif).reduce((s, p) => s + Number(p.salaireBase), 0))
const salaireModifie = (p) => Number(saisiesSalaire.value[p.id] || 0) !== Number(p.salaireBase)

async function enregistrerSalaire(p) {
  const valeur = Number(saisiesSalaire.value[p.id] || 0)
  if (valeur < 0) return toastError('Le salaire ne peut pas être négatif.')
  enregistrementSalaire.value = p.id
  try {
    const { data } = await http.patch(`/finances/paie/salaires/${p.id}`, { salaireBase: valeur })
    p.salaireBase = valeur
    toastSuccess(
      `Salaire de ${nomAgent(p)} enregistré.` +
        (data.brouillonsMisAJour ? ` ${data.brouillonsMisAJour} bulletin(s) en brouillon mis à jour.` : ''),
    )
  } catch (e) {
    toastError(e.response?.data?.message || 'Enregistrement impossible.')
  } finally {
    enregistrementSalaire.value = null
  }
}
/** Lignes dont le montant saisi diffère du salaire enregistré. */
const salairesModifies = computed(() => personnel.value.filter(salaireModifie))
const enregistrementGlobal = ref(false)

/** Enregistre en une fois tous les salaires modifiés. */
async function enregistrerTousSalaires() {
  const aEnregistrer = salairesModifies.value
  if (aEnregistrer.some((p) => Number(saisiesSalaire.value[p.id] || 0) < 0)) {
    return toastError('Un salaire ne peut pas être négatif.')
  }
  enregistrementGlobal.value = true
  const echecs = []
  for (const p of aEnregistrer) {
    const valeur = Number(saisiesSalaire.value[p.id] || 0)
    try {
      await http.patch(`/finances/paie/salaires/${p.id}`, { salaireBase: valeur })
      p.salaireBase = valeur
    } catch (e) {
      echecs.push(`${nomAgent(p)} : ${e.response?.data?.message || 'erreur'}`)
    }
  }
  enregistrementGlobal.value = false
  const reussis = aEnregistrer.length - echecs.length
  if (reussis) toastSuccess(`${reussis} salaire(s) enregistré(s).`)
  if (echecs.length) toastError(`Non enregistré(s) : ${echecs.join(' ; ')}`)
}

/** Remet les montants saisis aux salaires enregistrés. */
function annulerSaisiesSalaires() {
  for (const p of personnel.value) saisiesSalaire.value[p.id] = Number(p.salaireBase)
}

function ouvrirSalaires() {
  sousOnglet.value = 'salaires'
  chargerPersonnel()
}
function exporterSalairesExcel() {
  const lignes = personnelAffiche.value.map((p) => ({
    Matricule: p.matricule,
    'Nom et prénoms': nomAgent(p),
    Fonction: p.fonction,
    Service: p.service?.nom ?? '',
    Embauche: date(p.dateEmbauche),
    'Salaire de base': Number(p.salaireBase),
    Statut: p.actif ? 'Actif' : 'Inactif',
  }))
  ecrireExcel({
    lignes,
    feuille: 'Salaires',
    nomFichier: 'salaires_base',
    titre: 'Salaires de base du personnel',
    types: { Matricule: 'centre', Embauche: 'centre', 'Salaire de base': 'montant', Statut: 'centre' },
    total: ['Salaire de base'],
  })
}

// ═══════════ Paie du mois ═══════════
const mois = ref(moisCourant())
const statutFiltre = ref('')
const bulletins = ref([])
const chargement = ref(false)
const occupe = ref(false)
const choixPersonne = ref(false)
const personneChoisie = ref(null)

async function chargerMois() {
  if (!mois.value) return
  chargement.value = true
  try {
    const [b] = await Promise.all([
      http.get('/finances/paie/bulletins', { params: { cliniqueId: props.cliniqueId, mois: mois.value } }),
      chargerPersonnel(),
    ])
    bulletins.value = b.data
  } catch (e) {
    bulletins.value = []
    toastError(e.response?.data?.message || 'Bulletins indisponibles.')
  } finally {
    chargement.value = false
  }
}
const bulletinsAffiches = computed(() =>
  statutFiltre.value ? bulletins.value.filter((b) => b.statut === statutFiltre.value) : bulletins.value,
)
const nombres = computed(() => {
  const n = { BROUILLON: 0, VALIDE: 0, PAYE: 0 }
  for (const b of bulletins.value) n[b.statut]++
  return n
})
const aFinir = computed(() => nombres.value.BROUILLON + nombres.value.VALIDE)
const totaux = computed(() => {
  const net = somme(bulletins.value, 'netAPayer')
  const paye = somme(bulletins.value.filter((b) => b.statut === 'PAYE'), 'netAPayer')
  return {
    base: somme(bulletins.value, 'salaireBase'),
    primes: somme(bulletins.value, 'totalPrimes'),
    retenues: somme(bulletins.value, 'totalRetenues'),
    net,
    paye,
    reste: net - paye,
  }
})
const sansBulletin = computed(() => {
  const avec = new Set(bulletins.value.map((b) => b.personnelId))
  return personnel.value.filter((p) => p.actif && !avec.has(p.id))
})
const optionsSansBulletin = computed(() =>
  sansBulletin.value.map((p) => ({ value: p.id, label: `${p.matricule} — ${nomAgent(p)} (${p.fonction})` })),
)

async function executer(appel) {
  occupe.value = true
  try {
    await appel()
    await chargerMois()
  } catch (e) {
    toastError(e.response?.data?.message || 'Opération impossible.')
  } finally {
    occupe.value = false
  }
}

function preparer() {
  return executer(async () => {
    const { data } = await http.post('/finances/paie/preparer', { cliniqueId: props.cliniqueId, mois: mois.value })
    const faits = []
    if (data.crees) faits.push(`${data.crees} bulletin(s) préparé(s)`)
    if (data.misAJour) faits.push(`${data.misAJour} brouillon(s) mis à jour avec le salaire de base`)
    toastSuccess(faits.length ? `${faits.join(' · ')} — ${libelleMois(mois.value)}.` : 'Paie du mois déjà à jour.')
    if (data.nonModifiables) {
      toastError(
        `${data.nonModifiables} bulletin(s) validé(s) ou payé(s) n'ont pas le salaire de base actuel : remettez-les en brouillon puis préparez à nouveau.`,
      )
    }
  })
}
function ouvrirChoixPersonne() {
  personneChoisie.value = null
  choixPersonne.value = true
}
function creerBulletin() {
  return executer(async () => {
    const { data } = await http.post('/finances/paie/bulletins', { personnelId: personneChoisie.value, mois: mois.value })
    choixPersonne.value = false
    ouvrir(data)
  })
}
async function validerTout() {
  const ok = await confirmer({
    titre: `Valider les ${nombres.value.BROUILLON} bulletin(s) en brouillon ?`,
    texte: `Paie de ${libelleMois(mois.value)}. Les bulletins validés ne se modifient plus (sauf remise en brouillon).`,
    boutonOui: 'Oui, valider',
  })
  if (!ok) return
  await executer(async () => {
    const { data } = await http.post('/finances/paie/valider', { cliniqueId: props.cliniqueId, mois: mois.value })
    toastSuccess(`${data.valides} bulletin(s) validé(s).`)
  })
}
async function supprimer(b) {
  const ok = await confirmer({
    titre: 'Supprimer ce bulletin ?',
    texte: `Bulletin de ${nomAgent(b.personnel)} (${libelleMois(b.mois)}).`,
    boutonOui: 'Oui, supprimer',
  })
  if (!ok) return
  await executer(async () => {
    await http.delete(`/finances/paie/bulletins/${b.id}`)
    toastSuccess('Bulletin supprimé.')
  })
}
function exporterEtatExcel() {
  const lignes = bulletinsAffiches.value.map((b) => ({
    'N°': b.numero,
    Matricule: b.personnel.matricule,
    'Nom et prénoms': nomAgent(b.personnel),
    Fonction: b.personnel.fonction,
    Base: b.salaireBase,
    Primes: b.totalPrimes,
    Retenues: b.totalRetenues,
    'Net à payer': b.netAPayer,
    Statut: STATUTS[b.statut].libelle,
    'Payé le': date(b.datePaiement),
    Mode: b.modePaiement ? libelleMode(b.modePaiement) : '',
  }))
  ecrireExcel({
    lignes,
    feuille: 'Paie',
    nomFichier: `etat_paie_${mois.value}`,
    titre: 'État de la paie',
    periode: libelleMois(mois.value),
    types: { ...TYPES_PAIE, 'Net à payer': 'montant', Matricule: 'centre', Mode: 'centre' },
    total: ['Base', 'Primes', 'Retenues', 'Net à payer'],
  })
}

// ═══════════ Historique par agent ═══════════
const historiqueAgentId = ref(null)
const annee = ref(new Date().getFullYear())
const historique = ref([])
const optionsAgents = computed(() =>
  personnel.value.map((p) => ({ value: p.id, label: `${p.matricule} — ${nomAgent(p)}${p.actif ? '' : ' (inactif)'}` })),
)
const agentHistorique = computed(() => personnel.value.find((p) => p.id === historiqueAgentId.value))

function ouvrirHistorique() {
  sousOnglet.value = 'historique'
  if (!personnel.value.length) chargerPersonnel()
}
async function chargerHistorique() {
  if (!historiqueAgentId.value) return (historique.value = [])
  try {
    const { data } = await http.get('/finances/paie/bulletins', {
      params: { cliniqueId: props.cliniqueId, personnelId: historiqueAgentId.value, annee: annee.value },
    })
    historique.value = data.sort((a, b) => a.mois.localeCompare(b.mois))
  } catch (e) {
    historique.value = []
    toastError(e.response?.data?.message || 'Historique indisponible.')
  }
}
function exporterHistoriqueExcel() {
  const p = agentHistorique.value
  const lignes = historique.value.map((b) => ({
    Mois: libelleMois(b.mois),
    'N°': b.numero,
    Base: b.salaireBase,
    Primes: b.totalPrimes,
    Retenues: b.totalRetenues,
    Net: b.netAPayer,
    Statut: STATUTS[b.statut].libelle,
    'Payé le': date(b.datePaiement),
  }))
  ecrireExcel({
    lignes,
    feuille: 'Historique',
    nomFichier: `paie_${p.matricule}_${annee.value}`,
    titre: `Historique de paie — ${p.matricule} ${nomAgent(p)}`,
    periode: `Année ${annee.value}`,
    types: { ...TYPES_PAIE, Net: 'montant' },
    total: ['Base', 'Primes', 'Retenues', 'Net'],
  })
}

// ═══════════ Fenêtre d'un bulletin ═══════════
const ouvert = ref(null)
const saisie = ref({ salaireBase: 0, lignes: [], observation: '' })
const paiement = ref({ datePaiement: aujourdhui(), modePaiement: 'ESPECES' })
const envoi = ref(false)
const modifiable = computed(() => ouvert.value?.statut === 'BROUILLON')

const copie = (b) => ({
  salaireBase: Number(b.salaireBase),
  lignes: b.lignes.map((l) => ({ type: l.type, libelle: l.libelle, montant: Number(l.montant) })),
  observation: b.observation || '',
})
function ouvrir(b) {
  ouvert.value = b
  saisie.value = copie(b)
  paiement.value = { datePaiement: aujourdhui(), modePaiement: 'ESPECES' }
  chargerLibelles()
}
/**
 * Libellés proposés par type : ceux actifs du paramétrage, plus ceux déjà enregistrés
 * dans ce bulletin (le paramétrage a pu changer depuis).
 */
const optionsLibelles = computed(() => {
  const pour = (type) => {
    const actifs = libelles.value.filter((l) => l.actif)
    const noms = [...actifs, ...(ouvert.value?.lignes ?? [])].filter((l) => l.type === type).map((l) => l.libelle)
    return [...new Set(noms)].map((nom) => ({ value: nom, label: nom }))
  }
  return { PRIME: pour('PRIME'), RETENUE: pour('RETENUE') }
})
const totauxSaisie = computed(() => {
  const s = (type) => saisie.value.lignes.filter((l) => l.type === type).reduce((t, l) => t + Number(l.montant || 0), 0)
  const base = Number(saisie.value.salaireBase || 0)
  const primes = s('PRIME')
  const retenues = s('RETENUE')
  return { base, primes, retenues, net: base + primes - retenues }
})
function ajouterLigne(type) {
  saisie.value.lignes.push({ type, libelle: '', montant: 0 })
}

/** Met à jour la fenêtre et les listes avec le bulletin renvoyé par le serveur. */
function apresModification(b) {
  ouvert.value = b
  saisie.value = copie(b)
  for (const liste of [bulletins, historique]) {
    const i = liste.value.findIndex((x) => x.id === b.id)
    if (i >= 0) liste.value[i] = b
  }
}
async function appelBulletin(appel, message) {
  envoi.value = true
  try {
    const { data } = await appel()
    apresModification(data)
    toastSuccess(message)
    return data
  } catch (e) {
    toastError(e.response?.data?.message || 'Opération impossible.')
    return null
  } finally {
    envoi.value = false
  }
}
function enregistrerBulletin() {
  if (saisie.value.lignes.some((l) => !l.libelle?.trim())) return toastError('Le libellé de chaque prime ou retenue est obligatoire.')
  if (totauxSaisie.value.net < 0) return toastError('Le net à payer ne peut pas être négatif.')
  const donnees = {
    salaireBase: Number(saisie.value.salaireBase || 0),
    lignes: saisie.value.lignes.map((l) => ({ type: l.type, libelle: l.libelle.trim(), montant: Number(l.montant || 0) })),
    observation: saisie.value.observation,
  }
  return appelBulletin(() => http.patch(`/finances/paie/bulletins/${ouvert.value.id}`, donnees), 'Bulletin enregistré.')
}
async function validerBulletin() {
  // Les modifications en cours sont enregistrées avant la validation
  if (!(await enregistrerBulletin())) return
  await actionBulletin('valider', 'Bulletin validé.')
}
function actionBulletin(action, message) {
  return appelBulletin(() => http.post(`/finances/paie/bulletins/${ouvert.value.id}/${action}`), message)
}
async function payerBulletin() {
  if (!paiement.value.datePaiement) return toastError('Indiquez la date de paiement.')
  const ok = await confirmer({
    titre: 'Confirmer le paiement ?',
    texte: `${montant(ouvert.value.netAPayer)} versés à ${nomAgent(ouvert.value.personnel)}. Un bulletin payé est définitif.`,
    boutonOui: 'Oui, payé',
  })
  if (!ok) return
  await appelBulletin(() => http.post(`/finances/paie/bulletins/${ouvert.value.id}/payer`, paiement.value), 'Paiement enregistré.')
}

// ═══════════ Impressions A4 et Excel ═══════════
const impression = ref(null)

// Marges réduites le temps d'imprimer un bulletin (2 exemplaires par feuille). Une page nommée
// (@page xxx) est sans effet sur #paie-print (position absolue) ; une règle @page permanente
// changerait les autres impressions de l'application : elle est donc retirée après l'impression.
let styleMarges = null
function retirerMarges() {
  styleMarges?.remove()
  styleMarges = null
}
function reduireMarges() {
  retirerMarges()
  styleMarges = document.createElement('style')
  styleMarges.textContent = '@page { margin: 8mm 12mm; }'
  document.head.appendChild(styleMarges)
}
onMounted(() => window.addEventListener('afterprint', retirerMarges))
onUnmounted(() => {
  window.removeEventListener('afterprint', retirerMarges)
  retirerMarges()
})

async function lancerImpression(contenu) {
  impression.value = contenu
  await nextTick()
  setTimeout(() => {
    if (contenu.type === 'bulletin') reduireMarges()
    else retirerMarges()
    window.print()
  }, 300)
}
const imprimerBulletin = (b) => lancerImpression({ type: 'bulletin', b })
const imprimerEtat = () => lancerImpression({ type: 'etat', lignes: [...bulletinsAffiches.value] })
const imprimerHistorique = () =>
  lancerImpression({ type: 'historique', agent: agentHistorique.value, annee: annee.value, lignes: [...historique.value] })

const TYPES_PAIE = {
  'N°': 'centre',
  Base: 'montant',
  Primes: 'montant',
  Retenues: 'montant',
  Statut: 'centre',
  'Payé le': 'centre',
}
async function ecrireExcel({ lignes, types, total, ...options }) {
  try {
    await telechargerExcel({ clinique: props.cliniqueNom, ...options, ...depuisObjets(lignes, types, { total }) })
  } catch (e) {
    console.error(e)
    toastError('Export Excel impossible.')
  }
}

function ouvrirMois() {
  sousOnglet.value = 'mois'
  chargerMois()
}

onMounted(() => {
  if (sousOnglet.value === 'mois') chargerMois()
  else if (sousOnglet.value) chargerPersonnel()
})
</script>

<style scoped>
.card-header {
  flex-wrap: wrap;
  gap: 10px;
}
.sous-onglets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sous-onglet {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  font-weight: 600;
  color: #0f766e;
  background: #fff;
  border: 1px solid #99d6cc;
  border-radius: 999px;
  cursor: pointer;
}
.sous-onglet:hover {
  background: #ecfdf8;
}
.sous-onglet.actif {
  color: #fff;
  background: #0d9488;
  border-color: #0d9488;
}
.nombre-onglet {
  min-width: 20px;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 800;
  text-align: center;
  color: #b35c00;
  background: #fff1e0;
  border-radius: 999px;
}
.sous-onglet.actif .nombre-onglet {
  color: #fff;
  background: #f57c00;
}
.espace {
  flex: 1;
}
.cartes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
  margin: 12px 0;
}
.carte {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 16px;
  background: #fff;
  border-left: 5px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 0.05);
}
.carte small,
.carte span {
  font-size: 12px;
  color: #64748b;
}
.carte strong {
  font-size: 21px;
  color: #0f172a;
}
.carte.bleu {
  border-color: #0d9488;
}
.carte.bleu strong {
  color: #0f766e;
}
.carte.orange {
  border-color: #f57c00;
}
.carte.orange strong {
  color: #e65100;
}
.carte.vert {
  border-color: #16a34a;
}
.carte.vert strong {
  color: #15803d;
}
.num {
  text-align: right;
  white-space: nowrap;
}
.code {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12.5px;
}
.detail {
  font-size: 11.5px;
}
.actions-cellule {
  white-space: nowrap;
}
.actions-cellule .btn + .btn {
  margin-left: 4px;
}
.total-libelle {
  font-weight: 800;
  text-align: right;
}
.total-fort {
  color: #0f766e;
}
.ligne-inactive {
  opacity: 0.6;
}
.ligne-modifiee td {
  background: #fffbeb;
}
.personne {
  display: flex;
  align-items: center;
  gap: 8px;
}
.avatar {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 50%;
}
.avatar-initiales {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #0f766e;
  background: #ccfbf1;
}
.avatar-initiales.grand {
  width: 46px;
  height: 46px;
  font-size: 16px;
}
.champ-montant {
  width: 150px;
  text-align: right;
}
/* Champs saisis hors d'un .field : même apparence que les formulaires de l'application */
.champ-montant,
.lignes-bulletin input {
  padding: 7px 10px;
  font-size: 14px;
  font-family: inherit;
  color: var(--text);
  background: var(--surface);
  border: 1.5px solid var(--border-champ);
  border-radius: var(--radius);
}
.champ-montant:focus,
.lignes-bulletin input:focus {
  outline: 2px solid var(--primary);
  outline-offset: -1px;
  border-color: var(--primary);
}
.champ-agent {
  min-width: 320px;
}
.totaux-bandeau {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 18px;
  margin: 10px 0;
  padding: 10px 14px;
  font-size: 14px;
  background: #f0fdfa;
  border-radius: 10px;
}
.totaux-bandeau .net {
  margin-left: auto;
  font-size: 15.5px;
  color: #0f766e;
}
.totaux-bandeau .net.negatif {
  color: #dc2626;
}
.fenetre-bulletin {
  width: min(860px, 96vw);
  max-width: 860px;
}
.entete-bulletin {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 8px 0 14px;
  padding: 10px 14px;
  background: #f0fdfa;
  border-radius: 10px;
}
.entete-bulletin small {
  display: block;
  color: #64748b;
}
.entete-bulletin .badge {
  margin-left: auto;
}
.ligne-base {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 10px;
}
.ligne-base label {
  margin: 0;
  font-weight: 600;
}
.majuscules {
  text-transform: uppercase;
}
.retenue {
  color: #b35c00;
}
.ajouts {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.paiement-fait {
  padding: 10px 14px;
  color: #1b5e20;
  background: #e8f5e9;
  border-radius: 10px;
}
.modal-actions {
  flex-wrap: wrap;
}

/* ── Feuilles A4 (hors écran ; seules visibles à l'impression) ── */
@media screen {
  .paie-print {
    position: fixed;
    top: 0;
    left: -10000px;
    width: 190mm;
  }
}
.a4 {
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 11.5px;
  color: #111;
  background: #fff;
}
.a4-clinique {
  margin: 0 0 8px;
  padding-bottom: 6px;
  font-size: 17px;
  text-align: center;
  text-transform: uppercase;
  border-bottom: 1.2px solid #111;
}
.a4-titre {
  margin: 0 0 4px;
  font-size: 14px;
  text-align: center;
  text-transform: uppercase;
}
.a4-numero {
  margin: 0 0 12px;
  text-align: center;
  color: #475569;
}
.a4 table {
  width: 100%;
  border-collapse: collapse;
}
.a4 th,
.a4 td {
  padding: 4px 6px;
  text-align: left;
  border: 1px solid #94a3b8;
}
.a4 th,
.a4 tfoot td {
  font-weight: 700;
  background: #f1f5f9;
}
.a4-encadres {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}
.a4-infos td:first-child {
  width: 40%;
  font-weight: 700;
  background: #f8fafc;
}
.a4-net td {
  font-size: 13.5px;
  font-weight: 800;
  background: #e2e8f0 !important;
}
.a4-obs {
  margin: 10px 0 0;
}
.a4-sign {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 30px;
  margin-top: 26px;
  page-break-inside: avoid;
}
.a4-sign div {
  flex: 1;
  max-width: 260px;
  padding: 8px 10px 50px;
  font-weight: 700;
  border: 1px solid #94a3b8;
}
.a4-sign small {
  font-weight: 400;
  color: #64748b;
}

/* ── Bulletin : deux exemplaires identiques par feuille A4 ── */
.a4-demi {
  box-sizing: border-box;
  font-size: 11px;
  line-height: 1.3;
  break-inside: avoid; /* un bulletin très long passe entier sur la feuille suivante */
}
.a4-demi table {
  font-size: inherit; /* sinon 14px (style général des tableaux) */
}
.a4-demi th {
  font-size: 10px;
}
.a4-demi .a4-clinique {
  margin-bottom: 5px;
  padding-bottom: 3px;
  font-size: 14px;
}
.a4-demi .a4-titre {
  margin-bottom: 2px;
  font-size: 12.5px;
}
.a4-demi .a4-numero {
  margin-bottom: 6px;
}
.a4-demi th,
.a4-demi td {
  padding: 2px 6px;
}
.a4-demi .a4-encadres {
  align-items: flex-start;
  margin-bottom: 7px;
}
.a4-demi .a4-net td {
  font-size: 12px;
}
.a4-demi .a4-obs {
  margin-top: 5px;
}
.a4-demi .a4-sign {
  margin-top: 8px;
}
.a4-demi .a4-sign div {
  max-width: none; /* les deux cadres se partagent toute la largeur */
  padding: 5px 8px 60px;
  font-size: 15px;
  text-align: center;
}
.a4-demi .a4-sign small {
  font-size: 13px;
  color: #111;
}
/* Plus de 5 primes/retenues : lignes resserrées pour garder les deux exemplaires sur la feuille */
.a4-serre {
  font-size: 10px;
  line-height: 1.2;
}
.a4-serre th,
.a4-serre td {
  padding: 1px 6px;
}
.a4-serre .a4-sign div {
  padding-bottom: 48px;
}
.a4-coupe {
  margin-bottom: 4mm;
  font-size: 12px;
  line-height: 1;
  color: #475569;
  border-bottom: 1px dashed #64748b;
}
@media print {
  /* Le 1er exemplaire occupe la demi-page du haut : la ligne ✂ tombe au milieu de la feuille.
     !important : la règle globale d'impression remet min-height à 0. */
  #paie-print .a4-demi:first-child {
    min-height: 137mm !important;
  }
}
</style>
