import { defineStore } from 'pinia'
import http from '../api/http'
import { useAuthStore } from './auth'
import { confirmer } from '../utils/notifications'

/**
 * Garde et passation de la pharmacie.
 * Concerne les utilisateurs ayant accès au module Pharmacie, sauf l'administrateur.
 * Statuts : REPRISE (passation à valider, ventes bloquées) → EN_COURS → clôturée (plus de garde).
 */
export const useGardeStore = defineStore('gardePharmacie', {
  state: () => ({
    etat: null, // réponse de GET /pharmacie-garde/etat
    charge: false,
    // false si le serveur ne gère pas encore la garde : rien n'est alors verrouillé
    disponible: true,
  }),
  getters: {
    soumis() {
      const auth = useAuthStore()
      const u = auth.user
      if (!u || u.role?.code === 'ADMINISTRATEUR') return false
      const modules = u.role?.modules ?? []
      return modules.length === 0 || modules.some((m) => m.code === 'PHARMACIE')
    },
    statut: (state) => state.etat?.statut ?? null,
    /** La pharmacie reste verrouillée tant que la reprise n'est pas validée. */
    bloquee() {
      return this.soumis && this.disponible && this.statut !== 'EN_COURS'
    },
  },
  actions: {
    async charger() {
      try {
        const { data } = await http.get('/pharmacie-garde/etat')
        this.etat = data
        this.disponible = true
      } catch (e) {
        if (e.response?.status === 404) this.disponible = false
        else if (e.response?.status !== 401) throw e
      } finally {
        this.charge = true
      }
      return this.etat
    },
    /**
     * Ouvre (ou reprend) la garde. Si un autre utilisateur est en garde, demande
     * s'il faut le déconnecter. Renvoie false si l'utilisateur renonce.
     */
    async ouvrir() {
      try {
        const { data } = await http.post('/pharmacie-garde/ouvrir', {})
        this.etat = data
        return true
      } catch (e) {
        if (e.response?.status !== 409 || e.response.data?.code !== 'GARDE_EN_COURS') throw e
        const oui = await confirmer({
          titre: 'Pharmacie : garde en cours',
          texte: e.response.data.message,
          boutonOui: 'Oui, le déconnecter',
          boutonNon: 'Non',
          danger: true,
        })
        if (!oui) return false
        const { data } = await http.post('/pharmacie-garde/ouvrir', { forcer: true })
        this.etat = data
        return true
      }
    },
    async cloturer() {
      const { data } = await http.post('/pharmacie-garde/cloturer')
      this.etat = null
      return data
    },
    reset() {
      this.etat = null
      this.charge = false
    },
  },
})
