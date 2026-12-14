import { defineStore, acceptHMRUpdate } from 'pinia'

const KEY = 'gateway-save-v1'
const SETTINGS_VERSION = 3
export const WORLD_COUNT = 7
export const LORE_PER_WORLD = 2

function defaults () {
  return {
    locale: null,
    settings: { master: 0.8, music: 0.6, sfx: 0.8, quality: 'medium', guide: true, sensitivity: 1, voiceOn: false, voiceMode: 'babble', voiceVol: 1, voiceRate: 1, voiceMap: {}, version: SETTINGS_VERSION },
    progress: { unlocked: 0, current: 0, completed: [], lore: {}, introSeen: [], prologueSeen: false, finished: false, playTime: 0, started: false }
  }
}

function load () {
  const d = defaults()
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}')
    const settings = { ...d.settings, ...(s.settings || {}) }
    if ((s.settings?.version || 0) < SETTINGS_VERSION) {
      // older saves: voices start switched off, with the new fairy-tale voices
      settings.voiceOn = false
      settings.voiceMode = 'babble'
      delete settings.voice
      settings.version = SETTINGS_VERSION
    }
    return { ...d, ...s, settings, progress: { ...d.progress, ...(s.progress || {}) } }
  } catch (e) { return d }
}

function guessQuality () {
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.matchMedia?.('(pointer: coarse)').matches
  return mobile ? 'low' : 'medium'
}

export const useGameStore = defineStore('game', {
  state: () => {
    const s = load()
    let fresh = true
    try { fresh = !localStorage.getItem(KEY) } catch (e) { /* storage blocked */ }
    if (fresh) s.settings.quality = guessQuality()
    return {
      ...s,
      hud: { world: 0, count: 0, total: 0, phase: 'mission', resonance: 0, resonanceActive: false },
      paused: false
    }
  },
  getters: {
    loreCount: (s) => Object.values(s.progress.lore).reduce((a, l) => a + l.length, 0),
    loreTotal: () => WORLD_COUNT * LORE_PER_WORLD,
    hasSave: (s) => s.progress.started
  },
  actions: {
    save () {
      const { locale, settings, progress } = this
      try { localStorage.setItem(KEY, JSON.stringify({ locale, settings, progress })) } catch (e) { /* storage full or blocked */ }
    },
    setLocale (l) { this.locale = l; this.save() },
    setSetting (k, v) { this.settings[k] = v; this.save() },
    startNew () {
      const keepSettings = this.settings; const keepLocale = this.locale
      Object.assign(this, defaults())
      this.settings = keepSettings; this.locale = keepLocale
      this.progress.started = true
      this.save()
    },
    resetAll () { const loc = this.locale; Object.assign(this, defaults()); this.locale = loc; this.save() },
    enterWorld (i) { this.progress.current = i; this.progress.started = true; this.save() },
    markIntro (i) { if (!this.progress.introSeen.includes(i)) this.progress.introSeen.push(i); this.save() },
    completeWorld (i) {
      if (!this.progress.completed.includes(i)) this.progress.completed.push(i)
      this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(WORLD_COUNT - 1, i + 1))
      if (i === WORLD_COUNT - 1) this.progress.finished = true
      else this.progress.current = i + 1
      this.save()
    },
    addLore (w, i) {
      const l = this.progress.lore[w] || []
      if (!l.includes(i)) l.push(i)
      this.progress.lore = { ...this.progress.lore, [w]: l }
      this.save()
    },
    tick (dt) { this.progress.playTime += dt }
  }
})

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useGameStore, import.meta.hot))
