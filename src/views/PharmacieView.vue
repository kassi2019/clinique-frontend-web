<template>
  <!-- Garde : pharmacie bloquée tant que la reprise n'est pas validée (hors administrateur) -->
  <BlocageGarde v-if="garde.bloquee" :clinique-nom="cliniqueNom" @debloquee="surGardePrise" />
  <div v-else class="pharmacie-page">
    <!-- En-tête -->
    <header class="pharmacie-header">
      <div class="header-inner">
        <div class="brand">
          <div class="brand-logo">💊</div>
          <div class="brand-text">
            <strong>{{ cliniqueNom }}</strong>
            <span>Module Pharmacie — ordonnances, stocks et consommables</span>
          </div>
        </div>
        <div class="header-actions">
          <span class="date-pill">{{ todayLabel }}</span>
          <button
            class="btn btn-outline btn-sm btn-alerte-peremption"
            :class="{ 'btn-alerte-active': nbPeremptions30 > 0 }"
            title="Lots dont la péremption arrive dans les 30 jours — cliquer pour la liste"
            @click="ouvrirPeremptions"
          >
            ⏳ Péremption ≤ 30 j : <strong>{{ nbPeremptions30 }}</strong>
          </button>
          <button
            class="btn btn-outline btn-sm btn-alerte-stock"
            :class="{ 'btn-alerte-active': alertes.stockBas.length > 0 }"
            title="Médicaments sous le seuil — cliquer pour la liste"
            @click="ouvrirStockBas"
          >
            ⚠️ Stock bas : <strong>{{ alertes.stockBas.length }}</strong>
          </button>
          <button
            v-if="peutBasculer"
            class="btn btn-outline btn-sm btn-bascule"
            @click="router.push({ name: 'caisse' })"
          >
            ⚡ Basculer vers Caisse
          </button>
          <button
            v-if="garde.soumis && garde.statut === 'EN_COURS'"
            class="btn btn-outline btn-sm btn-cloture-garde"
            title="Fin de garde : le stock est figé et l'équipe suivante fera la reprise"
            @click="cloturerMaGarde"
          >
            🔒 Clôturer ma garde
          </button>
          <button class="btn btn-outline btn-sm btn-back" @click="router.push({ name: 'home' })">
            ← Modules
          </button>
        </div>
      </div>
    </header>

    <main class="pharmacie-content">
      <!-- Onglets -->
      <nav class="tabs-nav tabs-fixe">
        <button v-if="voirOnglet('ordonnances')" class="tab-btn" :class="{ active: onglet === 'ordonnances' }" @click="onglet = 'ordonnances'">
          Ordonnances
        </button>
        <button v-if="voirOnglet('stocks')" class="tab-btn" :class="{ active: onglet === 'stocks' }" @click="onglet = 'stocks'; chargerStocks()">
          Stocks
        </button>
        <button v-if="voirOnglet('credits')" class="tab-btn" :class="{ active: onglet === 'credits' }" @click="onglet = 'credits'; chargerCreditsPharma()">
          🎫 Crédits & cas sociaux
          <span v-if="creditsPharma.credits.length" class="tab-count">{{ creditsPharma.credits.length }}</span>
        </button>
        <button v-if="voirOnglet('financier')" class="tab-btn" :class="{ active: onglet === 'financier' }" @click="onglet = 'financier'; chargerFinancier()">
          💰 Points financiers
        </button>
        <button v-if="voirOnglet('externes')" class="tab-btn" :class="{ active: onglet === 'externes' }" @click="onglet = 'externes'; chargerRapportExternes()">
          📄 Ordonnances externes
        </button>
        <button v-if="estAdmin" class="tab-btn" :class="{ active: onglet === 'passations' }" @click="onglet = 'passations'">
          🔁 Passations de garde
        </button>
      </nav>

      <!-- ============ PASSATIONS DE GARDE (administrateur) ============ -->
      <RapportPassations v-if="onglet === 'passations' && estAdmin" :clinique-nom="cliniqueNom" />

      <!-- ============ ORDONNANCES ============ -->
      <section v-if="onglet === 'ordonnances'" class="card">
        <div class="card-header">
          <h2>Ordonnances (§9.1)</h2>
          <button
            class="btn btn-primary btn-sm"
            title="Ordonnance prescrite dans un autre établissement"
            @click="ouvrirOrdoExterne"
          >
            ＋ Saisir ordonnance externe
          </button>
        </div>
        <div class="toolbar">
          <input
            v-model="recherche"
            class="search-input"
            type="text"
            placeholder="Rechercher par N° d'ordonnance, nom et prénoms, code patient ou N° d'ordre…"
            @input="onRecherche"
          />
        </div>

        <!-- Liste des ordonnances en attente (sans recherche) -->
        <div v-if="!recherche.trim() && !ordonnance" class="ordo-attente">
          <div class="toolbar">
            <div class="champ-filtre">
              <span class="champ-libelle">Statut</span>
              <select v-model="filtreStatutOrdo" class="search-input" style="max-width: 170px" @change="chargerOrdonnancesAttente">
                <option value="EN_ATTENTE">En attente</option>
                <option value="TRAITEE">Traitées</option>
              </select>
            </div>
            <div class="champ-filtre">
              <span class="champ-libelle">Jour</span>
              <DateSaisie
                v-model="filtreDateOrdo"
                class="search-input"
                style="max-width: 170px"
                title="Vide = aujourd'hui"
                @change="chargerOrdonnancesAttente"
              />
            </div>
            <FiltresHeureUtilisateur
              v-model:heure-debut="ordoHeureDebut"
              v-model:heure-fin="ordoHeureFin"
              v-model:utilisateur-id="ordoUtilisateur"
              libelle-utilisateur="Médecin"
              @change="chargerOrdonnancesAttente"
            />
            <button class="btn btn-outline btn-sm" @click="chargerOrdonnancesAttente">🔄 Actualiser</button>
          </div>
          <div v-if="ordonnancesAttente.length === 0" class="empty-state">
            Aucune ordonnance en attente.
          </div>
          <div v-else class="table-wrap">
            <table v-data-table="'PharmacieView-1'">
              <thead>
                <tr>
                  <th>N° ordonnance</th>
                  <th>Patient</th>
                  <th>Médecin</th>
                  <th>Date / heure</th>
                  <th>Médicaments</th>
                  <th>Statut</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in ordonnancesAttente" :key="o.id">
                  <td>
                    <strong>{{ o.numeroOrdonnance }}</strong>
                    <span v-if="o.ordonnanceType === 'SOINS'" class="badge badge-warning" title="Médicaments d'un soin prescrit : à remettre à l'infirmier"> 💉 Soins</span>
                  </td>
                  <td>
                    <strong>{{ o.patient.nom }} {{ o.patient.prenom }}</strong>
                    <span class="text-muted"> ({{ o.patient.code }})</span>
                  </td>
                  <td>Dr {{ o.medecin?.personnel?.nom || '—' }}</td>
                  <td>{{ formatDateHeure(o.createdAt) }}</td>
                  <td>{{ o.nbMedicaments }}</td>
                  <td>
                    <span class="badge" :class="o.ordonnanceStatut === 'TRAITEE' ? 'badge-success' : 'badge-warning'">
                      {{ o.ordonnanceStatut === 'TRAITEE' ? 'Traitée' : 'En attente' }}
                    </span>
                  </td>
                  <td>
                    <button class="btn btn-primary btn-sm" @click="ouvrirOrdonnanceListe(o)">
                      {{ o.ordonnanceStatut === 'TRAITEE' ? '👁️ Voir' : '💊 Traiter' }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <ul v-if="resultats.length && !ordonnance" class="resultats">
          <li v-for="p in resultats" :key="p.id">
            <strong>{{ p.patient.nom }} {{ p.patient.prenom }}</strong>
            <span>{{ p.numeroOrdre }} · code {{ p.patient.code }}</span>
            <div v-for="c in p.ordonnances" :key="c.id" class="ordo-line" @click="choisirOrdonnance(c, p)">
              {{ c.ordonnanceType === 'SOINS' ? '💉 Ordonnance de soins' : '💊 Ordonnance' }} {{ c.numeroOrdonnance ? `n° ${c.numeroOrdonnance} — ` : '' }}du {{ formatDate(c.valideeLe || p.createdAt) }}
              ({{ c.medicaments.length }} médicament(s)) — {{ c.ordonnanceStatut === 'TRAITEE' ? 'traitée' : 'en attente' }}
              <span
                v-if="c.horsClinique && c.ordonnanceStatut !== 'TRAITEE'"
                class="badge badge-warning"
                title="Le médecin a indiqué que le patient achète hors de la clinique : elle peut quand même être servie ici s'il revient"
              >🏪 Achat hors clinique</span>
            </div>
          </li>
        </ul>

        <div v-if="ordonnance" class="ordonnance-detail">
          <div class="fiche-info">
            <div class="fiche-ligne">
              <span class="fiche-label">Ordonnance</span>
              <span>
                <strong>{{ ordonnance.ordonnance?.numero }}</strong>
                <span v-if="ordonnance.ordonnance?.type === 'SOINS'" class="badge badge-warning"> 💉 Soins — à remettre à l'infirmier</span>
                <span class="badge" :class="ordonnance.ordonnance?.statut === 'TRAITEE' ? 'badge-success' : 'badge-warning'">
                  {{ ordonnance.ordonnance?.statut === 'TRAITEE' ? 'Traitée' : 'En attente' }}
                </span>
              </span>
            </div>
            <div class="fiche-ligne">
              <span class="fiche-label">Patient</span>
              <strong>{{ ordonnance.consultation.patient.nom }} {{ ordonnance.consultation.patient.prenom }}</strong>
            </div>
            <div class="fiche-ligne">
              <span class="fiche-label">Code</span>
              <span class="code-chip">{{ ordonnance.consultation.patient.code }}</span>
            </div>
            <div class="fiche-ligne">
              <span class="fiche-label">Médecin</span>
              <span>Dr {{ ordonnance.consultation.medecin?.personnel?.nom || '—' }}</span>
            </div>
            <div class="fiche-ligne">
              <span class="fiche-label">Service</span>
              <span>{{ ordonnance.consultation.service?.nom }}</span>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Médicament</th>
                  <th>Quantité demandée par le médecin</th>
                  <th>Prescription</th>
                  <th>Stock</th>
                  <th>Prix unitaire</th>
                  <th>Qté (boîte/plaque)</th>
                  <th>Montant</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in ordonnance.prescriptions" :key="p.id">
                  <td><strong>{{ p.medicamentNom }}</strong><span v-if="p.forme" class="text-muted"> ({{ p.forme }})</span></td>
                  <td class="qte-demandee">{{ quantiteDemandee(p) }}</td>
                  <td>{{ [p.posologie, p.duree].filter(Boolean).join(' · ') || '—' }}</td>
                  <td>
                    <span v-if="p.medicament" class="badge" :class="p.medicament.stock > 0 ? 'badge-success' : 'badge-danger'">
                      {{ p.medicament.stock }}
                    </span>
                    <span v-else class="badge badge-warning">Hors catalogue</span>
                  </td>
                  <td>
                    <span v-if="p.medicament?.prixVente">
                      {{ p.medicament.prixVente.toLocaleString('fr-FR') }} F /
                      {{ p.medicament.uniteVente === 'PLAQUE' ? 'plaque' : 'boîte' }}
                    </span>
                    <span v-else class="text-muted">—</span>
                  </td>
                  <td style="width: 130px">
                    <template v-if="p.medicament">
                    <input
                      v-model.number="quantites[p.id]"
                      type="number"
                      min="0"
                      class="qte-input"
                      :class="{ 'qte-erreur': depasseQuantite(p) }"
                      :max="p.quantiteMax != null ? Math.min(p.medicament.stock, p.quantiteMax) : p.medicament.stock"
                      placeholder="0"
                    />
                    <small v-if="depasseQuantite(p)" class="qte-message">
                      Maximum : {{ p.quantiteMax }} (quantité demandée par le médecin)
                    </small>
                    <small v-else-if="p.dejaDelivree > 0" class="text-muted">
                      Déjà délivré : {{ p.dejaDelivree }}
                    </small>
                    </template>
                    <span v-else class="text-muted">Non délivrable</span>
                  </td>
                  <td>
                    <strong v-if="p.medicament?.consommable && quantites[p.id]" class="text-muted">
                      Consommable — non facturé
                    </strong>
                    <strong v-else-if="p.medicament?.prixVente && quantites[p.id]">
                      {{ (p.medicament.prixVente * (quantites[p.id] || 0)).toLocaleString('fr-FR') }} F
                    </strong>
                    <span v-else>—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="ordonnance.assurance" class="assurance-pharma">
            🛡️ <strong>{{ ordonnance.assurance.assurance }}</strong> — {{ ordonnance.assurance.formule }}
            <span v-if="ordonnance.assurance.numeroAssure"> · N° assuré {{ ordonnance.assurance.numeroAssure }}</span>
            <span v-if="ordonnance.assurance.taux > 0"> · médicaments couverts à <strong>{{ ordonnance.assurance.taux }} %</strong></span>
            <span v-else class="text-muted"> · aucun taux « médicaments » paramétré pour cette formule (le patient paie 100 %)</span>
          </div>
          <div class="recap">
            <div class="recap-item">
              <span>Total des médicaments</span>
              <strong>{{ totalOrdonnance.toLocaleString('fr-FR') }} FCFA</strong>
            </div>
            <div v-if="partAssuranceOrdonnance > 0" class="recap-item">
              <span>Part assurance ({{ ordonnance.assurance.taux }} %)</span>
              <strong class="part-assurance">− {{ partAssuranceOrdonnance.toLocaleString('fr-FR') }} FCFA</strong>
            </div>
            <div v-if="partAssuranceOrdonnance > 0" class="recap-item">
              <span>Reste à payer par le patient</span>
              <strong>{{ (totalOrdonnance - partAssuranceOrdonnance).toLocaleString('fr-FR') }} FCFA</strong>
            </div>
            <div class="dispense-actions">
              <select v-model="modePaiement" class="mode-select">
                <option value="ESPECES">💵 Espèces</option>
                <option value="MOBILE_MONEY">📱 Mobile Money</option>
                <option value="CARTE">💳 Carte bancaire</option>
              </select>
              <button
                class="btn btn-primary"
                :disabled="dispenseEnCours || totalOrdonnance === 0"
                @click="dispenser()"
              >
                {{ dispenseEnCours ? 'Dispensation…' : '💊 Dispenser & encaisser' }}
              </button>
              <button
                class="btn btn-outline btn-credit"
                :disabled="dispenseEnCours || totalOrdonnance === 0"
                title="Crédit : les médicaments sont remis, le patient paie plus tard"
                @click="dispenserSansPaiement('CREDIT')"
              >
                🎫 Crédit
              </button>
              <button
                class="btn btn-outline btn-cas-social"
                :disabled="dispenseEnCours || totalOrdonnance === 0"
                title="Cas social : prise en charge non remboursable (patient indigent)"
                @click="dispenserSansPaiement('CAS_SOCIAL')"
              >
                🤝 Cas social
              </button>
              <button class="btn btn-outline btn-sm" @click="ordonnance = null; resultats = []">
                ✕ Autre ordonnance
              </button>
            </div>
          </div>

          <!-- Historique des dispensations -->
          <h3 class="section-title">Dispensations de cette ordonnance</h3>
          <div v-if="ordonnance.dispensations.length === 0" class="text-muted small-note">
            Aucune dispensation enregistrée.
          </div>
          <div v-else class="table-wrap">
            <table v-data-table="'PharmacieView-3'">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Lignes</th>
                  <th>Total</th>
                  <th>Reçu</th>
                  <th>Statut</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in ordonnance.dispensations" :key="d.id">
                  <td>{{ formatDateHeure(d.createdAt) }}</td>
                  <td>
                    {{ d.lignes
                      .map(
                        (l) =>
                          `${l.medicamentNom} x${l.quantiteDelivree} ${l.uniteVente === 'PLAQUE' ? 'plaque(s)' : 'boîte(s)'}`,
                      )
                      .join(', ') }}
                  </td>
                  <td>{{ d.montantTotal.toLocaleString('fr-FR') }} FCFA</td>
                  <td>
                    {{ d.paiement?.numeroRecu || '—' }}
                    <span v-if="d.paiement?.type === 'CREDIT'" class="badge badge-warning">
                      {{ d.paiement.regleLe ? 'Crédit réglé' : 'Crédit' }}
                    </span>
                    <span v-else-if="d.paiement?.type === 'CAS_SOCIAL'" class="badge badge-muted">Cas social</span>
                    <span v-if="Number(d.paiement?.montantAssurance) > 0" class="badge badge-success">Assurance</span>
                  </td>
                  <td>
                    <span class="badge" :class="d.statut === 'CLOTUREE' ? 'badge-success' : 'badge-warning'">
                      {{ d.statut === 'CLOTUREE' ? 'Clôturée' : 'En cours' }}
                    </span>
                  </td>
                  <td>
                    <button
                      v-if="d.paiement"
                      class="btn btn-outline btn-sm"
                      @click="imprimerRecuPharmacie(d.paiement.id)"
                    >
                      🖨️ Reçu
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ============ CRÉDITS & CAS SOCIAUX ============ -->
      <section v-else-if="onglet === 'credits'" class="card">
        <div class="card-header">
          <h2>🎫 Crédits en cours à la pharmacie</h2>
          <button class="btn btn-outline btn-sm" @click="chargerCreditsPharma">🔄 Actualiser</button>
        </div>
        <div v-if="creditsPharma.credits.length === 0" class="empty-state">Aucun crédit en cours. ✅</div>
        <template v-else>
          <p class="small-note">
            Total à encaisser : <strong>{{ creditsPharma.totalCredits.toLocaleString('fr-FR') }} FCFA</strong>
          </p>
          <div class="table-wrap">
            <table v-data-table="'PharmacieView-4'">
              <thead>
                <tr>
                  <th>Date</th><th>Reçu</th><th>Patient</th><th>Ordonnance</th><th>Motif</th>
                  <th>Total</th><th>Part assurance</th><th>Reste dû</th><th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in creditsPharma.credits" :key="c.id">
                  <td>{{ formatDateHeure(c.createdAt) }}</td>
                  <td>{{ c.numeroRecu }}</td>
                  <td>
                    <strong>{{ c.patient.nom }} {{ c.patient.prenom }}</strong>
                    <span class="text-muted"> ({{ c.patient.code }})</span>
                    <div v-if="c.patient.telephone" class="text-muted">📞 {{ c.patient.telephone }}</div>
                  </td>
                  <td>{{ c.numeroOrdonnance || '—' }}</td>
                  <td>{{ c.motif || '—' }}</td>
                  <td>{{ c.montantTotal.toLocaleString('fr-FR') }} F</td>
                  <td>{{ c.montantAssurance ? c.montantAssurance.toLocaleString('fr-FR') + ' F' : '—' }}</td>
                  <td><strong>{{ c.montantPatient.toLocaleString('fr-FR') }} F</strong></td>
                  <td>
                    <button class="btn btn-primary btn-sm" @click="encaisserCreditPharma(c)">💵 Encaisser</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <h3 class="section-title">🤝 Cas sociaux pris en charge</h3>
        <div v-if="creditsPharma.casSociaux.length === 0" class="text-muted small-note">Aucun cas social enregistré.</div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-5'">
            <thead>
              <tr><th>Date</th><th>Reçu</th><th>Patient</th><th>Ordonnance</th><th>Motif</th><th>Montant pris en charge</th><th>Par</th></tr>
            </thead>
            <tbody>
              <tr v-for="c in creditsPharma.casSociaux" :key="c.id">
                <td>{{ formatDateHeure(c.createdAt) }}</td>
                <td>{{ c.numeroRecu }}</td>
                <td><strong>{{ c.patient.nom }} {{ c.patient.prenom }}</strong> <span class="text-muted">({{ c.patient.code }})</span></td>
                <td>{{ c.numeroOrdonnance || '—' }}</td>
                <td>{{ c.motif || '—' }}</td>
                <td>{{ (c.montantTotal - c.montantAssurance).toLocaleString('fr-FR') }} F</td>
                <td>{{ c.par }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ============ STOCKS ============ -->
      <section v-else-if="onglet === 'stocks'" class="card card-stocks">
        <div class="card-header">
          <h2>Stocks de médicaments</h2>
          <div class="header-actions">
            <button
              class="btn btn-outline btn-sm"
              title="Seuil = consommation des 60 derniers jours ÷ 120"
              @click="recalculerSeuils"
            >
              🎯 Recalculer les seuils
            </button>
            <button class="btn btn-outline btn-sm" @click="chargerAlertes">⚠️ Alertes</button>
          </div>
        </div>

        <!-- Barre figée pendant le défilement : sous-onglets + recherche + action -->
        <div class="stock-fixe">
          <nav class="tabs-nav" style="margin-bottom: 0">
            <button
              class="tab-btn"
              :class="{ active: sousOnglet === 'entree' }"
              @click="sousOnglet = 'entree'"
            >
              📥 Entrée
            </button>
            <button
              class="tab-btn"
              :class="{ active: sousOnglet === 'inventaire' }"
              @click="sousOnglet = 'inventaire'; chargerInventaireLots()"
            >
              🔢 Inventaire
            </button>
            <button
              class="tab-btn"
              :class="{ active: sousOnglet === 'mouvement' }"
              @click="sousOnglet = 'mouvement'; chargerMouvementsMed(); chargerRecapSorties(); if (vueMouvements === 'entrees' || vueMouvements === 'ajustements') chargerMouvementsStock()"
            >
              📜 Mouvements
            </button>
            <button
              class="tab-btn"
              :class="{ active: sousOnglet === 'fournisseur' }"
              @click="sousOnglet = 'fournisseur'"
            >
              🚚 Par fournisseur
            </button>
          </nav>

          <div v-if="sousOnglet === 'entree'" class="toolbar">
            <input
              v-model="filtreStock"
              class="search-input"
              type="text"
              placeholder="Rechercher un médicament…"
              @input="onRechercheStock"
            />
          </div>
          <div v-else-if="sousOnglet === 'inventaire'" class="toolbar">
            <input
              v-model="filtreStock"
              class="search-input"
              type="text"
              placeholder="Rechercher un médicament…"
              @input="onRechercheStock"
            />
            <button
              class="btn btn-success btn-sm"
              :disabled="nbSaisies === 0"
              @click="validerInventaireGlobal"
            >
              ✅ Valider tout l'inventaire ({{ nbSaisies }})
            </button>
            <button class="btn btn-outline btn-sm" title="Récapitulatif des lots comptés, à imprimer en A4" @click="ouvrirFicheInventaire">
              🖨️ Fiche d'inventaire
            </button>
          </div>
          <!-- Filtres de l'inventaire (sans effet sur les saisies : un lot masqué garde sa quantité comptée) -->
          <div v-if="sousOnglet === 'inventaire'" class="inv-filtres">
            <input v-model="invLot" class="search-input inv-lot" type="search" placeholder="N° de lot…" />
            <div class="inv-groupe">
              <span class="inv-libelle">État :</span>
              <button
                v-for="o in INV_ETATS"
                :key="o.v"
                class="btn btn-sm"
                :class="invEtat === o.v ? 'btn-primary' : 'btn-outline'"
                @click="invEtat = o.v"
              >
                {{ o.l }}
              </button>
            </div>
            <div class="inv-groupe">
              <span class="inv-libelle">Comptage :</span>
              <button
                v-for="o in INV_COMPTAGES"
                :key="o.v"
                class="btn btn-sm"
                :class="invComptage === o.v ? 'btn-primary' : 'btn-outline'"
                @click="invComptage = o.v"
              >
                {{ o.l }}
              </button>
            </div>
            <div class="inv-groupe">
              <span class="inv-libelle">Trier par :</span>
              <select v-model="invTri" class="inv-tri">
                <option value="STOCK_HAUT">Stock total le plus élevé</option>
                <option value="NOM">Nom A→Z</option>
                <option value="PEREMPTION">Péremption la plus proche</option>
                <option value="STOCK">Stock le plus bas</option>
                <option value="ECART">Écart le plus grand</option>
              </select>
            </div>
            <button v-if="invFiltreActif" class="btn btn-outline btn-sm" @click="effacerFiltresInventaire">✖ Effacer</button>
            <span class="text-muted inv-compteur">
              {{ produitsInventaire.length }} produit(s) · {{ produitsInventaire.reduce((n, p) => n + p.lots.length, 0) }} lot(s) affiché(s)
            </span>
          </div>
          <template v-else-if="sousOnglet === 'mouvement'">
            <div class="toolbar">
              <button
                class="btn btn-sm"
                :class="vueMouvements === 'recap' ? 'btn-primary' : 'btn-outline'"
                @click="vueMouvements = 'recap'; chargerRecapSorties()"
              >
                📊 Récapitulatif des sorties
              </button>
              <button
                class="btn btn-sm"
                :class="vueMouvements === 'produit' ? 'btn-primary' : 'btn-outline'"
                @click="ouvrirHistoriqueProduit"
              >
                📜 Historique d'un produit
              </button>
              <button
                class="btn btn-sm"
                :class="vueMouvements === 'entrees' ? 'btn-primary' : 'btn-outline'"
                @click="vueMouvements = 'entrees'; chargerMouvementsStock()"
              >
                📥 Entrées de stock
              </button>
              <button
                class="btn btn-sm"
                :class="vueMouvements === 'ajustements' ? 'btn-primary' : 'btn-outline'"
                @click="vueMouvements = 'ajustements'; chargerMouvementsStock()"
              >
                ⚖️ Ajustements de stock
              </button>
            </div>
            <!-- Entrées / ajustements : période, produits, filtres -->
            <div v-if="vueMouvements === 'entrees' || vueMouvements === 'ajustements'" class="toolbar">
              <div class="champ-filtre">
                <span class="champ-libelle">Date début</span>
                <DateSaisie v-model="mvtDebut" class="search-input" style="max-width: 160px" title="Vide = aujourd'hui" @change="chargerMouvementsStock" />
              </div>
              <div class="champ-filtre">
                <span class="champ-libelle">Date fin</span>
                <DateSaisie v-model="mvtFin" class="search-input" style="max-width: 160px" title="Vide = aujourd'hui" @change="chargerMouvementsStock" />
              </div>
              <button class="btn btn-outline btn-sm" title="Aujourd'hui" @click="periodeMvt('jour')">Aujourd'hui</button>
              <button class="btn btn-outline btn-sm" title="Du 1er du mois à aujourd'hui" @click="periodeMvt('mois')">Ce mois</button>
              <FiltresHeureUtilisateur
                v-model:heure-debut="mvtHeureDebut"
                v-model:heure-fin="mvtHeureFin"
                v-model:utilisateur-id="mvtUtilisateur"
                :meme-jour="!mvtFin || mvtDebut === mvtFin"
                @change="chargerMouvementsStock"
              />
              <div class="champ-filtre champ-souple" style="min-width: 240px">
                <span class="champ-libelle">Produits</span>
                <SelectSearch
                  v-model="mvtProduits"
                  :options="optionsStocks"
                  multiple
                  placeholder="Tous les produits (cocher pour filtrer)"
                  @update:model-value="chargerMouvementsStock"
                />
              </div>
              <template v-if="vueMouvements === 'ajustements'">
                <div class="champ-filtre">
                  <span class="champ-libelle">Sens</span>
                  <select v-model="mvtSens" style="max-width: 170px" @change="chargerMouvementsStock">
                    <option value="TOUS">+ et −</option>
                    <option value="PLUS">Positifs (+) seulement</option>
                    <option value="MOINS">Négatifs (−) seulement</option>
                  </select>
                </div>
                <div class="champ-filtre">
                  <span class="champ-libelle">Origine</span>
                  <select v-model="mvtOrigine" style="max-width: 200px" @change="chargerMouvementsStock">
                    <option value="TOUS">Inventaires et retraits</option>
                    <option value="INVENTAIRE">Corrections d'inventaire</option>
                    <option value="RETRAIT">Retraits (périmé, casse…)</option>
                  </select>
                </div>
              </template>
              <button class="btn btn-outline btn-sm" @click="chargerMouvementsStock">🔄 Actualiser</button>
              <button class="btn btn-outline btn-sm" :disabled="!mvtStock.lignes.length" @click="exporterMvtExcel">📥 Excel</button>
              <button class="btn btn-outline btn-sm" :disabled="!mvtStock.lignes.length" @click="imprimerMvtPdf">🖨️ PDF</button>
            </div>
            <div v-if="vueMouvements === 'recap'" class="toolbar">
              <div class="champ-filtre">
                <span class="champ-libelle">Date début</span>
                <DateSaisie v-model="sortiesDebut" class="search-input" style="max-width: 160px" title="Vide = aujourd'hui" @change="chargerRecapSorties" />
              </div>
              <div class="champ-filtre">
                <span class="champ-libelle">Date fin</span>
                <DateSaisie v-model="sortiesFin" class="search-input" style="max-width: 160px" title="Vide = aujourd'hui" @change="chargerRecapSorties" />
              </div>
              <FiltresHeureUtilisateur
                v-model:heure-debut="sortiesHeureDebut"
                v-model:heure-fin="sortiesHeureFin"
                v-model:utilisateur-id="sortiesUtilisateur"
                :meme-jour="!sortiesFin || sortiesDebut === sortiesFin"
                @change="chargerRecapSorties"
              />
              <div class="champ-filtre champ-souple" style="min-width: 260px">
                <span class="champ-libelle">Produits</span>
                <SelectSearch
                  v-model="sortiesProduits"
                  :options="optionsStocks"
                  multiple
                  placeholder="Tous les produits (cocher pour filtrer)"
                  @update:model-value="chargerRecapSorties"
                />
              </div>
              <div class="champ-filtre">
                <span class="champ-libelle">Catégorie</span>
                <select v-model="sortiesCategorie" style="max-width: 170px" @change="chargerRecapSorties">
                  <option value="TOUS">Tous</option>
                  <option value="MEDICAMENTS">Médicaments</option>
                  <option value="CONSOMMABLES">Consommables</option>
                </select>
              </div>
              <button class="btn btn-outline btn-sm" @click="chargerRecapSorties">🔄 Actualiser</button>
              <button class="btn btn-outline btn-sm" :disabled="!recapSorties.lignes.length" @click="exporterSortiesExcel">📥 Excel</button>
              <button class="btn btn-outline btn-sm" :disabled="!recapSorties.lignes.length" @click="imprimerSortiesPdf">🖨️ PDF</button>
            </div>
            <div v-else-if="vueMouvements === 'produit'" class="toolbar">
              <SelectSearch
                v-model="mouvementMedId"
                :options="optionsStocks"
                placeholder="— Choisir un médicament —"
                @update:model-value="chargerMouvementsMed"
              />
              <FiltresPeriode
                v-model:debut="prodDebut"
                v-model:fin="prodFin"
                @change="chargerMouvementsMed"
              />
              <FiltresHeureUtilisateur
                v-model:heure-debut="prodHeureDebut"
                v-model:heure-fin="prodHeureFin"
                v-model:utilisateur-id="prodUtilisateur"
                :meme-jour="prodDebut === prodFin"
                @change="chargerMouvementsMed"
              />
              <div class="champ-filtre">
                <span class="champ-libelle">Type</span>
                <select v-model="prodType" style="max-width: 200px" @change="chargerMouvementsMed">
                  <option value="">Tous les types</option>
                  <option v-for="(libelle, code) in LIBELLES_TYPE_MVT" :key="code" :value="code">{{ libelle }}</option>
                </select>
              </div>
            </div>
          </template>
        </div>

        <p v-if="alertes && (alertes.stockBas.length || alertes.peremptions.length)" class="alert alert-error">
          ⚠️ {{ alertes.stockBas.length }} médicament(s) sous le seuil minimum ·
          {{ alertes.peremptions.length }} lot(s) périmé(s) ou proches de la péremption
        </p>

        <!-- ── ENTREE : le tableau actuel ── -->
        <template v-if="sousOnglet === 'entree'">
          <!-- Légende des couleurs de la colonne Stock (règle SD/Qs : stock disponible ÷ consommation moyenne par jour sur 30 j) -->
          <div class="legende-stock">
            <span class="legende-titre">Légende de la colonne Stock (cliquer pour filtrer) :</span>
            <button
              v-for="e in LEGENDE_STOCK"
              :key="e.code"
              type="button"
              class="legende-item"
              :class="{ 'legende-active': filtreStatutStock === e.code }"
              :style="filtreStatutStock === e.code ? { borderColor: e.couleur } : null"
              :title="filtreStatutStock === e.code ? 'Cliquer pour afficher tous les médicaments' : `Afficher seulement : ${e.libelle}`"
              @click="filtreStatutStock = filtreStatutStock === e.code ? null : e.code"
            >
              <span class="legende-pastille" :style="{ backgroundColor: e.couleur }"></span>
              <strong>{{ e.libelle }}</strong>
              <span class="text-muted">({{ e.regle }})</span>
              <span class="legende-nb">{{ nbParStatutStock[e.code] ?? 0 }}</span>
            </button>
            <button v-if="filtreStatutStock" type="button" class="btn btn-outline btn-sm" @click="filtreStatutStock = null">
              ✖ Tout afficher
            </button>
          </div>
          <div class="table-wrap">
            <table v-data-table="'pharmacie-stocks-entree'">
              <thead>
                <tr>
                  <th>Médicament</th>
                  <th>Stock</th>
                  <th>Seuil</th>
                  <th>Prix vente</th>
                  <th>Lots</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="filtreStatutStock && stocksEntree.length === 0">
                  <td colspan="6" class="text-muted">Aucun médicament dans cet état.</td>
                </tr>
                <tr v-for="m in stocksEntree" :key="m.id">
                  <td><strong>{{ m.nom }}</strong><span v-if="m.dosage" class="text-muted"> {{ m.dosage }}</span></td>
                  <td>
                    <span
                      class="badge"
                      :style="{
                        backgroundColor: m.statutStock?.couleur ?? '#64748b',
                        color: '#fff',
                      }"
                      :title="m.statutStock?.libelle"
                    >
                      {{ m.stock }}
                    </span>
                  </td>
                  <td>
                    {{ m.seuilAlerte }}
                    <span class="text-muted statut-stock-libelle">{{ m.statutStock?.libelle }}</span>
                  </td>
                  <td>{{ m.prixVente ? m.prixVente.toLocaleString('fr-FR') + ' F' : '—' }}</td>
                  <td>
                    <div v-for="l in m.lots.slice(0, 3)" :key="l.id" class="lot-line">
                      <span class="badge badge-muted">{{ l.numeroLot }}</span>
                      <span class="text-muted" :class="{ 'perime': l.perime, 'proche': l.peremptionProche }">
                        {{ l.quantiteRestante }} · péremption {{ formatDate(l.datePeremption) }}
                        {{ l.perime ? ' ⚠️ PÉRIMÉ' : l.peremptionProche ? ' ⚠️ proche' : '' }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="actions">
                      <button class="btn btn-outline btn-sm" @click="ouvrirEntree(m)">📥 Entrée</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- ── INVENTAIRE : liste des produits et de leurs lots ── -->
        <template v-else-if="sousOnglet === 'inventaire'">
          <div v-if="stocks.length === 0" class="empty-state">
            Aucun médicament en stock.
          </div>
          <div v-else-if="produitsInventaire.length === 0" class="empty-state">
            Aucun lot ne correspond aux filtres.
            <button class="btn btn-outline btn-sm" @click="effacerFiltresInventaire">✖ Effacer les filtres</button>
          </div>
          <div v-else class="inventaire-produits">
            <div v-for="{ m, lots } in produitsInventaire" :key="m.id" class="inventaire-produit">
              <div class="inventaire-produit-entete">
                <strong>{{ m.nom }}</strong>
                <span v-if="m.dosage" class="text-muted">{{ m.dosage }}</span>
                <span class="badge" :class="m.stock > 0 ? 'badge-success' : 'badge-warning'">
                  Stock total : {{ m.stock }}
                </span>
                <span v-if="nbLotsVides(m.id) && invEtat !== 'ZERO'" class="text-muted lots-vides" :title="'Choisir « Stock à zéro » dans les filtres pour les revoir'">
                  {{ nbLotsVides(m.id) }} lot(s) à 0 masqué(s)
                </span>
                <button
                  class="btn btn-primary btn-sm btn-ajout-lot"
                  title="Ajouter un lot oublié ou mal enregistré à l'entrée"
                  @click="ouvrirAjoutLot(m)"
                >
                  ＋ Ajouter un lot
                </button>
              </div>
              <div v-if="stockSansLot(m) > 0" class="inventaire-sans-lot">
                <span>
                  ⚠️ <strong>{{ stockSansLot(m) }} unité(s) sans lot</strong>
                  (stock total {{ m.stock }}, lots {{ m.stock - stockSansLot(m) }}). Rattachez-les à un lot avant
                  de valider le comptage : sinon le stock total sera ramené à la somme des lots.
                </span>
                <button class="btn btn-sm btn-rattacher" @click="ouvrirRattachement(m)">🔗 Rattacher à un lot</button>
              </div>
              <p v-if="lots.length === 0 && stockSansLot(m) <= 0" class="text-muted inventaire-aucun-lot">
                Aucun lot en stock pour ce produit.
              </p>
              <table v-else class="inventaire-lots">
                <thead>
                  <tr>
                    <th>Lot</th>
                    <th>Péremption</th>
                    <th>Stock actuel</th>
                    <th>Stock réel (compté)</th>
                    <th>Écart</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="l in lots" :key="l.id" :class="{ 'lot-corrige': lotCorrige(l) }">
                    <!-- N° de lot et péremption corrigeables pendant le comptage (lus sur la boîte) -->
                    <td>
                      <input
                        v-model="correctionsLots[l.id].numeroLot"
                        class="inventaire-input inventaire-lot"
                        :class="{ modifie: correctionsLots[l.id].numeroLot.trim() !== l.numeroLot }"
                        :title="`N° de lot enregistré : ${l.numeroLot}`"
                      />
                      <button
                        type="button"
                        class="text-muted lot-fournisseur btn-fournisseur"
                        title="Renseigner ou corriger le fournisseur de ce lot"
                        @click="lotFournisseur = { id: l.id, produit: `${m.nom} ${m.dosage ?? ''}`.trim(), lot: l.numeroLot, fournisseur: l.fournisseur }"
                      >
                        {{ l.fournisseur || '＋ Fournisseur' }} ✏️
                      </button>
                    </td>
                    <td>
                      <DateSaisie
                        v-model="correctionsLots[l.id].datePeremption"
                        class="inventaire-input inventaire-peremption"
                        :class="{ modifie: correctionsLots[l.id].datePeremption !== jourIso(l.datePeremption) }"
                        :title="`Péremption enregistrée : ${formatDate(l.datePeremption)}`"
                      />
                    </td>
                    <td>{{ l.quantiteRestante }}</td>
                    <td>
                      <input
                        v-model="inventaireSaisies[l.id]"
                        type="number"
                        min="0"
                        class="inventaire-input"
                        :placeholder="String(l.quantiteRestante)"
                      />
                    </td>
                    <td>
                      <span
                        class="badge"
                        :class="ecartLot(l) === 0 ? 'badge-success' : ecartLot(l) > 0 ? 'badge-warning' : 'badge-danger'"
                      >
                        {{ ecartLot(l) > 0 ? '+' : '' }}{{ ecartLot(l) }}
                      </span>
                    </td>
                    <td>
                      <button
                        class="btn btn-primary btn-sm"
                        :disabled="!lotAValider(l)"
                        @click="validerInventaireLot(l)"
                      >
                      ✅ Valider
                      </button>
                      <button
                        class="btn btn-outline btn-sm btn-retrait"
                        title="Retirer du stock (retour fournisseur, périmé, casse, perte…)"
                        @click="ouvrirRetrait(l)"
                      >
                      ↩️ Retirer
                      </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        </template>

        <!-- ── PAR FOURNISSEUR : stock restant rangé par fournisseur ── -->
        <StockParFournisseur
          v-else-if="sousOnglet === 'fournisseur'"
          :clinique-id="cliniqueId"
          :clinique-nom="cliniqueNom"
          @imprimer="imprimerZone"
        />

        <!-- ── MOUVEMENTS : récapitulatif des sorties sur une période ── -->
        <template v-else-if="vueMouvements === 'recap'">
          <div class="financier-grille">
            <div class="financier-carte">
              <div class="financier-label">Produits sortis</div>
              <div class="financier-montant">{{ recapSorties.totaux.produits }}</div>
              <div class="text-muted small-note">{{ libellePeriodeSorties() }}</div>
            </div>
            <div class="financier-carte">
              <div class="financier-label">Quantité délivrée</div>
              <div class="financier-montant">{{ recapSorties.totaux.dispense.toLocaleString('fr-FR') }}</div>
            </div>
            <div class="financier-carte">
              <div class="financier-label">Quantité retirée</div>
              <div class="financier-montant">{{ recapSorties.totaux.retire.toLocaleString('fr-FR') }}</div>
              <div class="text-muted small-note">périmés, casse, perte, retour…</div>
            </div>
            <div class="financier-carte">
              <div class="financier-label">Total sorti</div>
              <div class="financier-montant">{{ recapSorties.totaux.total.toLocaleString('fr-FR') }}</div>
              <div class="text-muted small-note">Valeur : {{ formatMontant(recapSorties.totaux.valeur) }}</div>
            </div>
          </div>
          <div v-if="recapSorties.lignes.length === 0" class="empty-state">
            Aucune sortie sur cette période.
          </div>
          <div v-if="recapSorties.lignes.length" class="note-formule">
            <span>🧮 <strong>{{ FORMULE_STOCK }}</strong></span>
            <button class="btn btn-outline btn-sm" title="Explication de chaque colonne" @click="aideRecapVisible = true">
              ❓ Comprendre le tableau
            </button>
          </div>
          <div v-if="recapSorties.lignes.length" class="table-wrap">
            <table v-data-table="'pharmacie-stocks-recap'">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Unité</th>
                  <th title="Stock juste avant la période = stock actuel − tous les mouvements enregistrés depuis">Stock début</th>
                  <th title="Entrées de stock de la période">Entrées</th>
                  <th>Délivré</th>
                  <th>Retiré</th>
                  <th title="Total sorti = Délivré + Retiré">Total sorti</th>
                  <th title="Nombre d'opérations de sortie (une délivrance peut toucher plusieurs lots)">Nb sorties</th>
                  <th title="Correctifs d'inventaire de la période — non comptés dans les sorties">Écart inventaire</th>
                  <th title="Mouvements enregistrés après la période, ou par d'autres utilisateurs si un utilisateur est choisi">Autres mouvements</th>
                  <th :title="FORMULE_STOCK">Stock actuel</th>
                  <th>Valeur (prix de vente)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in recapSorties.lignes" :key="l.medicamentId">
                  <td>
                    <strong>{{ nomProduitSortie(l) }}</strong>
                    <span v-if="l.consommable" class="badge badge-muted">Consommable</span>
                  </td>
                  <td>{{ libelleUnite(l.unite) }}</td>
                  <td>{{ l.stockDebut }}</td>
                  <td>{{ l.entrees }}</td>
                  <td>{{ l.dispense }}</td>
                  <td>{{ l.retire }}</td>
                  <td><strong>{{ l.total }}</strong></td>
                  <td>{{ l.nbSorties }}</td>
                  <td class="text-muted">{{ l.ecartInventaire > 0 ? '+' : '' }}{{ l.ecartInventaire || '—' }}</td>
                  <td class="text-muted">{{ l.autresMouvements > 0 ? '+' : '' }}{{ l.autresMouvements || '—' }}</td>
                  <td><strong>{{ l.stockActuel }}</strong></td>
                  <td>{{ formatMontant(l.valeur) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td><strong>TOTAL ({{ recapSorties.totaux.produits }} produit(s))</strong></td>
                  <td></td>
                  <td></td>
                  <td><strong>{{ recapSorties.totaux.entrees }}</strong></td>
                  <td><strong>{{ recapSorties.totaux.dispense }}</strong></td>
                  <td><strong>{{ recapSorties.totaux.retire }}</strong></td>
                  <td><strong>{{ recapSorties.totaux.total }}</strong></td>
                  <td></td>
                  <td class="text-muted">{{ recapSorties.totaux.ecartInventaire > 0 ? '+' : '' }}{{ recapSorties.totaux.ecartInventaire || '—' }}</td>
                  <td></td>
                  <td></td>
                  <td><strong>{{ formatMontant(recapSorties.totaux.valeur) }}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </template>

        <!-- ── MOUVEMENTS : entrées de stock / ajustements ── -->
        <template v-else-if="vueMouvements === 'entrees' || vueMouvements === 'ajustements'">
          <div class="financier-grille">
            <template v-if="vueMouvements === 'entrees'">
              <div class="financier-carte">
                <div class="financier-label">Entrées de stock</div>
                <div class="financier-montant">{{ mvtStock.totaux.operations }}</div>
                <div class="text-muted small-note">{{ libellePeriodeMvt() }}</div>
              </div>
              <div class="financier-carte">
                <div class="financier-label">Produits concernés</div>
                <div class="financier-montant">{{ mvtStock.totaux.produits }}</div>
              </div>
              <div class="financier-carte">
                <div class="financier-label">Quantité entrée</div>
                <div class="financier-montant">+{{ mvtStock.totaux.quantite.toLocaleString('fr-FR') }}</div>
              </div>
              <div class="financier-carte">
                <div class="financier-label">Valeur d'achat</div>
                <div class="financier-montant">{{ formatMontant(mvtStock.totaux.valeur) }}</div>
                <div class="text-muted small-note">lots avec prix d'achat</div>
              </div>
            </template>
            <template v-else>
              <div class="financier-carte">
                <div class="financier-label">Ajustements</div>
                <div class="financier-montant">{{ mvtStock.totaux.operations }}</div>
                <div class="text-muted small-note">{{ libellePeriodeMvt() }}</div>
              </div>
              <div class="financier-carte">
                <div class="financier-label">Ajustements positifs (+)</div>
                <div class="financier-montant ajust-plus">+{{ mvtStock.totaux.quantitePlus.toLocaleString('fr-FR') }}</div>
                <div class="text-muted small-note">{{ mvtStock.totaux.nbPlus }} opération(s)</div>
              </div>
              <div class="financier-carte">
                <div class="financier-label">Ajustements négatifs (−)</div>
                <div class="financier-montant ajust-moins">{{ mvtStock.totaux.quantiteMoins.toLocaleString('fr-FR') }}</div>
                <div class="text-muted small-note">{{ mvtStock.totaux.nbMoins }} opération(s)</div>
              </div>
              <div class="financier-carte">
                <div class="financier-label">Solde net</div>
                <div class="financier-montant" :class="mvtStock.totaux.quantite < 0 ? 'ajust-moins' : 'ajust-plus'">
                  {{ mvtStock.totaux.quantite > 0 ? '+' : '' }}{{ mvtStock.totaux.quantite.toLocaleString('fr-FR') }}
                </div>
                <div class="text-muted small-note">Valeur : {{ formatMontant(mvtStock.totaux.valeur) }}</div>
              </div>
            </template>
          </div>
          <div v-if="mvtStock.lignes.length === 0" class="empty-state">
            {{ vueMouvements === 'entrees' ? 'Aucune entrée de stock' : 'Aucun ajustement' }} sur cette période.
          </div>
          <div v-else class="table-wrap">
            <table v-data-table="vueMouvements === 'entrees' ? 'pharmacie-mvt-entrees' : 'pharmacie-mvt-ajustements'">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Produit</th>
                  <th>Lot</th>
                  <th v-if="vueMouvements === 'entrees'">Péremption</th>
                  <th v-if="vueMouvements === 'entrees'">Fournisseur</th>
                  <th v-if="vueMouvements === 'ajustements'">Sens</th>
                  <th>{{ vueMouvements === 'entrees' ? 'Quantité entrée' : 'Quantité' }}</th>
                  <th v-if="vueMouvements === 'ajustements'">Stock avant → après</th>
                  <th>{{ vueMouvements === 'entrees' ? 'Origine' : 'Nature' }}</th>
                  <th>Valeur</th>
                  <th>Par</th>
                  <th>Commentaire</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in mvtStock.lignes" :key="l.id">
                  <td style="white-space: nowrap">{{ formatDateHeure(l.date) }}</td>
                  <td><strong>{{ l.produit }}</strong></td>
                  <td>{{ l.lot }}</td>
                  <td v-if="vueMouvements === 'entrees'">{{ l.peremption ? formatDate(l.peremption) : '—' }}</td>
                  <td v-if="vueMouvements === 'entrees'">{{ l.fournisseur || '—' }}</td>
                  <td v-if="vueMouvements === 'ajustements'">
                    <span class="badge" :class="l.quantite > 0 ? 'badge-success' : 'badge-danger'">
                      {{ l.quantite > 0 ? '+ Positif' : '− Négatif' }}
                    </span>
                  </td>
                  <td>
                    <strong :class="l.quantite > 0 ? 'ajust-plus' : 'ajust-moins'">{{ l.quantite > 0 ? '+' : '' }}{{ l.quantite }}</strong>
                  </td>
                  <td v-if="vueMouvements === 'ajustements'" class="text-muted">
                    {{ l.stockAvant != null && l.stockApres != null ? `${l.stockAvant} → ${l.stockApres}` : '—' }}
                  </td>
                  <td>
                    <span
                      class="badge"
                      :class="l.type === 'ENTREE' ? (l.origine === 'Entrée de stock' ? 'badge-success' : 'badge-warning') : l.type === 'RETRAIT' ? 'badge-danger' : 'badge-muted'"
                    >
                      {{ l.origine }}
                    </span>
                  </td>
                  <td>{{ formatMontant(l.valeur) }}</td>
                  <td>{{ l.par }}</td>
                  <td class="text-muted">{{ l.commentaire && l.commentaire !== l.origine ? l.commentaire : '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- ── MOUVEMENTS : historique par médicament ── -->
        <template v-else>
          <div v-if="mouvements.length === 0" class="empty-state">
            {{ mouvementMedId ? 'Aucun mouvement de ce produit sur cette période.' : 'Choisissez un médicament pour voir ses mouvements.' }}
          </div>
          <div v-else class="table-wrap">
            <table v-data-table="'pharmacie-stocks-mouvements'">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Quantité</th>
                  <th>Lot / référence</th>
                  <th>Commentaire</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="mv in mouvements" :key="mv.id">
                  <td>{{ formatDate(mv.createdAt) }} {{ new Date(mv.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) }}</td>
                  <td>
                    <span
                      class="badge"
                      :class="mv.type === 'ENTREE' ? 'badge-success' : mv.type === 'SORTIE' ? 'badge-warning' : mv.type === 'RETRAIT' ? 'badge-danger' : 'badge-muted'"
                    >
                      {{ LIBELLES_TYPE_MVT[mv.type] ?? mv.type }}
                    </span>
                  </td>
                  <td>{{ mv.quantite > 0 ? '+' : '' }}{{ mv.quantite }}</td>
                  <td>{{ mv.reference || mv.lot?.numeroLot || '—' }}</td>
                  <td class="text-muted">{{ mv.commentaire || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>

      <!-- ============ POINTS FINANCIERS ============ -->
      <section v-if="onglet === 'financier'" class="card">
        <div class="card-header">
          <h2>💰 Points financiers de la pharmacie</h2>
        </div>
        <div class="toolbar">
          <div class="champ-filtre">
            <span class="champ-libelle">Date début</span>
            <DateSaisie
              v-model="financierDebut"
              class="search-input"
              style="max-width: 160px"
              title="Vide = sans début"
              @change="chargerFinancier"
            />
          </div>
          <div class="champ-filtre">
            <span class="champ-libelle">Date fin</span>
            <DateSaisie
              v-model="financierFin"
              class="search-input"
              style="max-width: 160px"
              title="Vide = sans fin"
              @change="chargerFinancier"
            />
          </div>
          <FiltresHeureUtilisateur
            v-model:heure-debut="financierHeureDebut"
            v-model:heure-fin="financierHeureFin"
            :avec-utilisateur="false"
            :meme-jour="!!financierDebut && financierDebut === financierFin"
            @change="chargerFinancier"
          />
          <button class="btn btn-outline btn-sm" @click="chargerFinancier">🔄 Actualiser</button>
        </div>

        <div class="financier-grille">
          <div class="financier-carte financier-cliquable" title="Cliquer pour le détail" @click="ouvrirDetailFinancier('recus')">
            <div class="financier-label">📥 Médicaments reçus 👁️</div>
            <div class="financier-montant">{{ formatMontant(financier.recus) }}</div>
            <div class="financier-note">Entrées valorisées au prix d'achat sur la période</div>
          </div>
          <div class="financier-carte financier-cliquable" title="Cliquer pour le détail" @click="ouvrirDetailFinancier('vendus')">
            <div class="financier-label">📤 Médicaments vendus 👁️</div>
            <div class="financier-montant">{{ formatMontant(financier.vendus) }}</div>
            <div class="financier-note">Dispensations encaissées sur la période</div>
          </div>
          <div class="financier-carte financier-cliquable" title="Cliquer pour le détail" @click="ouvrirDetailFinancier('perdus')">
            <div class="financier-label">🗑️ Médicaments perdus 👁️</div>
            <div class="financier-montant">{{ formatMontant(financier.perdus) }}</div>
            <div class="financier-note">Périmés, pertes, casses… sur la période</div>
          </div>
          <div class="financier-carte financier-cliquable" title="Cliquer pour le détail" @click="ouvrirDetailFinancier('correctifs')">
            <div class="financier-label">🧮 Correctif d'inventaire 👁️</div>
            <div class="financier-montant" :class="financier.correctifs < 0 ? 'financier-negatif' : ''">
              {{ financier.correctifs > 0 ? '+' : '' }}{{ formatMontant(financier.correctifs) }}
            </div>
            <div class="financier-note">Écarts (±) des inventaires validés sur la période</div>
          </div>
          <div class="financier-carte financier-carte-total financier-cliquable" title="Cliquer pour le détail" @click="ouvrirDetailFinancier('restants')">
            <div class="financier-label">📦 Médicaments restants 👁️</div>
            <div class="financier-montant">{{ formatMontant(financier.restants) }}</div>
            <div class="financier-note">Valeur du stock actuel (lots en stock)</div>
          </div>
        </div>

        <h3 class="section-title">Rapport des retraits (périmés, pertes, casses…)</h3>
        <div class="toolbar" style="margin-bottom: 8px">
          <span class="text-muted" style="font-size: 12.5px">
            Actualisation automatique toutes les 30 secondes ·
          </span>
          <button class="btn btn-outline btn-sm" @click="exporterRetraitsExcel">📥 Excel</button>
          <button class="btn btn-outline btn-sm" @click="imprimerRetraitsPdf">🖨️ PDF</button>
        </div>
        <div v-if="retraits.length === 0" class="empty-state">
          Aucun retrait sur la période.
        </div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-9'">
            <thead>
              <tr>
                <th>Date</th>
                <th>Médicament</th>
                <th>Motif</th>
                <th>Quantité</th>
                <th>Lot</th>
                <th>Par</th>
                <th>Commentaire</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in retraits" :key="r.id">
                <td>{{ formatDateHeure(r.createdAt) }}</td>
                <td><strong>{{ r.medicament?.nom }}</strong> <span class="text-muted">{{ r.medicament?.dosage }}</span></td>
                <td><span class="badge badge-danger">{{ r.reference || 'Retrait' }}</span></td>
                <td>{{ r.quantite }}</td>
                <td>{{ r.lot?.numeroLot || '—' }}</td>
                <td>
                  <span v-if="r.utilisateur" class="text-muted">
                    {{ r.utilisateur.personnel?.nom }} {{ r.utilisateur.personnel?.prenom }}
                  </span>
                  <span v-else class="text-muted">Système</span>
                </td>
                <td class="text-muted">{{ r.commentaire || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ============ RAPPORT : ORDONNANCES EXTERNES ============ -->
      <section v-if="onglet === 'externes'" class="card">
        <div class="card-header">
          <h2>📄 Rapport des ordonnances externes</h2>
          <button class="btn btn-primary btn-sm" @click="ouvrirOrdoExterne">＋ Saisir ordonnance externe</button>
        </div>
        <div class="toolbar toolbar-filtres">
          <div class="champ-filtre">
            <span class="champ-libelle">Date début</span>
            <DateSaisie v-model="externesDebut" class="search-input" style="max-width: 160px" title="Vide = aujourd'hui" @change="chargerRapportExternes" />
          </div>
          <div class="champ-filtre">
            <span class="champ-libelle">Date fin</span>
            <DateSaisie v-model="externesFin" class="search-input" style="max-width: 160px" title="Vide = aujourd'hui" @change="chargerRapportExternes" />
          </div>
          <label class="champ-filtre">
            <span class="champ-libelle">Heure début</span>
            <input v-model="externesHeureDebut" type="time" class="search-input" style="max-width: 110px" title="Vide = 00:00" @change="chargerRapportExternes" />
          </label>
          <label class="champ-filtre">
            <span class="champ-libelle">Heure fin</span>
            <input v-model="externesHeureFin" type="time" class="search-input" style="max-width: 110px" title="Vide = 23:59" @change="chargerRapportExternes" />
          </label>
          <label class="champ-filtre">
            <span class="champ-libelle">Utilisateur</span>
            <select v-model="externesUtilisateurId" class="search-input" style="max-width: 200px" title="Utilisateur qui a encaissé" @change="chargerRapportExternes">
              <option value="">Tous les utilisateurs</option>
              <option v-for="u in externesVendeurs" :key="u.id" :value="String(u.id)">{{ u.nom }}</option>
            </select>
          </label>
          <button v-if="externesHeureDebut || externesHeureFin || externesUtilisateurId" class="btn btn-outline btn-sm" title="Effacer heure et utilisateur" @click="effacerFiltresExternes">✖ Effacer</button>
          <button class="btn btn-outline btn-sm" @click="chargerRapportExternes">🔄 Actualiser</button>
          <button class="btn btn-outline btn-sm" :disabled="!rapportExternes.lignes.length" @click="exporterExternesExcel">📥 Excel</button>
          <button class="btn btn-outline btn-sm" :disabled="!rapportExternes.lignes.length" @click="imprimerExternesPdf">🖨️ PDF</button>
        </div>

        <div class="financier-grille">
          <div class="financier-carte">
            <div class="financier-label">🧾 Ordonnances servies</div>
            <div class="financier-montant">{{ rapportExternes.totaux.nombre }}</div>
            <div class="financier-note">
              {{ rapportExternes.totaux.avecAssurance }} avec assurance · {{ rapportExternes.totaux.sansAssurance }} sans assurance
            </div>
          </div>
          <div class="financier-carte">
            <div class="financier-label">💊 Montant des médicaments</div>
            <div class="financier-montant">{{ formatMontant(rapportExternes.totaux.montantTotal) }}</div>
            <div class="financier-note">Total facturé sur la période</div>
          </div>
          <div class="financier-carte">
            <div class="financier-label">🛡️ Part assurances</div>
            <div class="financier-montant">{{ formatMontant(rapportExternes.totaux.montantAssurance) }}</div>
            <div class="financier-note">À recouvrer auprès des assurances</div>
          </div>
          <div class="financier-carte">
            <div class="financier-label">💵 Encaissé</div>
            <div class="financier-montant">{{ formatMontant(rapportExternes.totaux.montantEncaisse) }}</div>
            <div class="financier-note">
              Crédits non réglés : {{ formatMontant(rapportExternes.totaux.resteCredits) }}
            </div>
          </div>
        </div>

        <div v-if="rapportExternes.lignes.length === 0" class="empty-state">
          Aucune ordonnance externe sur la période.
        </div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-10'">
            <thead>
              <tr>
                <th>N°</th>
                <th>Date</th>
                <th>Patient / client</th>
                <th>Prescripteur</th>
                <th>Médicaments</th>
                <th>Total</th>
                <th>Assurance</th>
                <th>Règlement</th>
                <th>Par</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="o in rapportExternes.lignes" :key="o.id" :class="{ 'ligne-annulee': o.statutPaiement === 'ANNULE' }">
                <td><strong>{{ o.numero }}</strong></td>
                <td>{{ formatDateHeure(o.createdAt) }}</td>
                <td>
                  <strong>{{ o.client }}</strong>
                  <span v-if="o.patient" class="text-muted"> ({{ o.patient.code }})</span>
                  <div>
                    <span class="badge" :class="o.avecAssurance ? 'badge-success' : 'badge-muted'">
                      {{ o.avecAssurance ? 'Avec assurance' : 'Sans assurance' }}
                    </span>
                  </div>
                </td>
                <td>
                  {{ o.prescripteur || '—' }}
                  <div v-if="o.etablissement" class="text-muted">{{ o.etablissement }}</div>
                </td>
                <td class="ext-meds">
                  <div v-for="(m, i) in o.medicaments" :key="i">{{ m.nom }} × {{ m.quantite }}</div>
                </td>
                <td><strong>{{ o.montantTotal.toLocaleString('fr-FR') }} F</strong></td>
                <td>
                  <template v-if="o.montantAssurance > 0">
                    {{ o.assurance }} ({{ o.tauxAssurance }} %)
                    <div class="part-assurance">− {{ o.montantAssurance.toLocaleString('fr-FR') }} F</div>
                  </template>
                  <span v-else class="text-muted">—</span>
                </td>
                <td>
                  <span v-if="o.statutPaiement === 'ANNULE'" class="badge badge-danger">Annulé</span>
                  <span v-else-if="o.type === 'CREDIT'" class="badge badge-warning">{{ o.regleLe ? 'Crédit réglé' : 'Crédit' }}</span>
                  <span v-else-if="o.type === 'CAS_SOCIAL'" class="badge badge-muted">Cas social</span>
                  <span v-else>{{ labelMode(o.modePaiement) }}</span>
                  <div class="text-muted">{{ o.numeroRecu || '' }}</div>
                </td>
                <td class="text-muted">{{ o.par }}</td>
                <td>
                  <button v-if="o.paiementId" class="btn btn-outline btn-sm" @click="imprimerRecuPharmacie(o.paiementId)">🖨️ Reçu</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>

    <!-- Modale : saisie d'une ordonnance externe -->
    <div v-if="ordoExtVisible" class="modal-backdrop">
      <div class="modal modal-lg ordo-ext-modal">
        <h2>📄 Ordonnance externe</h2>
        <p class="text-muted small-note">
          Ordonnance prescrite dans un autre établissement. Le stock diminue à la validation.
        </p>

        <!-- 1. Avec ou sans assurance -->
        <div class="ext-choix">
          <button
            type="button"
            class="ext-choix-btn"
            :class="{ actif: ordoExt.avecAssurance }"
            @click="choisirModeExterne(true)"
          >
            🛡️ Avec assurance
            <small>Patient enregistré et rattaché à son assurance</small>
          </button>
          <button
            type="button"
            class="ext-choix-btn"
            :class="{ actif: !ordoExt.avecAssurance }"
            @click="choisirModeExterne(false)"
          >
            🛒 Sans assurance
            <small>Comptant (client de passage), crédit ou cas social</small>
          </button>
        </div>

        <!-- 2a. Patient : assuré, ou identifié sans assurance (crédit / cas social) -->
        <template v-if="ordoExt.avecAssurance || ordoExt.identifier">
          <h3 class="section-title">
            Patient
            <span v-if="!ordoExt.avecAssurance" class="text-muted small-note">(obligatoire pour crédit ou cas social)</span>
          </h3>
          <div v-if="ordoExt.patient" class="ext-patient-choisi">
            <div>
              <strong>{{ ordoExt.patient.nom }} {{ ordoExt.patient.prenom }}</strong>
              <span class="text-muted"> ({{ ordoExt.patient.code }})</span>
              <span v-if="ordoExt.patient.telephone" class="text-muted"> · 📞 {{ ordoExt.patient.telephone }}</span>
            </div>
            <button type="button" class="btn btn-outline btn-sm" @click="ordoExt.patient = null">Changer</button>
          </div>
          <template v-else-if="!ordoExt.nouveau">
            <div class="toolbar">
              <input
                v-model="ordoExtRecherche"
                class="search-input"
                type="text"
                placeholder="Nom et prénoms, code patient ou téléphone…"
                @input="rechercherPatientExterne"
              />
              <button type="button" class="btn btn-outline btn-sm" @click="nouveauPatientExterne">＋ Nouveau patient</button>
            </div>
            <ul v-if="ordoExtPatients.length" class="resultats ext-resultats">
              <li v-for="p in ordoExtPatients" :key="p.id" class="ext-resultat" @click="choisirPatientExterne(p)">
                <strong>{{ p.nom }} {{ p.prenom }}</strong>
                <span>code {{ p.code }}<template v-if="p.telephone"> · 📞 {{ p.telephone }}</template></span>
                <span v-if="p.assurance" class="badge badge-success">🛡️ {{ p.assurance.assurance }} — {{ p.assurance.taux }} %</span>
                <span v-else class="badge badge-muted">Sans assurance active</span>
              </li>
            </ul>
            <p v-else-if="ordoExtRecherche.trim().length >= 2 && !ordoExtRechercheEnCours" class="text-muted small-note">
              Aucun patient trouvé. Cliquez sur « ＋ Nouveau patient ».
            </p>
          </template>
          <template v-else>
            <div class="form-row">
              <div class="field">
                <label>Nom <span class="requis">*</span></label>
                <input v-model.trim="ordoExt.nouveauPatient.nom" />
              </div>
              <div class="field">
                <label>Prénoms <span class="requis">*</span></label>
                <input v-model.trim="ordoExt.nouveauPatient.prenom" />
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Sexe</label>
                <select v-model="ordoExt.nouveauPatient.sexe">
                  <option value="">—</option>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                </select>
              </div>
              <div class="field">
                <label>Téléphone</label>
                <input v-model.trim="ordoExt.nouveauPatient.telephone" type="tel" />
              </div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" @click="ordoExt.nouveau = false">← Rechercher un patient existant</button>
          </template>
          <template v-if="!ordoExt.avecAssurance">
            <p v-if="ordoExt.patient?.assurance" class="text-muted small-note">
              ℹ️ Vente sans assurance : prix plein, l'assurance du patient n'est pas utilisée.
            </p>
            <button type="button" class="btn btn-outline btn-sm" @click="annulerIdentificationExterne">
              ✖ Pas de patient (client de passage)
            </button>
          </template>
        </template>

        <template v-if="ordoExt.avecAssurance">
          <!-- Assurance : celle du patient, sinon à rattacher -->
          <div v-if="ordoExt.patient?.assurance" class="assurance-pharma">
            🛡️ <strong>{{ ordoExt.patient.assurance.assurance }}</strong> — {{ ordoExt.patient.assurance.formule }}
            <span v-if="ordoExt.patient.assurance.numeroAssure"> · N° assuré {{ ordoExt.patient.assurance.numeroAssure }}</span>
            · médicaments couverts à <strong>{{ ordoExt.patient.assurance.taux }} %</strong>
          </div>
          <template v-else-if="ordoExt.patient || ordoExt.nouveau">
            <h3 class="section-title">Assurance du patient</h3>
            <div class="form-row">
              <div class="field">
                <label>Assurance <span class="requis">*</span></label>
                <select v-model="ordoExt.assuranceId" @change="ordoExt.formuleId = null">
                  <option :value="null">— Choisir —</option>
                  <option v-for="a in assurancesActives" :key="a.id" :value="a.id">{{ a.libelle }}</option>
                </select>
              </div>
              <div class="field">
                <label>Formule <span class="requis">*</span></label>
                <select v-model="ordoExt.formuleId" :disabled="!ordoExt.assuranceId">
                  <option :value="null">— Choisir —</option>
                  <option v-for="f in formulesExterne" :key="f.id" :value="f.id">
                    {{ f.libelle }} ({{ f.tauxPharmacie ?? 0 }} % médicaments)
                  </option>
                </select>
              </div>
              <div class="field">
                <label>N° assuré</label>
                <input v-model.trim="ordoExt.numeroAssure" />
              </div>
            </div>
          </template>
        </template>

        <!-- 2b. Client sans assurance (client de passage) -->
        <template v-if="!ordoExt.avecAssurance && !ordoExt.identifier">
          <div class="field">
            <label>Nom du client <span class="text-muted">(facultatif, imprimé sur le reçu)</span></label>
            <input v-model.trim="ordoExt.clientNom" placeholder="Client de passage" />
          </div>
          <button type="button" class="btn btn-outline btn-sm" @click="ordoExt.identifier = true">
            👤 Identifier le patient (pour un crédit ou un cas social)
          </button>
        </template>

        <!-- 3. Origine de l'ordonnance -->
        <h3 class="section-title">Ordonnance</h3>
        <div class="form-row">
          <div class="field">
            <label>Médecin prescripteur</label>
            <input v-model.trim="ordoExt.prescripteur" placeholder="Dr …" />
          </div>
          <div class="field">
            <label>Établissement</label>
            <input v-model.trim="ordoExt.etablissement" placeholder="CHU, clinique…" />
          </div>
          <div class="field">
            <label>Date de l'ordonnance</label>
            <DateSaisie v-model="ordoExt.dateOrdonnance" :max="dateDuJour()" title="Date écrite sur l'ordonnance (date du jour par défaut)" />
          </div>
        </div>

        <!-- 4. Médicaments -->
        <h3 class="section-title">Médicaments</h3>
        <div class="ext-ajout">
          <div class="field ext-ajout-med">
            <label>Médicament <span class="requis">*</span></label>
            <SelectSearch v-model="ordoExtMedId" :options="optionsMedicamentsExterne" placeholder="Choisir un médicament…" />
          </div>
          <div class="field ext-ajout-qte">
            <label>Quantité <span class="requis">*</span></label>
            <input v-model.number="ordoExtQte" type="number" min="1" class="qte-input" placeholder="Qté" @keyup.enter="ajouterLigneExterne" />
          </div>
          <button type="button" class="btn btn-outline btn-sm" @click="ajouterLigneExterne">＋ Ajouter</button>
        </div>
        <div v-if="ordoExt.lignes.length === 0" class="text-muted small-note">Aucun médicament ajouté.</div>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr><th>Médicament</th><th>Stock</th><th>Prix unitaire</th><th>Qté</th><th>Montant</th><th></th></tr>
            </thead>
            <tbody>
              <tr v-for="(l, i) in ordoExt.lignes" :key="l.medicamentId">
                <td><strong>{{ l.nom }}</strong></td>
                <td><span class="badge badge-success">{{ l.stock }}</span></td>
                <td>
                  <span v-if="l.consommable" class="text-muted">Consommable</span>
                  <span v-else>{{ l.prixVente.toLocaleString('fr-FR') }} F / {{ l.uniteVente === 'PLAQUE' ? 'plaque' : 'boîte' }}</span>
                </td>
                <td style="width: 110px">
                  <input
                    v-model.number="l.quantite"
                    type="number"
                    min="1"
                    :max="l.stock"
                    class="qte-input"
                    :class="{ 'qte-erreur': l.quantite > l.stock }"
                  />
                  <small v-if="l.quantite > l.stock" class="qte-message">Stock : {{ l.stock }}</small>
                </td>
                <td><strong>{{ montantLigneExterne(l).toLocaleString('fr-FR') }} F</strong></td>
                <td><button type="button" class="btn btn-outline btn-sm" title="Retirer" @click="ordoExt.lignes.splice(i, 1)">✕</button></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 5. Facture -->
        <div class="recap">
          <div class="recap-item">
            <span>Total des médicaments</span>
            <strong>{{ totalExterne.toLocaleString('fr-FR') }} FCFA</strong>
          </div>
          <div v-if="partAssuranceExterne > 0" class="recap-item">
            <span>Part assurance ({{ tauxExterne }} %)</span>
            <strong class="part-assurance">− {{ partAssuranceExterne.toLocaleString('fr-FR') }} FCFA</strong>
          </div>
          <div v-if="partAssuranceExterne > 0" class="recap-item">
            <span>Reste à payer par le patient</span>
            <strong>{{ (totalExterne - partAssuranceExterne).toLocaleString('fr-FR') }} FCFA</strong>
          </div>
        </div>

        <div class="modal-actions ext-actions">
          <button type="button" class="btn btn-outline" :disabled="ordoExtEnCours" @click="ordoExtVisible = false">✖ Annuler</button>
          <select v-model="ordoExt.modePaiement" class="mode-select">
            <option value="ESPECES">💵 Espèces</option>
            <option value="MOBILE_MONEY">📱 Mobile Money</option>
            <option value="CARTE">💳 Carte bancaire</option>
          </select>
          <button type="button" class="btn btn-outline btn-credit" :disabled="ordoExtEnCours" @click="validerOrdoExterneSansPaiement('CREDIT')">🎫 Crédit</button>
          <button type="button" class="btn btn-outline btn-cas-social" :disabled="ordoExtEnCours" @click="validerOrdoExterneSansPaiement('CAS_SOCIAL')">🤝 Cas social</button>
          <button type="button" class="btn btn-primary" :disabled="ordoExtEnCours" @click="validerOrdoExterne()">
            {{ ordoExtEnCours ? 'Validation…' : '✅ Valider & encaisser' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modale : retrait d'un lot -->
    <div v-if="retraitVisible" class="modal-backdrop">
      <div class="modal">
        <h2>↩️ Retirer du stock — {{ retraitCible?.medicament?.nom }} (lot {{ retraitCible?.numeroLot }})</h2>
        <p class="text-muted small-note">
          Stock actuel du lot : <strong>{{ retraitCible?.quantiteRestante }}</strong> unité(s).
          Le retrait est tracé (utilisateur, motif) et ressort dans les points financiers.
        </p>
        <p v-if="retraitError" class="alert alert-error">{{ retraitError }}</p>
        <div class="field">
          <label>Quantité à retirer <span class="requis">*</span></label>
          <input v-model.number="retraitForm.quantite" type="number" min="1" :max="retraitCible?.quantiteRestante" />
        </div>
        <div class="field">
          <label>Motif <span class="requis">*</span></label>
          <select v-model="retraitForm.motif">
            <option value="">— Choisir —</option>
            <option value="RETOUR_FOURNISSEUR">Retour fournisseur</option>
            <option value="PERIME">Périmé</option>
            <option value="CASSE">Casse</option>
            <option value="PERTE">Perte</option>
            <option value="AUTRE">Autre</option>
          </select>
        </div>
        <div class="field">
          <label>Commentaire</label>
          <input v-model.trim="retraitForm.commentaire" placeholder="Ex : boîte abîmée…" />
        </div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="retraitVisible = false">✖ Annuler</button>
          <button class="btn btn-danger" :disabled="retraitEnCours" @click="confirmerRetrait">
            {{ retraitEnCours ? 'Retrait…' : '↩️ Retirer' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modale : stock bas -->
    <div v-if="stockBasVisible" class="modal-backdrop">
      <div class="modal modal-lg">
        <h2>⚠️ Médicaments sous le seuil ({{ alertes.stockBas.length }})</h2>
        <div v-if="alertes.stockBas.length === 0" class="empty-state">
          Aucun médicament sous le seuil. ✅
        </div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-12'">
            <thead>
              <tr>
                <th>Médicament</th>
                <th>Stock</th>
                <th>Seuil</th>
                <th>État</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in alertes.stockBas" :key="m.id">
                <td><strong>{{ m.nom }}</strong> <span class="text-muted">{{ m.dosage }}</span></td>
                <td>{{ m.stock }}</td>
                <td>{{ m.seuilAlerte ?? '—' }}</td>
                <td>
                  <span class="badge" :class="m.stock <= 0 ? 'badge-danger' : 'badge-warning'">
                    {{ m.stock <= 0 ? 'Rupture' : 'Sous stock' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="stockBasVisible = false">✖ Fermer</button>
          <button class="btn btn-primary" @click="imprimerStockBasPdf">🖨️ PDF</button>
        </div>
      </div>
    </div>

    <!-- Modale : détail d'un bloc financier -->
    <div v-if="detailFinancierVisible" class="modal-backdrop">
      <div class="modal modal-lg">
        <h2>{{ detailFinancierTitre }}</h2>
        <p v-if="detailFinancierPeriode" class="text-muted small-note">{{ detailFinancierPeriode }}</p>
        <div v-if="detailFinancierChargement" class="empty-state chargement">Chargement…</div>
        <div v-else-if="detailFinancierListe.length === 0" class="empty-state">
          Aucune ligne sur la période.
        </div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-13'">
            <thead>
              <tr>
                <th v-for="c in detailFinancierColonnes" :key="c">{{ c }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(l, i) in detailFinancierListe" :key="i">
                <td v-for="c in detailFinancierChamps" :key="c">
                  <template v-if="c === 'montant'">
                    <strong :class="Number(l[c]) < 0 ? 'financier-negatif' : ''">
                      {{ formatMontant(l[c]) }}
                    </strong>
                  </template>
                  <template v-else-if="c === 'ecart'">
                    <strong :class="Number(l[c]) < 0 ? 'financier-negatif' : ''">
                      {{ l[c] > 0 ? '+' : '' }}{{ l[c] }}
                    </strong>
                  </template>
                  <template v-else>{{ l[c] ?? '—' }}</template>
                </td>
              </tr>
            </tbody>
            <tfoot v-if="detailFinancierListe.length > 0">
              <tr>
                <td class="financier-total-lib">TOTAL</td>
                <td
                  v-for="c in detailFinancierChamps.slice(1)"
                  :key="c"
                  :class="c === 'montant' && detailFinancierTotal < 0 ? 'financier-negatif' : ''"
                >
                  <template v-if="CHAMPS_NUMERIQUES.includes(c)">
                    <strong>{{ formatCelluleSomme(detailFinancierSums[c], c) }}</strong>
                  </template>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="detailFinancierVisible = false">✖ Fermer</button>
          <button class="btn btn-outline" @click="exporterDetailExcel">📥 Excel</button>
          <button class="btn btn-primary" @click="imprimerDetailPdf">🖨️ PDF</button>
        </div>
      </div>
    </div>

    <!-- Modale : fournisseur d'un lot (depuis l'inventaire) -->
    <ModaleFournisseurLot
      v-if="lotFournisseur"
      :clinique-id="cliniqueId"
      :lots="[lotFournisseur]"
      @fermer="lotFournisseur = null"
      @enregistre="apresFournisseurLot"
    />

    <!-- Modale : fiche d'inventaire (récapitulatif imprimable A4) -->
    <div v-if="ficheInvVisible" class="modal-backdrop">
      <div class="modal modal-lg fiche-inv-modal">
        <h2>🖨️ Fiche d'inventaire</h2>
        <div class="toolbar">
          <div class="champ-filtre">
            <span class="champ-libelle">Date début</span>
            <DateSaisie v-model="ficheInvDebut" class="search-input" @change="chargerFicheInventaire" />
          </div>
          <div class="champ-filtre">
            <span class="champ-libelle">Date fin</span>
            <DateSaisie v-model="ficheInvFin" class="search-input" @change="chargerFicheInventaire" />
          </div>
          <div class="champ-filtre">
            <span class="champ-libelle">Fournisseur</span>
            <select v-model="ficheInvFournisseur">
              <option value="">Tous les fournisseurs</option>
              <option v-for="f in ficheInvFournisseurs" :key="f" :value="f">{{ f }}</option>
            </select>
          </div>
          <button class="btn btn-outline btn-sm" @click="chargerFicheInventaire">🔄 Actualiser</button>
        </div>
        <div v-if="ficheInvChargement" class="empty-state">Chargement…</div>
        <div v-else-if="ficheInvAffichee.lignes.length === 0" class="empty-state">
          Aucun lot compté sur cette période. Validez d'abord l'inventaire, puis revenez ici.
        </div>
        <template v-else>
          <div class="fiche-inv-resume">
            <span><strong>{{ ficheInvAffichee.resume.lotsComptes }}</strong> lot(s) compté(s)</span>
            <span><strong>{{ ficheInvAffichee.resume.lotsConformes }}</strong> conforme(s)</span>
            <span><strong>{{ ficheInvAffichee.resume.lotsAvecEcart }}</strong> avec écart</span>
            <span>Manquants : <strong>{{ ficheInvAffichee.resume.manquants }}</strong></span>
            <span>Excédents : <strong>+{{ ficheInvAffichee.resume.excedents }}</strong></span>
            <span>Valeur des écarts : <strong>{{ ficheInvAffichee.resume.valeurEcarts.toLocaleString('fr-FR') }} F</strong></span>
          </div>
          <div class="table-wrap fiche-inv-table">
            <table v-data-table="'PharmacieView-14'">
              <thead>
                <tr>
                  <th>Médicament</th><th>Lot</th><th>Fournisseur</th><th>Péremption</th><th>Stock théorique</th>
                  <th>Stock compté</th><th>Écart</th><th>Valeur de l'écart</th><th>Compté par</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in ficheInvAffichee.lignes" :key="l.id">
                  <td><strong>{{ l.medicament }}</strong></td>
                  <td>{{ l.lot }}</td>
                  <td>{{ l.fournisseur || '—' }}</td>
                  <td>{{ l.peremption ? formatDate(l.peremption) : '—' }}</td>
                  <td>{{ l.stockAvant ?? '—' }}</td>
                  <td>{{ l.stockApres ?? '—' }}</td>
                  <td>
                    <span class="badge" :class="l.ecart === 0 ? 'badge-success' : l.ecart > 0 ? 'badge-warning' : 'badge-danger'">
                      {{ l.ecart > 0 ? '+' : '' }}{{ l.ecart }}
                    </span>
                  </td>
                  <td>{{ l.valeurEcart.toLocaleString('fr-FR') }} F</td>
                  <td>{{ l.par }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="ficheInvVisible = false">✖ Fermer</button>
          <button class="btn btn-primary" :disabled="ficheInvAffichee.lignes.length === 0" @click="imprimerFicheInventaire">
            🖨️ Imprimer (A4)
          </button>
        </div>
      </div>
    </div>

    <!-- Zone d'impression : fiche d'inventaire (A4) -->
    <div v-if="printZone?.type === 'inventaire'" id="pharma-fin-print">
      <div class="pharma-fin-a4">
        <h2 class="pharma-fin-clinique">{{ cliniqueNom }}</h2>
        <h2>FICHE D'INVENTAIRE — PHARMACIE</h2>
        <p class="pharma-fin-periode">{{ printZone.periode }}</p>
        <table class="fiche-inv-resume-print">
          <tbody>
            <tr>
              <td>Lots comptés : <strong>{{ ficheInvAffichee.resume.lotsComptes }}</strong></td>
              <td>Conformes : <strong>{{ ficheInvAffichee.resume.lotsConformes }}</strong></td>
              <td>Avec écart : <strong>{{ ficheInvAffichee.resume.lotsAvecEcart }}</strong></td>
            </tr>
            <tr>
              <td>Quantités manquantes : <strong>{{ ficheInvAffichee.resume.manquants }}</strong></td>
              <td>Quantités en excédent : <strong>+{{ ficheInvAffichee.resume.excedents }}</strong></td>
              <td>Valeur des écarts : <strong>{{ ficheInvAffichee.resume.valeurEcarts.toLocaleString('fr-FR') }} FCFA</strong></td>
            </tr>
            <tr>
              <td colspan="3">Inventaire réalisé par : <strong>{{ ficheInvAffichee.resume.agents.join(', ') }}</strong></td>
            </tr>
          </tbody>
        </table>
        <table>
          <thead>
            <tr>
              <th class="etat-nombre">N°</th><th>Médicament</th><th>Lot</th><th>Fournisseur</th><th>Péremption</th><th class="etat-nombre">Stock théorique</th>
              <th class="etat-nombre">Stock compté</th><th class="etat-nombre">Écart</th><th class="etat-montant">Valeur de l'écart (FCFA)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in ficheInvAffichee.lignes" :key="l.id">
              <td class="etat-nombre">{{ i + 1 }}</td>
              <td>{{ l.medicament }}</td>
              <td>{{ l.lot }}</td>
              <td>{{ l.fournisseur || '—' }}</td>
              <td>{{ l.peremption ? formatDate(l.peremption) : '—' }}</td>
              <td class="etat-nombre">{{ l.stockAvant ?? '—' }}</td>
              <td class="etat-nombre">{{ l.stockApres ?? '—' }}</td>
              <td class="etat-nombre"><strong>{{ l.ecart > 0 ? '+' : '' }}{{ l.ecart }}</strong></td>
              <td class="etat-montant">{{ l.valeurEcart.toLocaleString('fr-FR') }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="7" class="pharma-fin-total">TOTAL DES ÉCARTS</td>
              <td class="etat-nombre">{{ ficheInvAffichee.resume.manquants + ficheInvAffichee.resume.excedents }}</td>
              <td class="etat-montant">{{ ficheInvAffichee.resume.valeurEcarts.toLocaleString('fr-FR') }}</td>
            </tr>
          </tfoot>
        </table>
        <div class="fiche-inv-signatures">
          <div>Le responsable de la pharmacie<span>Nom, signature et date</span></div>
          <div>Le contrôleur / gestionnaire<span>Nom, signature et date</span></div>
        </div>
        <p class="fiche-inv-pied">Imprimé le {{ formatDateHeure(new Date()) }}</p>
      </div>
    </div>

    <!-- Zone d'impression : stock par fournisseur (une fiche A4 par fournisseur) -->
    <div v-else-if="printZone?.type === 'fournisseurs'" id="pharma-fin-print">
      <div v-if="printZone.groupes.length > 1" class="pharma-fin-a4 pharma-fin-compact">
        <h2 class="pharma-fin-clinique">{{ cliniqueNom }}</h2>
        <h2>STOCK PAR FOURNISSEUR</h2>
        <p class="pharma-fin-periode">{{ printZone.periode }}</p>
        <table>
          <thead>
            <tr>
              <th>Fournisseur</th><th class="etat-nombre">Produits</th><th class="etat-nombre">Lots</th><th class="etat-nombre">Quantité initiale</th><th class="etat-nombre">Quantité vendue</th>
              <th class="etat-nombre">Ajustements et retraits</th><th class="etat-nombre">{{ printZone.titreQuantite }}</th><th class="etat-montant">Valeur du stock (FCFA)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in printZone.groupes" :key="g.cle">
              <td>{{ g.nom }}</td>
              <td class="etat-nombre">{{ g.produits }}</td>
              <td class="etat-nombre">{{ g.lots }}</td>
              <td class="etat-nombre">{{ g.initiale.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ g.vendue.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ g.ajustement > 0 ? '+' : '' }}{{ g.ajustement.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre"><strong>{{ g.quantite.toLocaleString('fr-FR') }}</strong></td>
              <td class="etat-montant">{{ g.valeur.toLocaleString('fr-FR') }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2" class="pharma-fin-total">TOTAL</td>
              <td class="etat-nombre">{{ printZone.totaux.lots }}</td>
              <td class="etat-nombre">{{ printZone.totaux.initiale.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ printZone.totaux.vendue.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ printZone.totaux.ajustement > 0 ? '+' : '' }}{{ printZone.totaux.ajustement.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ printZone.totaux.quantite.toLocaleString('fr-FR') }}</td>
              <td class="etat-montant">{{ printZone.totaux.valeur.toLocaleString('fr-FR') }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div
        v-for="(g, i) in printZone.groupes"
        :key="g.cle"
        class="pharma-fin-a4 pharma-fin-compact"
        :class="{ 'fiche-page-suivante': i > 0 || printZone.groupes.length > 1 }"
      >
        <h2 class="pharma-fin-clinique">{{ cliniqueNom }}</h2>
        <h2>STOCK — {{ g.nom }}</h2>
        <p class="pharma-fin-periode">{{ printZone.periode }}</p>
        <table>
          <thead>
            <tr>
              <th class="etat-nombre">N°</th><th>Produit</th><th>Lot</th><th>Péremption</th><th class="etat-nombre">Quantité initiale</th><th class="etat-nombre">Quantité vendue</th>
              <th class="etat-nombre">Ajustements et retraits</th><th class="etat-nombre">{{ printZone.titreQuantite }}</th><th class="etat-montant">Prix d'achat (FCFA)</th><th class="etat-montant">Valeur (FCFA)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, n) in g.lignes" :key="n">
              <td class="etat-nombre">{{ n + 1 }}</td>
              <td>{{ l.produit }}</td>
              <td>{{ l.lot ?? '—' }}</td>
              <td>{{ l.peremption ? formatDate(l.peremption) : '—' }}</td>
              <td class="etat-nombre">{{ l.initiale.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ l.vendue.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ l.ajustement > 0 ? '+' : '' }}{{ l.ajustement.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre"><strong>{{ l.quantite.toLocaleString('fr-FR') }}</strong></td>
              <td class="etat-montant">{{ montantEtat(l.prixAchat) }}</td>
              <td class="etat-montant">{{ montantEtat(l.valeur) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" class="pharma-fin-total">TOTAL</td>
              <td class="etat-nombre">{{ g.initiale.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ g.vendue.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ g.ajustement > 0 ? '+' : '' }}{{ g.ajustement.toLocaleString('fr-FR') }}</td>
              <td class="etat-nombre">{{ g.quantite.toLocaleString('fr-FR') }}</td>
              <td></td>
              <td class="etat-montant">{{ g.valeur.toLocaleString('fr-FR') }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Zone d'impression (PDF) : rapport des retraits ou détail d'un bloc -->
    <div v-else-if="printZone" id="pharma-fin-print">
      <div class="pharma-fin-a4" :class="{ 'pharma-fin-compact': printZone.champs.length >= 10 }">
        <h2 class="pharma-fin-clinique">{{ cliniqueNom }}</h2>
        <h2>{{ printZone.titre }}</h2>
        <p v-if="printZone.periode" class="pharma-fin-periode">{{ printZone.periode }}</p>
        <p v-if="printZone.note" class="pharma-fin-periode">{{ printZone.note }}</p>
        <table>
          <thead>
            <tr>
              <th v-for="(c, i) in printZone.colonnes" :key="c" :class="classeEtat(printZone.champs[i])">
                {{ CHAMPS_MONTANTS.includes(printZone.champs[i]) ? titreMontant(c) : c }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in printZone.lignes" :key="i">
              <td v-for="(c, j) in printZone.champs" :key="j" :class="classeEtat(c)">
                {{ formatCellulePrint(l[c], c) }}
              </td>
            </tr>
          </tbody>
          <tfoot v-if="printZone.lignes.length > 0">
            <tr>
              <td class="pharma-fin-total">TOTAL</td>
              <td
                v-for="c in printZone.champs.slice(1)"
                :key="c"
                :class="[classeEtat(c), c === 'montant' && printZone.sommes?.montant < 0 ? 'financier-negatif' : '']"
              >
                <template v-if="CHAMPS_NUMERIQUES.includes(c)">
                  {{ CHAMPS_MONTANTS.includes(c) ? montantEtat(printZone.sommes?.[c] ?? 0) : formatCelluleSomme(printZone.sommes?.[c] ?? 0, c) }}
                </template>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <div v-if="peremptionsVisible" class="modal-backdrop">
      <div class="modal modal-lg">
        <h2>⏳ Péremptions dans les 30 jours ({{ peremptions30.length }})</h2>
        <div v-if="peremptions30.length === 0" class="empty-state">
          Aucun lot ne périme dans les 30 jours. ✅
        </div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-15'">
            <thead>
              <tr>
                <th>Médicament</th>
                <th>Lot</th>
                <th>Péremption</th>
                <th>Stock restant</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in peremptions30" :key="l.id">
                <td><strong>{{ l.medicament?.nom }}</strong> <span class="text-muted">{{ l.medicament?.dosage }}</span></td>
                <td>{{ l.numeroLot }}</td>
                <td>
                  <span class="badge" :class="new Date(l.datePeremption) < new Date() ? 'badge-danger' : 'badge-warning'">
                    {{ formatDate(l.datePeremption) }}
                  </span>
                </td>
                <td>{{ l.quantiteRestante }}</td>
                <td>
                  <button class="btn btn-outline btn-sm" @click="ouvrirRetrait(l)">↩️ Retirer</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="peremptionsVisible = false">✖ Fermer</button>
          <button class="btn btn-primary" @click="imprimerPeremptionsPdf">🖨️ PDF</button>
        </div>
      </div>
    </div>

    <!-- Modale : entrée de stock -->
    <div v-if="entreeVisible" class="modal-backdrop">
      <div class="modal">
        <h2>
          {{ entreeRattachement ? '🔗 Rattacher le stock sans lot' : entreeDepuisInventaire ? '＋ Ajouter un lot' : '📥 Entrée de stock' }}
          — {{ entreeCible?.nom }}
        </h2>
        <p v-if="entreeRattachement" class="text-muted">
          {{ entreeRattachement }} unité(s) sont comptées dans le stock total mais sans lot. Indiquez le lot lu sur
          la boîte : le lot est créé <strong>sans augmenter le stock total</strong>. S'il y a plusieurs lots,
          rattachez-les un par un (quantité de chaque lot).
        </p>
        <p v-else-if="entreeDepuisInventaire" class="text-muted">
          Lot oublié ou mal enregistré à l'entrée : il est ajouté au stock et apparaît tout de suite dans l'inventaire.
        </p>
        <p v-if="entreeError" class="alert alert-error">{{ entreeError }}</p>
        <form @submit.prevent="confirmerEntree">
          <div class="form-row">
            <div class="field">
              <label>Numéro de lot <span class="requis">*</span></label>
              <input v-model.trim="entreeForm.numeroLot" required />
            </div>
            <div class="field">
              <label>Quantité <span class="requis">*</span></label>
              <input
                v-model.number="entreeForm.quantite"
                type="number"
                min="1"
                :max="entreeRattachement || undefined"
                required
              />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Date de péremption <span class="requis">*</span></label>
              <DateSaisie v-model="entreeForm.datePeremption" required />
            </div>
            <div class="field">
              <label>Prix d'achat (FCFA)</label>
              <input v-model.number="entreeForm.prixAchat" type="number" min="0" step="1" />
            </div>
            <div class="field">
              <label>Fournisseur <span v-if="!entreeRattachement" class="requis">*</span></label>
              <SelectSearch v-model="entreeForm.fournisseur" :options="fournisseurs.map((x) => ({ value: x.libelle, label: x.libelle }))" libre placeholder="Ex : COPHARMED, Laborex…" />
              <small class="text-muted">Nouveau fournisseur ? Il sera ajouté automatiquement à la liste.</small>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="entreeVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary" :disabled="entreeEnCours">
              {{ entreeRattachement ? 'Rattacher' : entreeDepuisInventaire ? 'Ajouter le lot' : "Enregistrer l'entrée" }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modale : inventaire -->
    <div v-if="inventaireVisible" class="modal-backdrop">
      <div class="modal">
        <h2>🔢 Inventaire — {{ inventaireCible?.nom }}</h2>
        <p class="text-muted">Stock actuel : {{ inventaireCible?.stock }}</p>
        <form @submit.prevent="confirmerInventaire">
          <div class="field">
            <label>Quantité réelle comptée <span class="requis">*</span></label>
            <input v-model.number="inventaireQuantite" type="number" min="0" required />
          </div>
          <div class="field">
            <label>Commentaire</label>
            <input v-model.trim="inventaireCommentaire" placeholder="Ex : comptage mensuel" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="inventaireVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary">Valider l'inventaire</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modale : mouvements -->
    <div v-if="mouvementsVisible" class="modal-backdrop">
      <div class="modal modal-lg">
        <h2>📜 Mouvements — {{ mouvementsCible?.nom }}</h2>
        <div v-if="mouvementsModal.length === 0" class="empty-state">Aucun mouvement.</div>
        <div v-else class="table-wrap">
          <table v-data-table="'PharmacieView-16'">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Quantité</th>
                <th>Lot / Référence</th>
                <th>Par</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="mv in mouvementsModal" :key="mv.id">
                <td>{{ formatDateHeure(mv.createdAt) }}</td>
                <td>
                  <span class="badge" :class="mv.type === 'ENTREE' ? 'badge-success' : mv.type === 'SORTIE' ? 'badge-danger' : 'badge-warning'">
                    {{ mv.type }}
                  </span>
                </td>
                <td>{{ mv.quantite > 0 ? '+' + mv.quantite : mv.quantite }}</td>
                <td>{{ mv.lot?.numeroLot || mv.reference || '—' }}</td>
                <td>{{ mv.utilisateur ? mv.utilisateur.prenom + ' ' + mv.utilisateur.nom : '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline" @click="mouvementsVisible = false">✖ Fermer</button>
        </div>
      </div>
    </div>

    <!-- Modale : mouvement consommable -->
    <div v-if="mouvementConsomVisible" class="modal-backdrop">
      <div class="modal">
        <h2>{{ mouvementType === 'ENTREE' ? '📥 Entrée' : '📤 Sortie' }} — {{ mouvementCible?.nom }}</h2>
        <p class="text-muted">Quantité actuelle : {{ mouvementCible?.quantite }} {{ mouvementCible?.unite || '' }}</p>
        <form @submit.prevent="confirmerMouvementConsommable">
          <div class="field">
            <label>Quantité <span class="requis">*</span></label>
            <input v-model.number="mouvementQuantite" type="number" min="1" required />
          </div>
          <div class="field">
            <label>Commentaire</label>
            <input v-model.trim="mouvementCommentaire" placeholder="Ex : service maternité" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="mouvementConsomVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary">✅ Valider</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modale : consommable -->
    <div v-if="consomFormVisible" class="modal-backdrop">
      <div class="modal">
        <h2>Nouveau consommable</h2>
        <form @submit.prevent="confirmerConsommable">
          <div class="form-row">
            <div class="field">
              <label>Nom <span class="requis">*</span></label>
              <input v-model.trim="consomForm.nom" required placeholder="Ex : Alcool 90°" />
            </div>
            <div class="field">
              <label>Unité</label>
              <input v-model.trim="consomForm.unite" placeholder="Ex : flacon, paquet" />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Quantité initiale</label>
              <input v-model.number="consomForm.quantite" type="number" min="0" />
            </div>
            <div class="field">
              <label>Seuil d'alerte</label>
              <input v-model.number="consomForm.seuilAlerte" type="number" min="0" />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" @click="consomFormVisible = false">✖ Annuler</button>
            <button type="submit" class="btn btn-primary">Créer</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Reçu pharmacie imprimable -->
    <div v-if="recuPharma" id="recu-print">
      <div class="recu">
        <div class="recu-head"><h1>{{ cliniqueNom }}</h1></div>
        <div class="recu-sep"></div>
        <h2 class="recu-title">REÇU PHARMACIE</h2>
        <div class="recu-numero">{{ recuPharma.paiement.numeroRecu }}</div>
        <div class="recu-infos">
          <div>Date : {{ dateRecu(recuPharma.paiement.createdAt) }}</div>
          <div>Heure : {{ heureRecu(recuPharma.paiement.createdAt) }}</div>
        </div>
        <div class="recu-sep"></div>
        <div class="recu-infos">
          <div v-if="recuPharma.client"><strong>{{ recuPharma.client }}</strong></div>
          <div v-else><strong>Patient : {{ ordonnance?.consultation?.patient?.nom }} {{ ordonnance?.consultation?.patient?.prenom }}</strong></div>
          <div v-if="recuPharma.ordonnanceExterne">Ordonnance externe {{ recuPharma.ordonnanceExterne.numero }}</div>
        </div>
        <div class="recu-sep"></div>
        <div class="recu-lignes">
          <div v-for="l in recuPharma.lignes" :key="l.id" class="recu-ligne">
            <span class="recu-ligne-nom">{{ l.medicamentNom }}</span>
            <span class="recu-ligne-detail">
              {{ l.prixUnitaire.toLocaleString('fr-FR') }} F × {{ l.quantiteDelivree }} =
              {{ l.montant.toLocaleString('fr-FR') }} F
            </span>
          </div>
        </div>
        <div class="recu-sep"></div>
        <div class="recu-total">TOTAL : {{ recuPharma.paiement.montantTotal.toLocaleString('fr-FR') }} FCFA</div>
        <div v-if="recuPharma.paiement.montantAssurance > 0" class="recu-infos">
          <div>
            Assurance {{ recuPharma.paiement.assurance || '' }} ({{ recuPharma.paiement.tauxAssurance }} %) :
            − {{ recuPharma.paiement.montantAssurance.toLocaleString('fr-FR') }} FCFA
          </div>
        </div>
        <div v-if="recuPharma.paiement.type === 'CAS_SOCIAL'" class="recu-total">CAS SOCIAL — PRIS EN CHARGE</div>
        <div v-else-if="recuPharma.paiement.type === 'CREDIT'" class="recu-total">
          CRÉDIT — RESTE DÛ : {{ recuPharma.paiement.montantPatient.toLocaleString('fr-FR') }} FCFA
        </div>
        <div v-else-if="recuPharma.paiement.montantAssurance > 0" class="recu-total">
          NET PAYÉ : {{ recuPharma.paiement.montantPatient.toLocaleString('fr-FR') }} FCFA
        </div>
        <div class="recu-infos">
          <div>Mode : {{ labelMode(recuPharma.paiement.modePaiement) }}</div>
          <div>Caissière : {{ auth.user?.personnel?.prenom }} {{ auth.user?.personnel?.nom }}</div>
        </div>
        <div class="recu-sep"></div>
        <div class="recu-foot">Merci de votre visite</div>
      </div>
    </div>
    <AideRecapSorties v-if="aideRecapVisible" :formule="FORMULE_STOCK" @fermer="aideRecapVisible = false" />
  </div>
</template>

<script setup>
import AideRecapSorties from '../components/AideRecapSorties.vue'
import BlocageGarde from '../components/garde/BlocageGarde.vue'
import RapportPassations from '../components/garde/RapportPassations.vue'
import { useGardeStore } from '../stores/garde'
import DateSaisie from '../components/DateSaisie.vue'
import FiltresHeureUtilisateur from '../components/FiltresHeureUtilisateur.vue'
import FiltresPeriode from '../components/FiltresPeriode.vue'
import SelectSearch from '../components/SelectSearch.vue'
import ModaleFournisseurLot from '../components/pharmacie/ModaleFournisseurLot.vue'
import StockParFournisseur from '../components/pharmacie/StockParFournisseur.vue'
import { quantiteDemandee } from '../utils/quantite'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import Swal from 'sweetalert2'
import { useAuthStore } from '../stores/auth'
import http from '../api/http'
import { confirmer, toastError, toastSuccess } from '../utils/notifications'
import { telechargerExcel, depuisObjets } from '../utils/excel'
import { montantEtat, titreMontant } from '../utils/etats'

const auth = useAuthStore()
const router = useRouter()
// Bascule Pharmacie ⇄ Caisse (comme Accueil ⇄ Constante) : agents Caisse /
// Pharmacie et administrateur uniquement.
const peutBasculer = computed(
  () =>
    ['CAI', 'PHA'].includes(auth.user?.personnel?.service?.code) ||
    auth.user?.role?.code === 'ADMINISTRATEUR',
)

const cliniqueId = computed(() => auth.user?.clinique?.id ?? null)
const estAdmin = computed(() => auth.user?.role?.code === 'ADMINISTRATEUR')

// ── Garde et passation (utilisateurs Pharmacie hors administrateur) ──
const garde = useGardeStore()
garde.reset() // jamais l'état d'un autre utilisateur (même onglet du navigateur)
garde.charger().catch(() => {})

function surGardePrise() {
  // Ventes débloquées : on rafraîchit l'écran (stocks, ordonnances en attente)
  chargerStocks()
  chargerAlertes()
  if (voirOnglet('ordonnances')) chargerOrdonnancesAttente()
}

async function cloturerMaGarde() {
  const oui = await confirmer({
    titre: 'Clôturer ma garde ?',
    texte:
      "Le stock va être figé (photo non modifiable) et vos saisies seront verrouillées. L'équipe suivante fera la reprise à sa connexion. Vous serez ensuite déconnecté.",
    boutonOui: '🔒 Clôturer ma garde',
    danger: true,
  })
  if (!oui) return
  try {
    await garde.cloturer()
    garde.reset()
    toastSuccess('Garde clôturée : le stock a été figé pour la passation.')
    await auth.logout()
    router.push({ name: 'login' })
  } catch (e) {
    toastError(e.response?.data?.message || 'Clôture impossible.')
  }
}
const cliniqueNom = computed(() => auth.user?.clinique?.nom || 'Gestion Clinique')

const todayLabel = computed(() =>
  new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
)

const MODES = { ESPECES: 'Espèces', MOBILE_MONEY: 'Mobile Money', CARTE: 'Carte bancaire' }
const labelMode = (m) => MODES[m] || m

// Onglets autorisés par utilisateur (Paramétrage → Utilisateurs) : codes PHARMACIE.<ONGLET>
const voirOnglet = (cle) => auth.canAccessOnglet(`PHARMACIE.${cle.toUpperCase()}`)
const onglet = ref(
  ['ordonnances', 'stocks', 'credits', 'financier', 'externes'].find(voirOnglet) ?? 'ordonnances',
)

// Ordonnances
const recherche = ref('')
const resultats = ref([])
const ordonnance = ref(null)
const quantites = reactive({})
const modePaiement = ref('ESPECES')
const dispenseEnCours = ref(false)
const recuPharma = ref(null)
let rechercheTimer = null

const totalOrdonnance = computed(() => {
  if (!ordonnance.value) return 0
  return ordonnance.value.prescriptions.reduce((somme, p) => {
    const qte = quantites[p.id] || 0
    // Les consommables ne sont pas facturés (montant = 0, comme le backend)
    if (p.medicament?.consommable) return somme
    return somme + (p.medicament?.prixVente || 0) * qte
  }, 0)
})

/** Part prise en charge par l'assurance du patient (taux « médicaments » de sa formule). */
const partAssuranceOrdonnance = computed(() => {
  const taux = ordonnance.value?.assurance?.taux ?? 0
  return Math.round((totalOrdonnance.value * taux) / 100)
})

// ── Crédits & cas sociaux de la pharmacie ──
const creditsPharma = ref({ credits: [], casSociaux: [], totalCredits: 0 })

async function chargerCreditsPharma() {
  try {
    const { data } = await http.get('/pharmacie/credits', { params: { cliniqueId: cliniqueId.value } })
    creditsPharma.value = data
  } catch {
    creditsPharma.value = { credits: [], casSociaux: [], totalCredits: 0 }
  }
}

/** Remise des médicaments sans encaissement : crédit (payé plus tard) ou cas social. */
async function dispenserSansPaiement(type) {
  const casSocial = type === 'CAS_SOCIAL'
  const reponse = await Swal.fire({
    title: casSocial ? '🤝 Cas social' : '🎫 Crédit pharmacie',
    text: casSocial
      ? 'Les médicaments sont remis et pris en charge par la clinique (non remboursable).'
      : 'Les médicaments sont remis maintenant. Le patient paiera sa part plus tard.',
    input: 'text',
    inputLabel: 'Motif (obligatoire)',
    inputValue: casSocial ? 'Patient indigent' : 'Argent pas encore disponible',
    showCancelButton: true,
    confirmButtonText: 'Confirmer',
    cancelButtonText: 'Annuler',
    inputValidator: (v) => (!v?.trim() ? 'Indiquez le motif.' : undefined),
  })
  if (!reponse.isConfirmed) return
  await dispenser({ type, motif: reponse.value.trim() })
}

async function encaisserCreditPharma(c) {
  const reponse = await Swal.fire({
    title: `Encaisser ${c.montantPatient.toLocaleString('fr-FR')} FCFA ?`,
    text: `${c.patient.nom} ${c.patient.prenom} — reçu ${c.numeroRecu}`,
    input: 'select',
    inputOptions: { ESPECES: '💵 Espèces', MOBILE_MONEY: '📱 Mobile Money', CARTE: '💳 Carte bancaire' },
    inputValue: 'ESPECES',
    showCancelButton: true,
    confirmButtonText: 'Encaisser',
    cancelButtonText: 'Annuler',
    confirmButtonColor: '#16a34a',
  })
  if (!reponse.isConfirmed) return
  try {
    await http.post(`/pharmacie/paiements/${c.id}/regler`, { modePaiement: reponse.value })
    toastSuccess(`Crédit ${c.numeroRecu} encaissé.`)
    await chargerCreditsPharma()
  } catch (e) {
    toastError(e.response?.data?.message || 'Encaissement impossible.')
  }
}

function onRecherche() {
  clearTimeout(rechercheTimer)
  rechercheTimer = setTimeout(async () => {
    if (recherche.value.trim().length < 2) {
      resultats.value = []
      return
    }
    try {
      const { data } = await http.get('/pharmacie/ordonnances', {
        params: { code: recherche.value, cliniqueId: cliniqueId.value },
      })
      resultats.value = data
    } catch {
      resultats.value = []
    }
  }, 300)
}

async function choisirOrdonnance(c) {
  try {
    // `c.id` = identifiant de l'ORDONNANCE (une consultation peut en porter plusieurs)
    const { data } = await http.get(`/pharmacie/ordonnances/${c.id}`)
    ordonnance.value = data
    resultats.value = []
    recherche.value = ''
    Object.keys(quantites).forEach((k) => delete quantites[k])
  } catch (e) {
    toastError(e.response?.data?.message || 'Impossible de charger l\'ordonnance.')
  }
}

// ── Liste des ordonnances en attente (nouveau cahier des charges) ──
const ordonnancesAttente = ref([])
const filtreStatutOrdo = ref('EN_ATTENTE')
const filtreDateOrdo = ref('')
// Filtres facultatifs : heures et utilisateur
const ordoHeureDebut = ref('')
const ordoHeureFin = ref('')
const ordoUtilisateur = ref('')

async function chargerOrdonnancesAttente() {
  try {
    const { data } = await http.get('/pharmacie/ordonnances', {
      params: {
        cliniqueId: cliniqueId.value,
        statut: filtreStatutOrdo.value,
        debut: filtreDateOrdo.value || undefined,
        fin: filtreDateOrdo.value || undefined,
        heureDebut: ordoHeureDebut.value || undefined,
        heureFin: ordoHeureFin.value || undefined,
        medecinId: ordoUtilisateur.value || undefined,
      },
    })
    ordonnancesAttente.value = data.liste ? data.ordonnances ?? [] : []
  } catch {
    ordonnancesAttente.value = []
  }
}

async function ouvrirOrdonnanceListe(o) {
  await choisirOrdonnance({ id: o.id })
}

/** Quantité saisie supérieure à la quantité demandée par le médecin (reste à délivrer). */
function depasseQuantite(p) {
  return p.quantiteMax != null && Number(quantites[p.id] || 0) > p.quantiteMax
}

async function dispenser(reglement) {
  // `reglement` = { type, motif } pour un crédit ou un cas social (sinon paiement comptant)
  const sansPaiement = reglement?.type === 'CREDIT' || reglement?.type === 'CAS_SOCIAL'
  if (!ordonnance.value) return
  const trop = ordonnance.value.prescriptions.find((p) => depasseQuantite(p))
  if (trop) {
    toastError(
      `« ${trop.medicamentNom} » : la quantité délivrée (${quantites[trop.id]}) ne peut pas dépasser la quantité demandée par le médecin (${trop.quantiteMax}).`,
    )
    return
  }
  const lignes = ordonnance.value.prescriptions
    .filter((p) => p.medicament && quantites[p.id] > 0)
    .map((p) => ({ prescriptionId: p.id, quantiteDelivree: quantites[p.id] }))
  if (lignes.length === 0) {
    toastError('Saisissez au moins une quantité à délivrer.')
    return
  }
  dispenseEnCours.value = true
  try {
    const { data } = await http.post(
      `/pharmacie/ordonnances/${ordonnance.value.ordonnance.id}/dispenser`,
      { lignes },
    )
    const { data: paiement } = await http.post(
      `/pharmacie/dispensations/${data.id}/payer`,
      sansPaiement
        ? { modePaiement: modePaiement.value, type: reglement.type, motif: reglement.motif }
        : { modePaiement: modePaiement.value },
    )
    recuPharma.value = paiement
    toastSuccess(
      sansPaiement
        ? `${reglement.type === 'CAS_SOCIAL' ? 'Cas social' : 'Crédit'} enregistré : ${paiement.paiement.numeroRecu}`
        : `Dispensation encaissée : ${paiement.paiement.numeroRecu}`,
    )
    if (voirOnglet('credits')) chargerCreditsPharma()
    if (paiement.impression?.ok) {
      toastSuccess(`Reçu imprimé : ${paiement.impression.message}`)
    }
    chargerOrdonnancesAttente()
    await choisirOrdonnance(ordonnance.value.ordonnance)
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de la dispensation.')
  } finally {
    dispenseEnCours.value = false
  }
}

async function imprimerRecuPharmacie(paiementId) {
  try {
    const { data } = await http.post(`/impression/pharmacie-paiements/${paiementId}`)
    if (data.ok) toastSuccess(data.message)
    else toastError(data.message)
  } catch (e) {
    toastError(`Erreur d'impression : ${e.response?.data?.message || e.message}`)
  }
}

// ── Ordonnance externe (prescrite hors du centre) ──
const ordoExtVisible = ref(false)
const ordoExtEnCours = ref(false)
const ordoExtRecherche = ref('')
const ordoExtRechercheEnCours = ref(false)
const ordoExtPatients = ref([])
const ordoExtMedId = ref(null)
const ordoExtQte = ref(1)
const assurances = ref([])
const catalogueExterne = ref([]) // tout le catalogue (sans le filtre de l'onglet Stocks)
let ordoExtTimer = null

/** Date du jour au format AAAA-MM-JJ (heure locale). */
function dateDuJour() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const ORDO_EXT_VIDE = () => ({
  avecAssurance: false,
  identifier: false, // sans assurance : patient identifié (obligatoire pour crédit / cas social)
  patient: null,
  nouveau: false,
  nouveauPatient: { nom: '', prenom: '', sexe: '', telephone: '' },
  assuranceId: null,
  formuleId: null,
  numeroAssure: '',
  clientNom: '',
  prescripteur: '',
  etablissement: '',
  // Date de prescription : date du jour par défaut, à corriger si l'ordonnance est plus ancienne
  dateOrdonnance: dateDuJour(),
  lignes: [],
  modePaiement: 'ESPECES',
})
const ordoExt = reactive(ORDO_EXT_VIDE())

const assurancesActives = computed(() =>
  assurances.value.filter((a) => a.statut === 'ACTIF' && a.formules?.some((f) => f.statut === 'ACTIF')),
)
const formulesExterne = computed(
  () =>
    assurances.value
      .find((a) => a.id === ordoExt.assuranceId)
      ?.formules?.filter((f) => f.statut === 'ACTIF') ?? [],
)

/** Médicaments actifs en stock (catalogue de la pharmacie). */
const optionsMedicamentsExterne = computed(() =>
  catalogueExterne.value
    .filter((m) => m.actif !== false && m.stock > 0)
    .map((m) => ({
      value: m.id,
      label: `${m.nom}${m.dosage ? ` (${m.dosage})` : ''} — stock ${m.stock}`,
    })),
)

/** Taux « médicaments » applicable : assurance du patient, sinon formule choisie. */
const tauxExterne = computed(() => {
  if (!ordoExt.avecAssurance) return 0
  if (ordoExt.patient?.assurance) return ordoExt.patient.assurance.taux ?? 0
  return formulesExterne.value.find((f) => f.id === ordoExt.formuleId)?.tauxPharmacie ?? 0
})

function montantLigneExterne(l) {
  return l.consommable ? 0 : (l.prixVente || 0) * (Number(l.quantite) || 0)
}
const totalExterne = computed(() => ordoExt.lignes.reduce((s, l) => s + montantLigneExterne(l), 0))
const partAssuranceExterne = computed(() => Math.round((totalExterne.value * tauxExterne.value) / 100))

async function ouvrirOrdoExterne() {
  Object.assign(ordoExt, ORDO_EXT_VIDE())
  ordoExtRecherche.value = ''
  ordoExtPatients.value = []
  ordoExtMedId.value = null
  ordoExtQte.value = 1
  ordoExtVisible.value = true
  // Catalogue à jour (stock réel) + assurances paramétrées
  const [catalogue, listeAssurances] = await Promise.allSettled([
    http.get('/pharmacie/stocks', { params: { cliniqueId: cliniqueId.value } }),
    http.get('/assurances', { params: { cliniqueId: cliniqueId.value } }),
  ])
  catalogueExterne.value = catalogue.status === 'fulfilled' ? catalogue.value.data : []
  assurances.value = listeAssurances.status === 'fulfilled' ? listeAssurances.value.data : []
}

function choisirModeExterne(avecAssurance) {
  ordoExt.avecAssurance = avecAssurance
}

/** Sans assurance : revenir au client de passage (comptant). */
function annulerIdentificationExterne() {
  ordoExt.identifier = false
  ordoExt.patient = null
  ordoExt.nouveau = false
  ordoExt.nouveauPatient = { nom: '', prenom: '', sexe: '', telephone: '' }
}

/** Un patient est retenu : assuré, ou identifié sans assurance (crédit / cas social). */
const patientExterneRetenu = computed(() => ordoExt.avecAssurance || ordoExt.identifier)

function rechercherPatientExterne() {
  clearTimeout(ordoExtTimer)
  ordoExtTimer = setTimeout(async () => {
    const q = ordoExtRecherche.value.trim()
    if (q.length < 2) {
      ordoExtPatients.value = []
      return
    }
    ordoExtRechercheEnCours.value = true
    try {
      const { data } = await http.get('/pharmacie/ordonnances-externes/patients', {
        params: { cliniqueId: cliniqueId.value, q },
      })
      ordoExtPatients.value = data
    } catch {
      ordoExtPatients.value = []
    } finally {
      ordoExtRechercheEnCours.value = false
    }
  }, 300)
}

function choisirPatientExterne(p) {
  ordoExt.patient = p
  ordoExtPatients.value = []
}

function nouveauPatientExterne() {
  ordoExt.nouveau = true
  ordoExt.patient = null
  // Pré-remplit nom / prénoms avec la saisie de recherche (« KOUASSI JEAN »)
  const [nom = '', ...prenoms] = ordoExtRecherche.value.trim().toUpperCase().split(/\s+/)
  if (!/^\d+$/.test(nom)) {
    ordoExt.nouveauPatient.nom = nom
    ordoExt.nouveauPatient.prenom = prenoms.join(' ')
  } else {
    ordoExt.nouveauPatient.telephone = ordoExtRecherche.value.trim()
  }
}

function ajouterLigneExterne() {
  const m = catalogueExterne.value.find((x) => x.id === ordoExtMedId.value)
  const qte = Math.floor(Number(ordoExtQte.value) || 0)
  if (!m) return toastError('Choisissez un médicament.')
  if (qte <= 0) return toastError('Saisissez une quantité.')
  const existante = ordoExt.lignes.find((l) => l.medicamentId === m.id)
  if (existante) {
    existante.quantite += qte
  } else {
    ordoExt.lignes.push({
      medicamentId: m.id,
      nom: `${m.nom}${m.dosage ? ` (${m.dosage})` : ''}`,
      stock: m.stock,
      prixVente: m.prixVente || 0,
      uniteVente: m.uniteVente,
      consommable: m.consommable,
      quantite: qte,
    })
  }
  ordoExtMedId.value = null
  ordoExtQte.value = 1
}

/** Contrôles avant envoi : message d'erreur, ou null si tout est bon. */
function erreurOrdoExterne(type) {
  if (ordoExt.lignes.length === 0) return 'Ajoutez au moins un médicament.'
  const trop = ordoExt.lignes.find((l) => !(l.quantite > 0) || l.quantite > l.stock)
  if (trop) return `« ${trop.nom} » : quantité invalide (stock disponible : ${trop.stock}).`
  // Sans assurance, crédit / cas social : le patient doit être identifié
  if (!ordoExt.avecAssurance && type && !ordoExt.identifier) {
    ordoExt.identifier = true
    return 'Crédit et cas social : choisissez le patient ou créez-le.'
  }
  if (patientExterneRetenu.value) {
    if (!ordoExt.patient && !ordoExt.nouveau) return 'Choisissez le patient ou créez-le.'
    if (ordoExt.nouveau && (!ordoExt.nouveauPatient.nom || !ordoExt.nouveauPatient.prenom)) {
      return 'Le nom et les prénoms du patient sont obligatoires.'
    }
    if (ordoExt.avecAssurance && !ordoExt.patient?.assurance && (!ordoExt.assuranceId || !ordoExt.formuleId)) {
      return "Choisissez l'assurance et la formule du patient."
    }
  }
  return null
}

async function validerOrdoExterneSansPaiement(type) {
  const erreur = erreurOrdoExterne(type)
  if (erreur) return toastError(erreur)
  const casSocial = type === 'CAS_SOCIAL'
  const reponse = await Swal.fire({
    title: casSocial ? '🤝 Cas social' : '🎫 Crédit pharmacie',
    text: casSocial
      ? 'Les médicaments sont remis et pris en charge par la clinique (non remboursable).'
      : 'Les médicaments sont remis maintenant. Le patient paiera sa part plus tard.',
    input: 'text',
    inputLabel: 'Motif (obligatoire)',
    inputValue: casSocial ? 'Patient indigent' : 'Argent pas encore disponible',
    showCancelButton: true,
    confirmButtonText: 'Confirmer',
    cancelButtonText: 'Annuler',
    inputValidator: (v) => (!v?.trim() ? 'Indiquez le motif.' : undefined),
  })
  if (!reponse.isConfirmed) return
  await validerOrdoExterne({ type, motif: reponse.value.trim() })
}

async function validerOrdoExterne(reglement) {
  const erreur = erreurOrdoExterne(reglement?.type)
  if (erreur) return toastError(erreur)
  const avecPatient = patientExterneRetenu.value
  ordoExtEnCours.value = true
  try {
    const assure = ordoExt.avecAssurance
    const { data } = await http.post('/pharmacie/ordonnances-externes', {
      cliniqueId: cliniqueId.value,
      avecAssurance: assure,
      patientId: avecPatient ? ordoExt.patient?.id : undefined,
      nouveauPatient: avecPatient && !ordoExt.patient ? ordoExt.nouveauPatient : undefined,
      assurance:
        assure && !ordoExt.patient?.assurance
          ? { assuranceId: ordoExt.assuranceId, formuleId: ordoExt.formuleId, numeroAssure: ordoExt.numeroAssure }
          : undefined,
      clientNom: avecPatient ? undefined : ordoExt.clientNom,
      prescripteur: ordoExt.prescripteur,
      etablissement: ordoExt.etablissement,
      dateOrdonnance: ordoExt.dateOrdonnance || undefined,
      lignes: ordoExt.lignes.map((l) => ({ medicamentId: l.medicamentId, quantite: l.quantite })),
      modePaiement: ordoExt.modePaiement,
      type: reglement?.type,
      motif: reglement?.motif,
    })
    const client = avecPatient
      ? `Patient : ${ordoExt.patient ? `${ordoExt.patient.nom} ${ordoExt.patient.prenom}` : `${ordoExt.nouveauPatient.nom} ${ordoExt.nouveauPatient.prenom}`}`
      : `Client : ${ordoExt.clientNom || 'Client de passage'}`
    recuPharma.value = { ...data, client }
    toastSuccess(`Ordonnance externe ${data.ordonnanceExterne.numero} enregistrée — reçu ${data.paiement.numeroRecu}`)
    if (data.impression?.ok) toastSuccess(`Reçu imprimé : ${data.impression.message}`)
    ordoExtVisible.value = false
    chargerStocks()
    chargerAlertes()
    if (voirOnglet('credits')) chargerCreditsPharma()
    if (onglet.value === 'externes') chargerRapportExternes()
  } catch (e) {
    toastError(e.response?.data?.message || "Erreur lors de l'enregistrement de l'ordonnance externe.")
  } finally {
    ordoExtEnCours.value = false
  }
}

// ── Rapport dédié des ordonnances externes ──
const externesDebut = ref('')
const externesFin = ref('')
const RAPPORT_EXT_VIDE = {
  lignes: [],
  totaux: { nombre: 0, avecAssurance: 0, sansAssurance: 0, montantTotal: 0, montantAssurance: 0, montantEncaisse: 0, resteCredits: 0 },
}
const rapportExternes = ref(RAPPORT_EXT_VIDE)

// Filtres supplémentaires (facultatifs, combinables avec les dates)
const externesHeureDebut = ref('')
const externesHeureFin = ref('')
const externesUtilisateurId = ref('')
const externesVendeurs = ref([])

async function chargerVendeursExternes() {
  if (externesVendeurs.value.length) return
  try {
    const { data } = await http.get('/pharmacie/ordonnances-externes/utilisateurs', {
      params: { cliniqueId: cliniqueId.value },
    })
    externesVendeurs.value = Array.isArray(data) ? data : []
  } catch {
    externesVendeurs.value = []
  }
}

function jourLocal() {
  const n = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`
}

function effacerFiltresExternes() {
  externesHeureDebut.value = ''
  externesHeureFin.value = ''
  externesUtilisateurId.value = ''
  chargerRapportExternes()
}

async function chargerRapportExternes() {
  chargerVendeursExternes()
  const memeJour = (externesFin.value || externesDebut.value) === externesDebut.value
  if (memeJour && externesHeureDebut.value && externesHeureFin.value && externesHeureFin.value < externesHeureDebut.value) {
    toastError("L'heure de fin doit être après l'heure de début.")
    return
  }
  try {
    const { data } = await http.get('/pharmacie/ordonnances-externes', {
      params: {
        cliniqueId: cliniqueId.value,
        debut: externesDebut.value || undefined,
        // Fin vide = aujourd'hui (comme affiché dans l'en-tête du PDF)
        fin: externesFin.value || (externesDebut.value ? jourLocal() : undefined),
        heureDebut: externesHeureDebut.value || undefined,
        heureFin: externesHeureFin.value || undefined,
        utilisateurId: externesUtilisateurId.value || undefined,
      },
    })
    rapportExternes.value = data
  } catch {
    rapportExternes.value = RAPPORT_EXT_VIDE
  }
}

/** Libellé du règlement d'une ordonnance externe (rapport, exports). */
function reglementExterne(o) {
  if (o.statutPaiement === 'ANNULE') return 'Annulé'
  if (o.type === 'CREDIT') return o.regleLe ? 'Crédit réglé' : 'Crédit'
  if (o.type === 'CAS_SOCIAL') return 'Cas social'
  return labelMode(o.modePaiement)
}

function lignesRapportExternes() {
  return rapportExternes.value.lignes.map((o) => ({
    numero: o.numero,
    date: o.createdAt,
    client: o.client,
    type: o.avecAssurance ? 'Avec assurance' : 'Sans assurance',
    prescripteur: [o.prescripteur, o.etablissement].filter(Boolean).join(' — ') || '—',
    medicaments: o.medicaments.map((m) => `${m.nom} × ${m.quantite}`).join(', '),
    montant: o.montantTotal,
    assurance: o.montantAssurance > 0 ? `${o.assurance} (${o.tauxAssurance} %) : ${montantEtat(o.montantAssurance)}` : '—',
    reglement: reglementExterne(o),
    recu: o.numeroRecu ?? '—',
  }))
}

const COLONNES_EXTERNES = {
  colonnes: ['N°', 'Date', 'Patient / client', 'Type', 'Prescripteur', 'Médicaments', 'Total', 'Assurance (part en FCFA)', 'Règlement', 'Reçu'],
  champs: ['numero', 'date', 'client', 'type', 'prescripteur', 'medicaments', 'montant', 'assurance', 'reglement', 'recu'],
}

function exporterExternesExcel() {
  const lignes = lignesRapportExternes().map((l) => {
    const ligne = {}
    COLONNES_EXTERNES.champs.forEach((c, i) => {
      ligne[COLONNES_EXTERNES.colonnes[i]] = c === 'date' ? formatDateHeure(l.date) : l[c]
    })
    return ligne
  })
  exporterXlsx({
    nomFichier: `ordonnances-externes-${new Date().toISOString().slice(0, 10)}`,
    titre: 'Rapport des ordonnances externes',
    periode: periodeExternes(),
    feuille: 'Ordonnances externes',
    objets: lignes,
    types: { 'N°': 'centre', Date: 'centre', Type: 'centre', Total: 'montant', Reçu: 'centre' },
    total: ['Total'],
  })
}

/** Ajoute heures et utilisateur filtrés au libellé de période (PDF). */
function libellePeriodeExternes(base) {
  let txt = base
  if (externesHeureDebut.value || externesHeureFin.value) {
    txt += ` (${externesHeureDebut.value || '00:00'} → ${externesHeureFin.value || '23:59'})`
  }
  const u = externesVendeurs.value.find((v) => String(v.id) === externesUtilisateurId.value)
  if (u) txt += ` — Utilisateur : ${u.nom}`
  return txt
}

function periodeExternes() {
  const jour = (iso) => iso.split('-').reverse().join('/')
  const aujourdhui = new Date().toLocaleDateString('fr-FR')
  const debut = externesDebut.value ? jour(externesDebut.value) : aujourdhui
  const fin = externesFin.value ? jour(externesFin.value) : aujourdhui
  return libellePeriodeExternes(debut === fin ? debut : `du ${debut} au ${fin}`)
}

function imprimerExternesPdf() {
  const lignes = lignesRapportExternes()
  imprimerZone({
    titre: 'Rapport des ordonnances externes',
    periode: periodeExternes(),
    colonnes: COLONNES_EXTERNES.colonnes,
    champs: COLONNES_EXTERNES.champs,
    lignes,
    sommes: sommesColonnes(lignes),
  })
}

/** Recalcule les seuils automatiques (consommation 60 j ÷ 120) de tous les médicaments. */
async function recalculerSeuils() {
  try {
    const { data } = await http.post('/pharmacie/seuils/recalculer', null, {
      params: { cliniqueId: cliniqueId.value },
    })
    toastSuccess(`${data.recalcules} seuil(s) recalculé(s) — consommation 60 j ÷ 120.`)
    await chargerStocks()
    await chargerAlertes()
  } catch (e) {
    toastError(e.response?.data?.message || 'Recalcul impossible.')
  }
}

// Stocks
const stocks = ref([])
const alertes = ref({ stockBas: [], peremptions: [] })
const filtreStock = ref('')
let stockTimer = null

// ── Sous-onglets Stock : Entrée / Inventaire (par lot) / Mouvements / Par fournisseur ──
const sousOnglet = ref('entree')
const tousLots = ref([])
const inventaireSaisies = ref({})
// Corrections du n° de lot et de la péremption par lot : { [lotId]: { numeroLot, datePeremption } }
const correctionsLots = ref({})
const mouvementMedId = ref(null)
const mouvements = ref([])

const optionsStocks = computed(() =>
  stocks.value.map((m) => ({ value: m.id, label: `${m.nom}${m.dosage ? ` (${m.dosage})` : ''}` })),
)

/** Lots du produit (liste Inventaire). */
function lotsDe(medicamentId) {
  return tousLots.value.filter((l) => l.medicamentId === medicamentId)
}

// ── Légende des couleurs de stock (mêmes seuils que statutStock côté serveur) ──
// SD = stock disponible ; Qs = consommation moyenne par jour sur 30 jours (colonne Seuil)
const LEGENDE_STOCK = [
  { code: 'RUPTURE', libelle: 'Rupture', couleur: '#dc2626', regle: 'stock à 0' },
  { code: 'SOUS_STOCK', libelle: 'Sous stock', couleur: '#eab308', regle: 'moins de 5 jours de stock' },
  { code: 'BIEN_STOCKE', libelle: 'Bien stocké', couleur: '#16a34a', regle: '5 à 20 jours de stock' },
  { code: 'SURSTOCK', libelle: 'Surstock', couleur: '#2563eb', regle: 'plus de 20 jours de stock' },
  { code: 'SANS_CONSOMMATION', libelle: 'Sans consommation', couleur: '#111827', regle: 'aucune sortie en 30 jours' },
]
// Filtre du tableau Entrée par couleur (clic sur la légende ; re-clic = tout afficher)
const filtreStatutStock = ref(null)
const stocksEntree = computed(() =>
  filtreStatutStock.value ? stocks.value.filter((m) => m.statutStock?.code === filtreStatutStock.value) : stocks.value,
)
const nbParStatutStock = computed(() => {
  const nb = {}
  for (const m of stocks.value) {
    const c = m.statutStock?.code
    if (c) nb[c] = (nb[c] ?? 0) + 1
  }
  return nb
})

// ── Filtres de l'onglet Inventaire ──
const INV_ETATS = [
  { v: 'TOUS', l: 'Tous' },
  { v: 'PERIMES', l: 'Périmés' },
  { v: 'PROCHES', l: 'Péremption ≤ 30 j' },
  { v: 'ZERO', l: 'Stock à zéro' },
  { v: 'SANS_LOT', l: 'Stock sans lot' },
  { v: 'SOUS_SEUIL', l: 'Sous le seuil' },
]
const INV_COMPTAGES = [
  { v: 'TOUS', l: 'Tous' },
  { v: 'NON_COMPTES', l: 'Non comptés' },
  { v: 'COMPTES', l: 'Comptés' },
  { v: 'ECART', l: 'Avec écart' },
]
const invLot = ref('')
const invEtat = ref('TOUS')
const invComptage = ref('TOUS')
// Par défaut : le produit au plus grand stock total en haut
const INV_TRI_DEFAUT = 'STOCK_HAUT'
const invTri = ref(INV_TRI_DEFAUT)
const invFiltreActif = computed(
  () => !!invLot.value.trim() || invEtat.value !== 'TOUS' || invComptage.value !== 'TOUS' || invTri.value !== INV_TRI_DEFAUT,
)
function effacerFiltresInventaire() {
  invLot.value = ''
  invEtat.value = 'TOUS'
  invComptage.value = 'TOUS'
  invTri.value = INV_TRI_DEFAUT
}

const lotCompte = (l) => inventaireSaisies.value[l.id] !== undefined && inventaireSaisies.value[l.id] !== ''
const datePeremptionMs = (l) => (l.datePeremption ? new Date(l.datePeremption).getTime() : Infinity)

function lotVisible(l) {
  const rechercheLot = invLot.value.trim().toUpperCase()
  if (rechercheLot && !String(l.numeroLot ?? '').toUpperCase().includes(rechercheLot)) return false
  const maintenant = Date.now()
  const peremption = datePeremptionMs(l)
  if (invEtat.value === 'PERIMES' && !(peremption < maintenant)) return false
  if (invEtat.value === 'PROCHES' && !(peremption >= maintenant && peremption <= maintenant + 30 * 86400000)) return false
  if (invEtat.value === 'ZERO' && l.quantiteRestante !== 0) return false
  // Lots épuisés masqués (ils encombraient la fiche) : visibles seulement avec le filtre « Stock à zéro »
  if (invEtat.value !== 'ZERO' && l.quantiteRestante <= 0) return false
  if (invComptage.value === 'NON_COMPTES' && lotCompte(l)) return false
  if (invComptage.value === 'COMPTES' && !lotCompte(l)) return false
  if (invComptage.value === 'ECART' && ecartLot(l) === 0) return false
  return true
}

/** Produits et lots affichés dans l'Inventaire, après filtres et tri. */
const produitsInventaire = computed(() => {
  // Sans filtre sur les lots, les produits sans lot restent affichés (comme avant)
  const filtreLots = !!invLot.value.trim() || ['PERIMES', 'PROCHES', 'ZERO'].includes(invEtat.value) || invComptage.value !== 'TOUS'
  let liste = stocks.value
    // « Sous le seuil » : même règle que l'alerte « Stock bas » (calculée par le serveur)
    .filter((m) => invEtat.value !== 'SOUS_SEUIL' || m.alerteStock)
    .filter((m) => invEtat.value !== 'SANS_LOT' || stockSansLot(m) > 0)
    .map((m) => ({ m, lots: lotsDe(m.id).filter(lotVisible) }))
    .filter((p) => p.lots.length > 0 || !filtreLots)
  const plusProche = (p) => Math.min(...p.lots.map(datePeremptionMs))
  const plusGrandEcart = (p) => Math.max(0, ...p.lots.map((l) => Math.abs(ecartLot(l))))
  if (invTri.value === 'PEREMPTION') {
    liste = liste.map((p) => ({ ...p, lots: [...p.lots].sort((a, b) => datePeremptionMs(a) - datePeremptionMs(b)) }))
    liste.sort((a, b) => plusProche(a) - plusProche(b))
  } else if (invTri.value === 'STOCK_HAUT') {
    // Plus grand stock total d'abord ; à égalité, ordre alphabétique
    liste = [...liste].sort((a, b) => b.m.stock - a.m.stock || a.m.nom.localeCompare(b.m.nom, 'fr'))
  } else if (invTri.value === 'STOCK') {
    liste = [...liste].sort((a, b) => a.m.stock - b.m.stock)
  } else if (invTri.value === 'ECART') {
    liste = [...liste].sort((a, b) => plusGrandEcart(b) - plusGrandEcart(a))
  } else {
    liste = [...liste].sort((a, b) => a.m.nom.localeCompare(b.m.nom, 'fr'))
  }
  return liste
})

function ecartLot(l) {
  const saisie = inventaireSaisies.value[l.id]
  if (saisie === undefined || saisie === '') return 0
  return Number(saisie) - l.quantiteRestante
}

/** Nombre de lots épuisés (stock à 0) d'un produit, masqués dans l'inventaire. */
function nbLotsVides(medicamentId) {
  return lotsDe(medicamentId).filter((l) => l.quantiteRestante <= 0).length
}

/**
 * Recharge les lots en gardant les quantités déjà comptées et les corrections en cours
 * (après l'ajout d'un lot pendant l'inventaire).
 */
async function rafraichirLotsInventaire() {
  try {
    const { data } = await http.get('/pharmacie/lots', { params: { cliniqueId: cliniqueId.value } })
    tousLots.value = data ?? []
  } catch {
    return
  }
  const corrections = { ...correctionsLots.value }
  for (const l of tousLots.value) {
    if (!corrections[l.id]) corrections[l.id] = { numeroLot: l.numeroLot, datePeremption: jourIso(l.datePeremption) }
  }
  correctionsLots.value = corrections
}

// Lot dont on corrige le fournisseur depuis l'inventaire
const lotFournisseur = ref(null)
/** Mise à jour sur place : les quantités déjà comptées ne sont pas perdues. */
function apresFournisseurLot({ ids, fournisseur }) {
  for (const l of tousLots.value) if (ids.includes(l.id)) l.fournisseur = fournisseur
  lotFournisseur.value = null
}

/** Charge tous les lots de la clinique (groupés par produit). */
async function chargerInventaireLots() {
  tousLots.value = []
  inventaireSaisies.value = {}
  try {
    const { data } = await http.get('/pharmacie/lots', {
      params: { cliniqueId: cliniqueId.value },
    })
    tousLots.value = data ?? []
  } catch {
    tousLots.value = []
  }
  correctionsLots.value = Object.fromEntries(
    tousLots.value.map((l) => [l.id, { numeroLot: l.numeroLot, datePeremption: jourIso(l.datePeremption) }]),
  )
}

/** « 2027-05-31T00:00:00.000Z » → « 2027-05-31 » */
function jourIso(date) {
  return date ? String(date).slice(0, 10) : ''
}

function quantiteSaisie(l) {
  const s = inventaireSaisies.value[l.id]
  return s !== '' && s !== undefined && s !== null
}

/** N° de lot ou péremption différents de ceux enregistrés. */
function lotCorrige(l) {
  const c = correctionsLots.value[l.id]
  if (!c) return false
  return c.numeroLot.trim() !== l.numeroLot || (c.datePeremption && c.datePeremption !== jourIso(l.datePeremption))
}

function lotAValider(l) {
  return quantiteSaisie(l) || lotCorrige(l)
}

/** Ligne envoyée à l'API : stock compté (inchangé s'il n'est pas saisi) + corrections du lot. */
function ligneInventaire(l) {
  const c = correctionsLots.value[l.id]
  const ligne = {
    lotId: l.id,
    quantiteReelle: quantiteSaisie(l) ? Number(inventaireSaisies.value[l.id]) : l.quantiteRestante,
  }
  if (lotCorrige(l)) {
    ligne.numeroLot = c.numeroLot.trim()
    ligne.datePeremption = c.datePeremption || undefined
  }
  return ligne
}

/** Nombre de lots avec une quantité réelle saisie (inventaire). */
const nbSaisies = computed(() => tousLots.value.filter(lotAValider).length)

/** Valide d'un coup toutes les quantités réelles saisies. */
async function validerInventaireGlobal() {
  const lignes = tousLots.value.filter(lotAValider).map(ligneInventaire)
  if (lignes.length === 0) return
  if (lignes.some((l) => l.numeroLot === '')) {
    toastError('Le numéro de lot ne peut pas être vide.')
    return
  }
  const reponse = await Swal.fire({
    title: `Valider tout l'inventaire ?`,
    text: `${lignes.length} lot(s) seront ajustés.`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Oui, valider',
    cancelButtonText: 'Annuler',
    confirmButtonColor: '#16a34a',
  })
  if (!reponse.isConfirmed) return
  try {
    const { data } = await http.post('/pharmacie/lots/inventaire-multiple', { lignes })
    toastSuccess(`${data.ajustes} lot(s) ajusté(s) sur ${data.total}.`)
    await chargerInventaireLots()
    await chargerStocks()
    await chargerAlertes()
  } catch (e) {
    toastError(e.response?.data?.message || 'Inventaire impossible.')
  }
}

// ── Fiche d'inventaire (récapitulatif imprimable) ──
const aujourdhuiIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const ficheInvVisible = ref(false)
const ficheInvChargement = ref(false)
const ficheInvDebut = ref(aujourdhuiIso())
const ficheInvFin = ref(aujourdhuiIso())
const FICHE_INV_VIDE = {
  lignes: [],
  resume: { lotsComptes: 0, lotsConformes: 0, lotsAvecEcart: 0, manquants: 0, excedents: 0, valeurEcarts: 0, agents: [] },
}
const ficheInv = ref(FICHE_INV_VIDE)

// Filtre par fournisseur : le résumé est recalculé sur les lignes affichées
const SANS_FOURNISSEUR = 'Fournisseur non renseigné'
const fournisseurFiche = (l) => l.fournisseur?.toUpperCase() || SANS_FOURNISSEUR
const ficheInvFournisseur = ref('')
const ficheInvFournisseurs = computed(() =>
  [...new Set(ficheInv.value.lignes.map(fournisseurFiche))].sort((a, b) => a.localeCompare(b, 'fr')),
)
const ficheInvAffichee = computed(() => {
  if (!ficheInvFournisseur.value) return ficheInv.value
  const lignes = ficheInv.value.lignes.filter((l) => fournisseurFiche(l) === ficheInvFournisseur.value)
  const somme = (liste, champ) => liste.reduce((s, l) => s + l[champ], 0)
  const avecEcart = lignes.filter((l) => l.ecart !== 0)
  return {
    lignes,
    resume: {
      lotsComptes: lignes.length,
      lotsAvecEcart: avecEcart.length,
      lotsConformes: lignes.length - avecEcart.length,
      manquants: somme(avecEcart.filter((l) => l.ecart < 0), 'ecart'),
      excedents: somme(avecEcart.filter((l) => l.ecart > 0), 'ecart'),
      valeurEcarts: somme(lignes, 'valeurEcart'),
      agents: [...new Set(lignes.map((l) => l.par))],
    },
  }
})

async function chargerFicheInventaire() {
  ficheInvChargement.value = true
  try {
    const { data } = await http.get('/pharmacie/inventaires/fiche', {
      params: { cliniqueId: cliniqueId.value, debut: ficheInvDebut.value, fin: ficheInvFin.value },
    })
    ficheInv.value = data
    if (!ficheInvFournisseurs.value.includes(ficheInvFournisseur.value)) ficheInvFournisseur.value = ''
  } catch (e) {
    ficheInv.value = FICHE_INV_VIDE
    toastError(e.response?.data?.message || "Fiche d'inventaire indisponible.")
  } finally {
    ficheInvChargement.value = false
  }
}

function ouvrirFicheInventaire() {
  ficheInvVisible.value = true
  chargerFicheInventaire()
}

function imprimerFicheInventaire() {
  const jour = (iso) => iso.split('-').reverse().join('/')
  const periode =
    ficheInvDebut.value === ficheInvFin.value
      ? `Inventaire du ${jour(ficheInvDebut.value)}`
      : `Inventaire du ${jour(ficheInvDebut.value)} au ${jour(ficheInvFin.value)}`
  imprimerZone({
    type: 'inventaire',
    periode: ficheInvFournisseur.value ? `${periode} — Fournisseur : ${ficheInvFournisseur.value}` : periode,
  })
}

async function validerInventaireLot(l) {
  if (!lotAValider(l)) return
  const ligne = ligneInventaire(l)
  if (ligne.numeroLot === '') {
    toastError('Le numéro de lot ne peut pas être vide.')
    return
  }
  try {
    await http.post(`/pharmacie/lots/${l.id}/inventaire`, ligne)
    toastSuccess(
      quantiteSaisie(l)
        ? `Lot ${ligne.numeroLot ?? l.numeroLot} : stock ajusté à ${ligne.quantiteReelle}.`
        : `Lot ${ligne.numeroLot ?? l.numeroLot} : n° de lot / péremption corrigés.`,
    )
    inventaireSaisies.value = { ...inventaireSaisies.value, [l.id]: '' }
    await chargerInventaireLots()
    await chargerStocks()
    await chargerAlertes()
  } catch (e) {
    toastError(e.response?.data?.message || 'Inventaire impossible.')
  }
}

// ── Récapitulatif des sorties (onglet Mouvements) ──
const vueMouvements = ref('recap') // 'recap' | 'produit' | 'entrees' | 'ajustements'
const sortiesDebut = ref('')
// Filtres facultatifs : heures et utilisateur
const sortiesHeureDebut = ref('')
const sortiesHeureFin = ref('')
const sortiesUtilisateur = ref('')
const sortiesFin = ref('')
const sortiesProduits = ref([])
const sortiesCategorie = ref('TOUS')
const RECAP_SORTIES_VIDE = {
  lignes: [],
  totaux: { produits: 0, entrees: 0, dispense: 0, retire: 0, total: 0, ecartInventaire: 0, valeur: 0 },
}
const recapSorties = ref(RECAP_SORTIES_VIDE)
const aideRecapVisible = ref(false) // fenêtre « Comprendre le tableau »

async function chargerRecapSorties() {
  try {
    const { data } = await http.get('/pharmacie/sorties', {
      params: {
        cliniqueId: cliniqueId.value,
        debut: sortiesDebut.value || undefined,
        fin: sortiesFin.value || undefined,
        heureDebut: sortiesHeureDebut.value || undefined,
        heureFin: sortiesHeureFin.value || undefined,
        utilisateurId: sortiesUtilisateur.value || undefined,
        medicamentIds: sortiesProduits.value.length ? sortiesProduits.value.join(',') : undefined,
        categorie: sortiesCategorie.value,
      },
    })
    recapSorties.value = data
  } catch (e) {
    recapSorties.value = RECAP_SORTIES_VIDE
    toastError(e.response?.data?.message || 'Chargement des sorties impossible.')
  }
}

function nomProduitSortie(l) {
  return [l.nom, l.dosage, l.forme].filter(Boolean).join(' ')
}

function libelleUnite(u) {
  return u === 'PLAQUE' ? 'Plaque' : u === 'BOITE' ? 'Boîte' : u || '—'
}

function libellePeriodeSorties() {
  const jour = (iso) => iso.split('-').reverse().join('/')
  const aujourdhui = new Date().toLocaleDateString('fr-FR')
  const debut = sortiesDebut.value ? jour(sortiesDebut.value) : aujourdhui
  const fin = sortiesFin.value ? jour(sortiesFin.value) : aujourdhui
  return debut === fin ? `le ${debut}` : `du ${debut} au ${fin}`
}

const COLONNES_SORTIES = {
  colonnes: [
    'Produit', 'Unité', 'Stock début', 'Entrées', 'Délivré', 'Retiré', 'Total sorti', 'Nb sorties',
    'Écart inventaire', 'Autres mouvements', 'Stock actuel', 'Valeur au prix de vente',
  ],
  champs: [
    'produit', 'unite', 'stockDebut', 'entrees', 'dispense', 'retire', 'totalSorti', 'nbSorties',
    'ecart', 'autresMouvements', 'stockActuel', 'montant',
  ],
}
// Formule : à l'écran, dans le PDF et l'Excel. Son explication : PDF et Excel seulement
// (à l'écran, elle est dans la fenêtre AideRecapSorties)
const FORMULE_STOCK =
  'Stock actuel = Stock début + Entrées − Total sorti + Écart inventaire + Autres mouvements'
const EXPLICATION_FORMULE_STOCK =
  'Stock actuel : stock au moment de la consultation. Stock début : stock juste avant la période, recalculé à partir du stock actuel. ' +
  "Autres mouvements : enregistrés après la période, ou par d'autres utilisateurs si un utilisateur est choisi."
// Formules écrites dans l'Excel (chaque {champ} devient la cellule de la même ligne)
const FORMULES_EXCEL_SORTIES = {
  totalSorti: '{dispense}+{retire}',
  stockActuel: '{stockDebut}+{entrees}-{totalSorti}+{ecart}+{autresMouvements}',
}

function lignesRecapSorties() {
  return recapSorties.value.lignes.map((l) => ({
    produit: nomProduitSortie(l) + (l.consommable ? ' (consommable)' : ''),
    unite: libelleUnite(l.unite),
    stockDebut: l.stockDebut,
    entrees: l.entrees,
    dispense: l.dispense,
    retire: l.retire,
    totalSorti: l.total,
    nbSorties: l.nbSorties,
    ecart: l.ecartInventaire,
    autresMouvements: l.autresMouvements,
    stockActuel: l.stockActuel,
    montant: l.valeur,
  }))
}

function exporterSortiesExcel() {
  const t = recapSorties.value.totaux
  const aujourdhui = new Date().toISOString().slice(0, 10)
  return exporterMouvementsXlsx({
    ...COLONNES_SORTIES,
    titre: 'Récapitulatif des sorties de la pharmacie',
    feuille: 'Sorties',
    periode: libellePeriodeSorties(),
    lignes: lignesRecapSorties(),
    note: `${FORMULE_STOCK}\n${EXPLICATION_FORMULE_STOCK}`,
    formules: FORMULES_EXCEL_SORTIES,
    // Pas de total pour les stocks, « Nb sorties » ni « Autres mouvements », comme à l'écran
    total: {
      produit: `TOTAL (${t.produits} produit(s))`,
      entrees: t.entrees,
      dispense: t.dispense,
      retire: t.retire,
      totalSorti: t.total,
      ecart: t.ecartInventaire,
      montant: t.valeur,
    },
    nomFichier: `sorties-pharmacie-${sortiesDebut.value || aujourdhui}_${sortiesFin.value || aujourdhui}`,
  })
}

// Mise en forme Excel des colonnes de l'onglet Mouvements (texte par défaut)
const TYPES_EXCEL_MOUVEMENTS = {
  date: 'date',
  unite: 'centre',
  stockDebut: 'nombre',
  entrees: 'nombre',
  dispense: 'nombre',
  retire: 'nombre',
  totalSorti: 'nombre',
  nbSorties: 'nombre',
  stockActuel: 'nombre',
  ecart: 'signe',
  autresMouvements: 'signe',
  quantite: 'signe',
  montant: 'montant',
}

/** Export Excel mis en forme de l'onglet Mouvements. */
async function exporterMouvementsXlsx({ colonnes, champs, lignes, total, formules = {}, ...options }) {
  try {
    await telechargerExcel({
      ...options,
      clinique: cliniqueNom.value,
      colonnes: champs.map((c, i) => ({
        cle: c,
        titre: colonnes[i],
        type: TYPES_EXCEL_MOUVEMENTS[c],
        formule: formules[c],
      })),
      lignes: lignes.map((l) => champs.map((c) => l[c])),
      total: champs.map((c) => total[c]),
    })
    toastSuccess(`${lignes.length} ligne(s) exportée(s) en Excel.`)
  } catch (e) {
    console.error(e)
    toastError('Export Excel impossible.')
  }
}

function imprimerSortiesPdf() {
  const lignes = lignesRecapSorties()
  imprimerZone({
    titre: 'Récapitulatif des sorties de la pharmacie',
    periode: libellePeriodeSorties(),
    note: `${FORMULE_STOCK}. ${EXPLICATION_FORMULE_STOCK}`,
    colonnes: COLONNES_SORTIES.colonnes,
    champs: COLONNES_SORTIES.champs,
    lignes,
    sommes: sommesColonnes(lignes),
  })
}

// ── Entrées de stock / ajustements (onglet Mouvements) ──
const LIBELLES_TYPE_MVT = {
  ENTREE: 'Entrée de stock',
  SORTIE: 'Délivrance',
  INVENTAIRE: 'Ajustement (inventaire)',
  RETRAIT: 'Ajustement (retrait)',
}
const isoJour = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// Par défaut : du 1er du mois à aujourd'hui
const mvtDebut = ref(isoJour(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
// Filtres facultatifs : heures et utilisateur
const mvtHeureDebut = ref('')
const mvtHeureFin = ref('')
const mvtUtilisateur = ref('')
const mvtFin = ref(isoJour(new Date()))
const mvtProduits = ref([])
const mvtSens = ref('TOUS')
const mvtOrigine = ref('TOUS')
const MVT_VIDE = {
  lignes: [],
  totaux: { operations: 0, produits: 0, quantite: 0, valeur: 0, nbPlus: 0, quantitePlus: 0, nbMoins: 0, quantiteMoins: 0 },
}
const mvtStock = ref(MVT_VIDE)

function periodeMvt(p) {
  const auj = new Date()
  mvtFin.value = isoJour(auj)
  mvtDebut.value = p === 'mois' ? isoJour(new Date(auj.getFullYear(), auj.getMonth(), 1)) : isoJour(auj)
  chargerMouvementsStock()
}

async function chargerMouvementsStock() {
  const nature = vueMouvements.value === 'ajustements' ? 'AJUSTEMENTS' : 'ENTREES'
  try {
    const { data } = await http.get('/pharmacie/mouvements-stock', {
      params: {
        cliniqueId: cliniqueId.value,
        nature,
        debut: mvtDebut.value || undefined,
        fin: mvtFin.value || undefined,
        heureDebut: mvtHeureDebut.value || undefined,
        heureFin: mvtHeureFin.value || undefined,
        utilisateurId: mvtUtilisateur.value || undefined,
        medicamentIds: mvtProduits.value.length ? mvtProduits.value.join(',') : undefined,
        sens: nature === 'AJUSTEMENTS' && mvtSens.value !== 'TOUS' ? mvtSens.value : undefined,
        origine: nature === 'AJUSTEMENTS' && mvtOrigine.value !== 'TOUS' ? mvtOrigine.value : undefined,
      },
    })
    mvtStock.value = data
  } catch (e) {
    mvtStock.value = MVT_VIDE
    toastError(e.response?.data?.message || 'Chargement des mouvements impossible.')
  }
}

function libellePeriodeMvt() {
  const jour = (iso) => iso.split('-').reverse().join('/')
  const aujourdhui = new Date().toLocaleDateString('fr-FR')
  const debut = mvtDebut.value ? jour(mvtDebut.value) : aujourdhui
  const fin = mvtFin.value ? jour(mvtFin.value) : aujourdhui
  return debut === fin ? `le ${debut}` : `du ${debut} au ${fin}`
}

function lignesMvtExport() {
  const entrees = vueMouvements.value === 'entrees'
  return mvtStock.value.lignes.map((l) => ({
    date: l.date,
    produit: l.produit,
    lot: l.lot,
    detail: entrees ? (l.fournisseur || '—') : l.quantite > 0 ? '+ Positif' : '− Négatif',
    quantite: l.quantite,
    origine: l.origine,
    montant: l.valeur,
    par: l.par,
  }))
}

function colonnesMvt() {
  const entrees = vueMouvements.value === 'entrees'
  return {
    colonnes: ['Date', 'Produit', 'Lot', entrees ? 'Fournisseur' : 'Sens', 'Quantité', entrees ? 'Origine' : 'Nature', 'Valeur', 'Par'],
    champs: ['date', 'produit', 'lot', 'detail', 'quantite', 'origine', 'montant', 'par'],
  }
}

function exporterMvtExcel() {
  const entrees = vueMouvements.value === 'entrees'
  const t = mvtStock.value.totaux
  const aujourdhui = isoJour(new Date())
  return exporterMouvementsXlsx({
    ...colonnesMvt(),
    titre: entrees ? 'Entrées de stock — pharmacie' : 'Ajustements de stock (+ / −) — pharmacie',
    feuille: entrees ? 'Entrées' : 'Ajustements',
    periode: libellePeriodeMvt(),
    lignes: lignesMvtExport(),
    total: {
      date: 'TOTAL',
      produit: `${t.produits} produit(s), ${t.operations} opération(s)`,
      quantite: t.quantite,
      montant: t.valeur,
    },
    nomFichier: `${entrees ? 'entrees-stock' : 'ajustements-stock'}-${mvtDebut.value || aujourdhui}_${mvtFin.value || aujourdhui}`,
  })
}

function imprimerMvtPdf() {
  const { colonnes, champs } = colonnesMvt()
  const lignes = lignesMvtExport()
  imprimerZone({
    titre: vueMouvements.value === 'entrees' ? 'Entrées de stock — pharmacie' : 'Ajustements de stock (+ / −) — pharmacie',
    periode: libellePeriodeMvt(),
    colonnes,
    champs,
    lignes,
    sommes: sommesColonnes(lignes),
  })
}

// Historique d'un produit : données du jour par défaut
const prodDebut = ref(jourLocal())
const prodFin = ref(jourLocal())
const prodHeureDebut = ref('')
const prodHeureFin = ref('')
const prodUtilisateur = ref('')
const prodType = ref('')

function ouvrirHistoriqueProduit() {
  vueMouvements.value = 'produit'
  prodDebut.value = jourLocal()
  prodFin.value = jourLocal()
  chargerMouvementsMed()
}

async function chargerMouvementsMed() {
  mouvements.value = []
  if (!mouvementMedId.value) return
  try {
    const { data } = await http.get(`/pharmacie/mouvements/${mouvementMedId.value}`, {
      params: {
        // Aucune date = aujourd'hui
        debut: prodDebut.value || (prodFin.value ? undefined : jourLocal()),
        fin: prodFin.value || undefined,
        heureDebut: prodHeureDebut.value || undefined,
        heureFin: prodHeureFin.value || undefined,
        utilisateurId: prodUtilisateur.value || undefined,
        type: prodType.value || undefined,
      },
    })
    mouvements.value = data
  } catch {
    mouvements.value = []
  }
}

async function chargerStocks() {
  try {
    const { data } = await http.get('/pharmacie/stocks', {
      params: { cliniqueId: cliniqueId.value, search: filtreStock.value || undefined },
    })
    stocks.value = data
  } catch {
    stocks.value = []
  }
}

function onRechercheStock() {
  clearTimeout(stockTimer)
  stockTimer = setTimeout(chargerStocks, 300)
}

async function chargerAlertes() {
  try {
    const { data } = await http.get('/pharmacie/alertes', { params: { cliniqueId: cliniqueId.value } })
    alertes.value = data
    if (data.stockBas.length === 0 && data.peremptions.length === 0) {
      toastSuccess('Aucune alerte : stocks et péremptions OK.')
    }
  } catch {
    alertes.value = null
  }
}

const entreeVisible = ref(false)
const entreeCible = ref(null)
const entreeForm = reactive({})
const entreeEnCours = ref(false)
const entreeError = ref('')

// Vrai quand la modale d'entrée est ouverte par « Ajouter un lot » de l'inventaire
const entreeDepuisInventaire = ref(false)

function ouvrirAjoutLot(m) {
  ouvrirEntree(m)
  entreeDepuisInventaire.value = true
}

// Rattachement du stock sans lot : quantité maximale (0 = mode normal)
const entreeRattachement = ref(0)

/** Unités comptées dans le stock total mais rattachées à aucun lot (stock total − somme des lots). */
function stockSansLot(m) {
  if (!tousLots.value.length) return 0 // lots pas encore chargés
  const dansLots = lotsDe(m.id).reduce((s, l) => s + Math.max(0, l.quantiteRestante), 0)
  return Math.max(0, (m.stock ?? 0) - dansLots)
}

function ouvrirRattachement(m) {
  ouvrirAjoutLot(m)
  entreeRattachement.value = stockSansLot(m)
  entreeForm.quantite = entreeRattachement.value
}

function ouvrirEntree(m) {
  entreeDepuisInventaire.value = false
  entreeRattachement.value = 0
  entreeCible.value = m
  Object.keys(entreeForm).forEach((k) => delete entreeForm[k])
  Object.assign(entreeForm, { numeroLot: '', quantite: null, datePeremption: '', prixAchat: null, fournisseur: '' })
  entreeError.value = ''
  chargerFournisseurs()
  entreeVisible.value = true
}

async function confirmerEntree() {
  // La liste déroulante n'est pas un champ natif : « required » n'y a pas d'effet
  if (!entreeRattachement.value && !entreeForm.fournisseur?.trim()) {
    entreeError.value = 'Le fournisseur est obligatoire.'
    return
  }
  entreeEnCours.value = true
  entreeError.value = ''
  try {
    await http.post('/pharmacie/entrees', {
      medicamentId: entreeCible.value.id,
      ...entreeForm,
      ...(entreeDepuisInventaire.value ? { commentaire: "Lot ajouté depuis l'inventaire" } : {}),
      ...(entreeRattachement.value ? { rattacher: true } : {}),
    })
    // Fournisseur saisi librement : ajouté automatiquement à la liste
    if (entreeForm.fournisseur?.trim()) {
      try {
        await http.post('/fournisseurs', {
          cliniqueId: cliniqueId.value,
          libelle: entreeForm.fournisseur.trim(),
        })
      } catch {
        /* facultatif */
      }
    }
    entreeVisible.value = false
    toastSuccess(
      entreeRattachement.value
        ? 'Stock rattaché au lot (stock total inchangé).'
        : entreeDepuisInventaire.value
          ? 'Lot ajouté.'
          : 'Entrée de stock enregistrée.',
    )
    await chargerStocks()
    await chargerAlertes()
    if (entreeDepuisInventaire.value) await rafraichirLotsInventaire()
  } catch (e) {
    entreeError.value = e.response?.data?.message || 'Erreur lors de l\'entrée.'
  } finally {
    entreeEnCours.value = false
  }
}

// Fournisseurs (datalist de l'entrée de stock)
const fournisseurs = ref([])

async function chargerFournisseurs() {
  try {
    const { data } = await http.get('/fournisseurs', {
      params: { cliniqueId: cliniqueId.value },
    })
    fournisseurs.value = data ?? []
  } catch {
    fournisseurs.value = []
  }
}

const inventaireVisible = ref(false)
const inventaireCible = ref(null)
const inventaireQuantite = ref(null)
const inventaireCommentaire = ref('')

function ouvrirInventaire(m) {
  inventaireCible.value = m
  inventaireQuantite.value = m.stock
  inventaireCommentaire.value = ''
  inventaireVisible.value = true
}

async function confirmerInventaire() {
  try {
    await http.post('/pharmacie/inventaire', {
      medicamentId: inventaireCible.value.id,
      quantiteReelle: inventaireQuantite.value,
      commentaire: inventaireCommentaire.value,
    })
    inventaireVisible.value = false
    toastSuccess('Inventaire validé.')
    await chargerStocks()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de l\'inventaire.')
  }
}

const mouvementsVisible = ref(false)
const mouvementsCible = ref(null)
const mouvementsModal = ref([])

async function ouvrirMouvements(m) {
  mouvementsCible.value = m
  try {
    const { data } = await http.get(`/pharmacie/mouvements/${m.id}`)
    mouvementsModal.value = data
  } catch {
    mouvementsModal.value = []
  }
  mouvementsVisible.value = true
}

// Consommables
const consommables = ref([])
const mouvementConsomVisible = ref(false)
const mouvementCible = ref(null)
const mouvementType = ref('ENTREE')
const mouvementQuantite = ref(null)
const mouvementCommentaire = ref('')
const consomFormVisible = ref(false)
const consomForm = reactive({})

async function chargerConsommables() {
  try {
    const { data } = await http.get('/pharmacie/consommables', { params: { cliniqueId: cliniqueId.value } })
    consommables.value = data
  } catch {
    consommables.value = []
  }
}

function ouvrirMouvementConsommable(c, type) {
  mouvementCible.value = c
  mouvementType.value = type
  mouvementQuantite.value = null
  mouvementCommentaire.value = ''
  mouvementConsomVisible.value = true
}

async function confirmerMouvementConsommable() {
  try {
    await http.post(`/pharmacie/consommables/${mouvementCible.value.id}/mouvement`, {
      type: mouvementType.value,
      quantite: mouvementQuantite.value,
      commentaire: mouvementCommentaire.value,
    })
    mouvementConsomVisible.value = false
    toastSuccess('Mouvement enregistré.')
    await chargerConsommables()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors du mouvement.')
  }
}

function ouvrirConsommable() {
  Object.keys(consomForm).forEach((k) => delete consomForm[k])
  Object.assign(consomForm, { nom: '', unite: '', quantite: 0, seuilAlerte: 0 })
  consomFormVisible.value = true
}

async function confirmerConsommable() {
  try {
    await http.post('/pharmacie/consommables', {
      cliniqueId: cliniqueId.value,
      ...consomForm,
    })
    consomFormVisible.value = false
    toastSuccess('Consommable créé.')
    await chargerConsommables()
  } catch (e) {
    toastError(e.response?.data?.message || 'Erreur lors de la création.')
  }
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('fr-FR')
}
/** Date et heure séparées pour les reçus (heure actuelle si absente). */
function dateRecu(d) {
  return new Date(d ?? Date.now()).toLocaleDateString('fr-FR')
}
function heureRecu(d) {
  return new Date(d ?? Date.now()).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function formatDateHeure(d) {
  return new Date(d).toLocaleString('fr-FR')
}

// ── Péremptions ≤ 30 jours (badge + liste) ──
const nbPeremptions30 = ref(0)
const peremptions30 = ref([])
const peremptionsVisible = ref(false)

async function chargerPeremptions() {
  try {
    const { data } = await http.get('/pharmacie/peremptions', {
      params: { cliniqueId: cliniqueId.value, jours: 30 },
    })
    peremptions30.value = data ?? []
    nbPeremptions30.value = peremptions30.value.length
  } catch {
    nbPeremptions30.value = 0
  }
}

function ouvrirPeremptions() {
  peremptionsVisible.value = true
  chargerPeremptions()
}

// ── Stock bas (badge + liste) ──
const stockBasVisible = ref(false)

function ouvrirStockBas() {
  chargerAlertes()
  stockBasVisible.value = true
}

// ── Retrait de lot (retour fournisseur, périmé, casse, perte…) ──
const retraitVisible = ref(false)
const retraitCible = ref(null)
const retraitForm = reactive({ quantite: null, motif: '', commentaire: '' })
const retraitEnCours = ref(false)
const retraitError = ref('')

function ouvrirRetrait(l) {
  retraitCible.value = l
  retraitForm.quantite = l.quantiteRestante
  retraitForm.motif = ''
  retraitForm.commentaire = ''
  retraitError.value = ''
  retraitVisible.value = true
  peremptionsVisible.value = false
}

async function confirmerRetrait() {
  if (!retraitCible.value || !retraitForm.quantite || !retraitForm.motif) {
    retraitError.value = 'Renseignez la quantité et le motif.'
    return
  }
  retraitEnCours.value = true
  retraitError.value = ''
  try {
    await http.post(`/pharmacie/lots/${retraitCible.value.id}/retrait`, {
      quantite: retraitForm.quantite,
      motif: retraitForm.motif,
      commentaire: retraitForm.commentaire || undefined,
    })
    toastSuccess('Retrait enregistré — stock mis à jour.')
    retraitVisible.value = false
    await chargerStocks()
    await chargerInventaireLots()
    await chargerPeremptions()
    if (onglet.value === 'financier') await chargerFinancier()
  } catch (e) {
    retraitError.value = e.response?.data?.message || 'Retrait impossible.'
  } finally {
    retraitEnCours.value = false
  }
}

// ── Points financiers de la pharmacie ──
const financier = reactive({ recus: 0, vendus: 0, perdus: 0, correctifs: 0, restants: 0 })
const financierDebut = ref('')
// Filtres facultatifs : heures et utilisateur
const financierHeureDebut = ref('')
const financierHeureFin = ref('')
const financierUtilisateur = ref('')
const financierFin = ref('')
const retraits = ref([])

async function chargerFinancier() {
  try {
    const [f, r] = await Promise.all([
      http.get('/pharmacie/financier', {
        params: {
          cliniqueId: cliniqueId.value,
          debut: financierDebut.value || undefined,
          fin: financierFin.value || undefined,
          heureDebut: financierHeureDebut.value || undefined,
          heureFin: financierHeureFin.value || undefined,
        },
      }),
      http.get('/pharmacie/retraits', {
        params: {
          cliniqueId: cliniqueId.value,
          debut: financierDebut.value || undefined,
          fin: financierFin.value || undefined,
        },
      }),
    ])
    Object.assign(financier, f.data)
    retraits.value = r.data ?? []
  } catch {
    /* valeurs à zéro */
  }
}

function formatMontant(x) {
  return `${Number(x ?? 0).toLocaleString('fr-FR')} FCFA`
}

// ── Détail d'un bloc financier (modale + impression) ──
const detailFinancierVisible = ref(false)
const detailFinancierTitre = ref('')
const detailFinancierPeriode = ref('')
const detailFinancierChargement = ref(false)
const detailFinancierListe = ref([])
const detailFinancierColonnes = ref([])
const detailFinancierChamps = ref([])
const detailFinancierType = ref('')

const COLONNES_DETAIL = {
  recus: {
    titre: '📥 Médicaments reçus — détail',
    colonnes: ['Date', 'Médicament', 'Lot', 'Quantité', 'Prix achat', 'Montant'],
    champs: ['date', 'medicament', 'lot', 'quantite', 'prixAchat', 'montant'],
  },
  vendus: {
    titre: '📤 Médicaments vendus — détail',
    colonnes: ['Date', 'Patient', "N° d'ordre", 'Montant'],
    champs: ['date', 'patient', 'numeroOrdre', 'montant'],
  },
  perdus: {
    titre: '🗑️ Médicaments perdus — détail',
    colonnes: ['Date', 'Médicament', 'Motif', 'Quantité', 'Lot', 'Montant', 'Par'],
    champs: ['date', 'medicament', 'motif', 'quantite', 'lot', 'montant', 'par'],
  },
  correctifs: {
    titre: '🧮 Correctifs d’inventaire — détail',
    colonnes: ['Date', 'Médicament', 'Lot', 'Écart', 'Montant', 'Par'],
    champs: ['date', 'medicament', 'lot', 'ecart', 'montant', 'par'],
  },
  restants: {
    titre: '📦 Médicaments restants — détail',
    colonnes: ['Médicament', 'Lot', 'Péremption', 'Quantité', 'Prix achat', 'Montant'],
    champs: ['medicament', 'lot', 'peremption', 'quantite', 'prixAchat', 'montant'],
  },
}

function libellePeriode() {
  if (!financierDebut.value && !financierFin.value) return 'Toute la période'
  return `Du ${financierDebut.value || 'début'} au ${financierFin.value || "aujourd'hui"}`
}

async function ouvrirDetailFinancier(type) {
  detailFinancierType.value = type
  const def = COLONNES_DETAIL[type]
  detailFinancierTitre.value = def.titre
  detailFinancierPeriode.value = type === 'restants' ? 'Stock actuel (hors période)' : libellePeriode()
  detailFinancierColonnes.value = def.colonnes
  detailFinancierChamps.value = def.champs
  detailFinancierVisible.value = true
  detailFinancierChargement.value = true
  try {
    const { data } = await http.get('/pharmacie/financier/detail', {
      params: {
        cliniqueId: cliniqueId.value,
        type,
        debut: financierDebut.value || undefined,
        fin: financierFin.value || undefined,
        heureDebut: financierHeureDebut.value || undefined,
        heureFin: financierHeureFin.value || undefined,
      },
    })
    detailFinancierListe.value = data ?? []
  } catch {
    detailFinancierListe.value = []
  } finally {
    detailFinancierChargement.value = false
  }
}

// Colonnes des états PDF : montants à droite (devise dans le titre), nombres centrés
const CHAMPS_MONTANTS = ['montant', 'prixAchat']
const CHAMPS_NOMBRES = [
  'numero', 'numeroOrdre', 'quantite', 'ecart', 'stock', 'seuil', 'stockDebut', 'entrees', 'dispense', 'retire',
  'totalSorti', 'nbSorties', 'autresMouvements', 'stockActuel',
]
const classeEtat = (champ) =>
  CHAMPS_MONTANTS.includes(champ) ? 'etat-montant' : CHAMPS_NOMBRES.includes(champ) ? 'etat-nombre' : ''

function formatCellulePrint(v, champ) {
  if (v == null) return '—'
  if (CHAMPS_MONTANTS.includes(champ)) return montantEtat(v)
  if (champ === 'date' || (champ === 'peremption' && /^\d{4}-\d{2}-\d{2}/.test(v))) return formatDate(v)
  return v
}

// ── Exports Excel / PDF ──
async function exporterRetraitsExcel() {
  const lignes = retraits.value.map((r) => ({
    'Date': formatDateHeure(r.createdAt),
    'Médicament': `${r.medicament?.nom ?? ''} ${r.medicament?.dosage ?? ''}`.trim(),
    'Motif': r.reference ?? 'Retrait',
    'Quantité': r.quantite,
    'Lot': r.lot?.numeroLot ?? '—',
    'Par': r.utilisateur?.personnel
      ? `${r.utilisateur.personnel.nom} ${r.utilisateur.personnel.prenom}`
      : 'Système',
    'Commentaire': r.commentaire ?? '',
  }))
  await exporterXlsx({
    nomFichier: `retraits-pharmacie-${new Date().toISOString().slice(0, 10)}`,
    titre: 'Retraits de stock de la pharmacie',
    feuille: 'Retraits',
    objets: lignes,
    types: { Date: 'centre', Quantité: 'nombre', Lot: 'centre' },
    total: ['Quantité'],
  })
}

async function exporterDetailExcel() {
  const def = COLONNES_DETAIL[detailFinancierType.value]
  // Montants et quantités restent des nombres (format et totaux Excel)
  const TYPES_CHAMPS = { montant: 'montant', prixAchat: 'montant', quantite: 'nombre', ecart: 'signe', numeroOrdre: 'centre' }
  const NUMERIQUES = ['montant', 'prixAchat', 'quantite', 'ecart']
  const lignes = detailFinancierListe.value.map((l) => {
    const ligne = {}
    def.champs.forEach((c, i) => {
      if (NUMERIQUES.includes(c)) ligne[def.colonnes[i]] = l[c] == null ? null : Number(l[c])
      else if (['date', 'peremption'].includes(c) && l[c]) ligne[def.colonnes[i]] = formatDate(l[c])
      else ligne[def.colonnes[i]] = l[c] ?? '—'
    })
    return ligne
  })
  const types = {}
  def.champs.forEach((c, i) => {
    types[def.colonnes[i]] = TYPES_CHAMPS[c] ?? (['date', 'peremption', 'lot'].includes(c) ? 'centre' : 'texte')
  })
  await exporterXlsx({
    nomFichier: `detail-${detailFinancierType.value}-${new Date().toISOString().slice(0, 10)}`,
    titre: def.titre.replace(/^\S+\s/, ''), // sans l'emoji
    periode: detailFinancierPeriode.value,
    feuille: 'Détail',
    objets: lignes,
    types,
    total: def.champs
      .map((c, i) => (['montant', 'quantite', 'ecart'].includes(c) ? def.colonnes[i] : null))
      .filter(Boolean),
  })
}

async function exporterXlsx({ objets, types, total, ...options }) {
  try {
    await telechargerExcel({ clinique: cliniqueNom.value, ...options, ...depuisObjets(objets, types, { total }) })
    toastSuccess(`${objets.length} ligne(s) exportée(s) en Excel.`)
  } catch (e) {
    console.error(e)
    toastError('Export Excel impossible.')
  }
}

// Zone d'impression (PDF) générique
const printZone = ref(null)

/** Total (montant) de la liste affichée dans la modale de détail. */
const detailFinancierTotal = computed(() =>
  detailFinancierListe.value.reduce((s, l) => s + Number(l.montant ?? 0), 0),
)

/** Colonnes numériques : leur somme apparaît dans la ligne TOTAL. */
const CHAMPS_NUMERIQUES = ['quantite', 'ecart', 'montant', 'prixAchat', 'entrees', 'dispense', 'retire', 'totalSorti']

/** Somme de chaque colonne numérique du détail. */
const detailFinancierSums = computed(() => {
  const sommes = {}
  for (const c of CHAMPS_NUMERIQUES) {
    sommes[c] = detailFinancierListe.value.reduce((s, l) => s + Number(l[c] ?? 0), 0)
  }
  return sommes
})

/** Format d'une somme de colonne (montants en FCFA, quantités brutes). */
function formatCelluleSomme(v, champ) {
  if (champ === 'montant' || champ === 'prixAchat') return `${Number(v ?? 0).toLocaleString('fr-FR')} F`
  if (['entrees', 'dispense', 'retire', 'totalSorti'].includes(champ)) return `${v ?? 0}` // toujours positives
  return v > 0 ? `+${v}` : `${v}`
}

/** Attend le rendu de la zone d'impression avant window.print (sinon PDF vide). */
async function imprimerZone(zone) {
  printZone.value = zone
  await nextTick()
  setTimeout(() => window.print(), 350)
}

/** Sommes par colonne numérique d'une liste de lignes. */
function sommesColonnes(lignes) {
  const sommes = {}
  for (const c of CHAMPS_NUMERIQUES) {
    sommes[c] = lignes.reduce((s, l) => s + Number(l[c] ?? 0), 0)
  }
  return sommes
}

function imprimerRetraitsPdf() {
  const def = COLONNES_DETAIL.perdus
  const lignes = retraits.value.map((r) => ({
    date: r.createdAt,
    medicament: `${r.medicament?.nom ?? ''} ${r.medicament?.dosage ?? ''}`.trim(),
    motif: r.reference ?? 'Retrait',
    quantite: r.quantite,
    lot: r.lot?.numeroLot ?? '—',
    montant: Math.abs(r.quantite) * Number(r.lot?.prixAchat ?? 0),
    par: r.utilisateur?.personnel
      ? `${r.utilisateur.personnel.nom} ${r.utilisateur.personnel.prenom}`
      : 'Système',
  }))
  imprimerZone({
    titre: 'Rapport des retraits (périmés, pertes, casses…)',
    periode: libellePeriode(),
    colonnes: def.colonnes,
    champs: def.champs,
    lignes,
    sommes: sommesColonnes(lignes),
  })
}

function imprimerDetailPdf() {
  const def = COLONNES_DETAIL[detailFinancierType.value]
  imprimerZone({
    titre: def.titre,
    periode: detailFinancierPeriode.value,
    colonnes: def.colonnes,
    champs: def.champs,
    lignes: detailFinancierListe.value,
    sommes: { ...detailFinancierSums.value },
  })
}

/** Impression du détail des péremptions ≤ 30 jours. */
function imprimerPeremptionsPdf() {
  const lignes = peremptions30.value.map((l) => ({
    medicament: `${l.medicament?.nom ?? ''} ${l.medicament?.dosage ?? ''}`.trim(),
    lot: l.numeroLot,
    peremption: l.datePeremption,
    quantite: l.quantiteRestante,
  }))
  imprimerZone({
    titre: 'Lots dont la péremption arrive dans les 30 jours',
    periode: new Date().toLocaleDateString('fr-FR'),
    colonnes: ['Médicament', 'Lot', 'Péremption', 'Stock restant'],
    champs: ['medicament', 'lot', 'peremption', 'quantite'],
    lignes,
    sommes: sommesColonnes(lignes),
  })
}

/** Impression du détail des médicaments sous le seuil. */
function imprimerStockBasPdf() {
  const lignes = alertes.value.stockBas.map((m) => ({
    medicament: `${m.nom ?? ''} ${m.dosage ?? ''}`.trim(),
    stock: m.stock,
    seuil: m.seuilAlerte ?? 0,
    etat: m.stock <= 0 ? 'Rupture' : 'Sous stock',
  }))
  imprimerZone({
    titre: 'Médicaments sous le seuil',
    periode: new Date().toLocaleDateString('fr-FR'),
    colonnes: ['Médicament', 'Stock', 'Seuil', 'État'],
    champs: ['medicament', 'stock', 'seuil', 'etat'],
    lignes,
    sommes: sommesColonnes(lignes),
  })
}

// ── Actualisation temps réel : toutes les 30 secondes ──
let timerTempsReel = null
function demarrerTempsReel() {
  arreterTempsReel()
  timerTempsReel = setInterval(() => {
    chargerPeremptions()
    chargerAlertes()
    if (onglet.value === 'financier') chargerFinancier()
    if (onglet.value === 'stocks') chargerStocks()
  }, 30000)
}
function arreterTempsReel() {
  if (timerTempsReel) {
    clearInterval(timerTempsReel)
    timerTempsReel = null
  }
}

onMounted(() => {
  chargerStocks()
  chargerConsommables()
  chargerAlertes()
  if (voirOnglet('ordonnances')) chargerOrdonnancesAttente()
  if (voirOnglet('credits')) chargerCreditsPharma()
  chargerPeremptions()
  // Onglet d'ouverture : le premier autorisé
  if (onglet.value === 'financier') chargerFinancier()
  if (onglet.value === 'externes') chargerRapportExternes()
  demarrerTempsReel()
})
onUnmounted(() => {
  clearTimeout(rechercheTimer)
  clearTimeout(stockTimer)
  arreterTempsReel()
})
</script>

<style scoped>
.qte-input.qte-erreur {
  border-color: #dc2626;
  outline: 2px solid #fecaca;
}
.qte-message {
  display: block;
  color: #dc2626;
  font-weight: 600;
  margin-top: 2px;
}
.qte-demandee {
  font-weight: 700;
  white-space: nowrap;
}
.ajust-plus {
  color: #15803d;
}
.ajust-moins {
  color: #dc2626;
}
.btn-ajout-lot {
  margin-left: auto;
  font-weight: 700;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
}
.inventaire-sans-lot {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 8px 12px;
  padding: 8px 12px;
  background: #fef9c3;
  border: 1px solid #facc15;
  border-radius: 8px;
  font-size: 13px;
}
.btn-rattacher {
  background: #ca8a04;
  border-color: #ca8a04;
  color: #fff;
  font-weight: 700;
}
.btn-rattacher:hover {
  background: #a16207;
}
.inventaire-sans-lot span {
  flex: 1;
  min-width: 260px;
}
.lots-vides {
  font-size: 12px;
  font-style: italic;
}
.inventaire-aucun-lot {
  margin: 6px 0 4px;
  font-size: 13px;
}
.legende-stock {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin: 8px 0 10px;
  padding: 8px 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 12px;
}
.legende-titre {
  font-weight: 700;
}
.legende-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border: 2px solid transparent;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.legende-item:hover {
  background: #e2e8f0;
}
.legende-item.legende-active {
  background: #fff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.15);
}
.legende-nb {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #e2e8f0;
  font-size: 11px;
  font-weight: 700;
  text-align: center;
}
.legende-pastille {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 4px;
}
@media print {
  .legende-stock {
    display: none;
  }
}
.statut-stock-libelle {
  display: block;
  font-size: 11px;
  font-weight: 600;
}
.pharmacie-page {
  min-height: 100vh;
  background: linear-gradient(170deg, #ffffff 0%, #eef9f7 55%, #e3f4f0 100%);
  display: flex;
  flex-direction: column;
}
.pharmacie-header {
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
.btn-bascule {
  color: #1b3a1e;
  background: linear-gradient(135deg, #b5dc5f, #8bc34a);
  border-color: rgba(255, 255, 255, 0.35);
  font-weight: 700;
}
.btn-bascule:hover {
  filter: brightness(1.06);
}
.btn-cloture-garde {
  color: #fff;
  background: #b91c1c;
  border-color: #fecaca;
}
.btn-cloture-garde:hover {
  background: #991b1b;
}
.btn-back {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.45);
}
.btn-back:hover {
  background: rgba(255, 255, 255, 0.16);
}

.pharmacie-content {
  flex: 1;
  width: 100%;
  max-width: none;
  margin: 0 auto;
  padding: 20px 24px;
}

.tabs-nav {
  display: flex;
  gap: 6px;
  margin-bottom: 18px;
  border-bottom: 2px solid #d5eee9;
  flex-wrap: wrap;
}
.tab-btn {
  padding: 10px 20px;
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

.resultats {
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 8px;
  max-height: 260px;
  overflow-y: auto;
}
.resultats li {
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--border);
}
.resultats span {
  font-size: 12px;
  color: var(--text-muted);
}
.ordo-line {
  margin-top: 6px;
  padding: 8px 12px;
  background: #f0fdfa;
  border: 1px solid #c9ece5;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
}
.ordo-line:hover {
  background: #e6f8f4;
}

.ordonnance-detail {
  margin-top: 16px;
}
.fiche-info {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
  background: #f0fdfa;
  border: 1px solid #c9ece5;
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 16px;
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
.qte-input {
  width: 80px;
  padding: 6px 8px;
  border: 1.5px solid var(--border-champ);
  border-radius: 8px;
  font-size: 13.5px;
  font-family: inherit;
}

.recap {
  margin-top: 16px;
  border-top: 1px solid var(--border);
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}
.recap-item {
  display: flex;
  gap: 24px;
  font-size: 16px;
  color: #134e4a;
}
.dispense-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.mode-select {
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  background: var(--surface);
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
.small-note {
  font-size: 13px;
}

.lot-line {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12.5px;
  margin-bottom: 2px;
  flex-wrap: wrap;
}
.perime {
  color: var(--danger);
  font-weight: 700;
}
.proche {
  color: var(--warning);
  font-weight: 700;
}

/* Reçu navigateur */
@media screen {
  #recu-print {
    position: fixed;
    left: -10000px;
    top: 0;
  }
}
.recu {
  max-width: 320px;
  margin: 24px auto;
  padding: 24px 20px;
  border: 1px solid #134e4a;
  border-radius: 8px;
  font-family: 'Segoe UI', system-ui, sans-serif;
  color: #1e293b;
  text-align: center;
}
.recu-head h1 {
  font-size: 22px;
  color: #134e4a;
  font-weight: 800;
}
.recu-sep {
  border-top: 1.5px dashed #94a3b8;
  margin: 12px 0;
}
.recu-title {
  font-size: 15px;
  letter-spacing: 3px;
  color: #134e4a;
}
.recu-numero {
  font-size: 20px;
  font-weight: 800;
  font-family: Consolas, monospace;
  color: #134e4a;
  margin-top: 6px;
}
.recu-infos {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 13px;
  text-align: left;
}
.recu-lignes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.recu-ligne {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  text-align: left;
}
.recu-ligne-nom {
  font-weight: 700;
  font-size: 13.5px;
}
.recu-ligne-detail {
  font-size: 12.5px;
  color: #475569;
  white-space: nowrap;
}
.recu-total {
  font-size: 15px;
  font-weight: 800;
  color: #134e4a;
  text-align: right;
}
.recu-foot {
  font-size: 13px;
  font-weight: 700;
  color: #134e4a;
}
.btn-alerte-peremption {
  background: #fffbeb;
  border-color: #f59e0b;
  color: #b45309;
  font-weight: 600;
}
.btn-alerte-stock {
  background: #fef2f2;
  border-color: #f87171;
  color: #b91c1c;
  font-weight: 600;
}
.btn-alerte-active {
  background: #fef3c7;
  border-color: #f59e0b;
  color: #92400e;
  font-weight: 800;
  box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.35);
}
.btn-retrait {
  margin-left: 6px;
}
.financier-grille {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
  margin: 10px 0 18px;
}
.financier-carte {
  background: #f8fafc;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
}
.financier-carte-total {
  background: #ecfdf5;
  border-color: #14b8a6;
}
.financier-label {
  font-size: 12.5px;
  font-weight: 700;
  color: #0f766e;
  margin-bottom: 6px;
}
.financier-montant {
  font-size: 19px;
  font-weight: 800;
  color: #134e4a;
}
.financier-negatif {
  color: #dc2626;
}
.financier-note {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 4px;
}
.financier-cliquable {
  cursor: pointer;
  transition: box-shadow 0.15s, transform 0.15s;
}
.financier-cliquable:hover {
  box-shadow: 0 4px 14px rgba(13, 116, 144, 0.18);
  transform: translateY(-1px);
}
/* Assurance, crédit et cas social à la pharmacie */
.assurance-pharma {
  margin: 10px 0;
  padding: 9px 12px;
  font-size: 13.5px;
  color: #1e3a8a;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
}
.part-assurance {
  color: #1d4ed8;
}
.btn-credit {
  color: #b45309;
  border-color: #f59e0b;
}
.btn-cas-social {
  color: #475569;
  border-color: #94a3b8;
}
/* Ordonnance externe : modale de saisie + rapport */
.ordo-ext-modal {
  max-width: 900px;
}
.ext-choix {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 6px 0 4px;
}
.ext-choix-btn {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  font-size: 15px;
  font-weight: 700;
  text-align: left;
  color: var(--text, #0f172a);
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 10px;
  cursor: pointer;
}
.ext-choix-btn small {
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
}
.ext-choix-btn.actif {
  border-color: var(--primary);
  background: #eff6ff;
}
.ext-patient-choisi {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 8px;
}
.ext-resultats {
  max-height: 240px;
  overflow-y: auto;
}
.ext-resultat {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.ext-ajout {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  margin-bottom: 10px;
}
.ext-ajout .field {
  margin-bottom: 0;
}
.ext-ajout-med {
  flex: 1;
  min-width: 0;
}
.ext-ajout .qte-input {
  width: 100px;
}
.ext-ajout > .btn {
  margin-bottom: 2px;
}
.ext-actions {
  flex-wrap: wrap;
  align-items: center;
}
.ext-meds {
  font-size: 12.5px;
}
.ligne-annulee td {
  opacity: 0.55;
  text-decoration: line-through;
}
@media (max-width: 640px) {
  .ext-choix {
    grid-template-columns: 1fr;
  }
}
.tab-count {
  margin-left: 6px;
  padding: 1px 8px;
  font-size: 11px;
  font-weight: 800;
  color: #fff;
  background: #f59e0b;
  border-radius: 999px;
}
/* Fiche d'inventaire : aperçu à l'écran et feuille A4 */
.fiche-inv-modal {
  max-width: 1100px;
}
.fiche-inv-date {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.fiche-inv-date input {
  max-width: 160px;
  flex: none;
}
.fiche-inv-resume {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding: 10px 12px;
  margin-bottom: 10px;
  font-size: 13px;
  background: #f1f5f9;
  border-radius: 8px;
}
.fiche-inv-table {
  max-height: 52vh;
  overflow-y: auto;
}
.fiche-inv-resume-print {
  margin-bottom: 12px;
}
.fiche-inv-resume-print td {
  background: #f8fafc;
}
.fiche-inv-signatures {
  display: flex;
  justify-content: space-between;
  gap: 40px;
  margin-top: 28px;
  page-break-inside: avoid;
}
.fiche-inv-signatures div {
  flex: 1;
  min-height: 90px;
  padding: 8px 10px;
  font-weight: 700;
  border: 1px solid #94a3b8;
}
.fiche-inv-signatures span {
  display: block;
  margin-top: 4px;
  font-size: 10px;
  font-weight: 400;
  color: #64748b;
}
.fiche-page-suivante {
  break-before: page;
}
.btn-fournisseur {
  padding: 0;
  text-align: left;
  background: none;
  border: none;
  cursor: pointer;
}
.fiche-inv-pied {
  margin-top: 10px;
  font-size: 10px;
  color: #64748b;
  text-align: right;
}
/* À l'impression, l'écran lui-même est retiré : ses lignes masquées gardaient leurs
   marges internes, qui s'additionnaient et ajoutaient une page blanche. */
@media print {
  .pharmacie-header,
  .pharmacie-content,
  .modal-backdrop {
    display: none !important;
  }
}
/* Zone d'impression PDF (rapport des retraits / détail d'un bloc) */
.pharma-fin-a4 {
  background: #fff;
  color: #111;
  padding: 16px 20px;
  font-size: 12px;
}
.pharma-fin-a4 h2 {
  font-size: 15px;
  text-align: center;
  margin-bottom: 4px;
}
.pharma-fin-clinique {
  font-size: 17px !important;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1.2px solid #111;
  padding-bottom: 8px;
  margin-bottom: 10px !important;
}
.pharma-fin-periode {
  text-align: center;
  font-size: 11px;
  color: #475569;
  margin-bottom: 12px;
}
.pharma-fin-a4 table {
  width: 100%;
  border-collapse: collapse;
}
.pharma-fin-a4 th,
.pharma-fin-a4 td {
  border: 1px solid #94a3b8;
  padding: 5px 8px;
  text-align: left;
}
.pharma-fin-a4 th {
  background: #f1f5f9;
  font-weight: 700;
}
.pharma-fin-a4 tfoot td,
.financier-total-lib {
  font-weight: 800;
  background: #f1f5f9;
  text-align: right;
}
/* Tableaux de 10 colonnes et plus : texte et marges réduits pour tenir sur l'A4 */
.pharma-fin-compact {
  padding: 8px 0;
}
.pharma-fin-compact th,
.pharma-fin-compact td {
  font-size: 9px;
  padding: 4px 3px;
}
.note-formule {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  margin: 10px 0;
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.5;
  background: var(--primary-light);
  border-left: 3px solid var(--primary);
  border-radius: var(--radius);
}
@media screen {
  #pharma-fin-print {
    position: fixed;
    left: -10000px;
    top: 0;
    width: 190mm;
  }
}
.inv-filtres {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding: 6px 0 2px;
}
.inv-lot {
  max-width: 170px;
  flex: none;
}
.inv-groupe {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.inv-libelle {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}
.inv-tri {
  max-width: 280px;
  min-width: 250px;
}
.inv-compteur {
  font-size: 12px;
  margin-left: auto;
}
</style>
