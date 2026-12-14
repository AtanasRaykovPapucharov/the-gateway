// Character voices: real speech via the browser's text-to-speech, or synthesized fairy-tale "babble".
import { audio } from './AudioEngine.js'

/** Each character has a speech profile (pitch / tempo / preferred voice) and a babble timbre. */
export const PROFILES = {
  // speech: pitch/rate for the device voice (kept playful); babble: the sung fairy-tale voice
  narrator: { pitch: 1.15, rate: 0.88, gender: 'f', babble: { base: 300, wave: 'sine', bright: 1, speed: 0.9, sparkle: 0.35, vibrato: 5, echo: 0.55, scale: [0, 2, 4, 7, 9, 12, 14] } },
  amaro: { pitch: 0.45, rate: 0.8, gender: 'm', babble: { base: 140, wave: 'triangle', bright: 0.7, speed: 0.75, sparkle: 0.12, vibrato: 4.5, glide: 1.12, echo: 0.4, scale: [0, 3, 5, 7, 10, 12] } },
  lira: { pitch: 1.85, rate: 1.08, gender: 'f', babble: { base: 520, wave: 'sine', bright: 1.35, speed: 1.2, sparkle: 0.5, vibrato: 7, glide: 1.1, echo: 0.45, scale: [0, 2, 4, 7, 9, 12, 14, 16] } },
  ondo: { pitch: 0.35, rate: 0.85, gender: 'm', babble: { base: 105, wave: 'sawtooth', bright: 0.55, speed: 0.8, sparkle: 0.08, vibrato: 3.5, echo: 0.3, scale: [0, 2, 3, 7, 9, 12] } },
  kai: { pitch: 0.7, rate: 0.75, gender: 'm', babble: { base: 175, wave: 'sine', bright: 0.8, speed: 0.7, sparkle: 0.3, vibrato: 4, echo: 0.6, scale: [0, 2, 5, 7, 9, 12] } },
  ysel: { pitch: 1.6, rate: 0.9, gender: 'f', babble: { base: 420, wave: 'sine', bright: 1.2, speed: 0.9, sparkle: 0.45, vibrato: 6, breathy: true, echo: 0.65, scale: [0, 2, 4, 6, 7, 11, 12] } },
  tamsin: { pitch: 1.35, rate: 1.02, gender: 'f', babble: { base: 330, wave: 'triangle', bright: 1.05, speed: 1.05, sparkle: 0.25, vibrato: 6.5, echo: 0.35, scale: [0, 1, 4, 5, 7, 8, 12] } }
}

const FEMALE = /female|woman|girl|zira|samantha|victoria|karen|moira|tessa|fiona|susan|hazel|helena|anna|maria|elena|kalina|daria|milena|irina|sabina|jenny|aria|libby|sonia|emma|amy|joanna|salli|kimberly|ivy|kendra|natalia|svetlana/i
const MALE = /\bmale\b|\bman\b|david|mark|daniel|alex|fred|ivan|george|guy|ryan|thomas|james|oliver|brian|joey|justin|matthew|dimitar|boris|pavel|nikolai|yuri|maxim/i

class VoiceManager {
  constructor () {
    this.on = false // voices are off until the player turns them on
    this.mode = 'speech' // 'speech' | 'babble'
    this.vol = 1
    this.rate = 1
    this.map = {} // speaker -> chosen device voice (voiceURI)
    this.paused = false
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
    this.voices = []
    if (this.supported) {
      const load = () => { try { this.voices = window.speechSynthesis.getVoices() || [] } catch (e) { this.voices = [] } }
      load()
      try { window.speechSynthesis.addEventListener?.('voiceschanged', load) } catch (e) { /* older browsers */ }
      if (!window.speechSynthesis.addEventListener) window.speechSynthesis.onvoiceschanged = load
    }
  }

  /** apply the player's settings */
  configure ({ voiceOn, voiceMode, voiceVol, voiceRate, voiceMap } = {}) {
    this.on = !!voiceOn
    this.mode = voiceMode === 'babble' ? 'babble' : 'speech'
    this.vol = voiceVol ?? 1
    this.rate = voiceRate ?? 1
    this.map = voiceMap || {}
    if (!this.on || this.mode !== 'speech') this.stop()
  }

  langCode (locale) { return locale === 'bg' ? 'bg' : 'en' }

  voicesFor (locale) {
    const want = this.langCode(locale)
    return this.voices.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(want))
  }

  /** Can this device actually speak the given language? */
  canSpeak (locale) { return this.supported && this.voicesFor(locale).length > 0 }

  /** Is the babble voice in use right now (chosen, or the fallback for missing speech)? */
  babbling (locale) { return this.on && (this.mode === 'babble' || !this.canSpeak(locale)) }

  #pickVoice (speaker, locale) {
    const list = this.voicesFor(locale)
    if (!list.length) return null
    const chosen = this.map[speaker] && list.find(v => v.voiceURI === this.map[speaker])
    if (chosen) return chosen
    const prof = PROFILES[speaker] || PROFILES.narrator
    const female = list.filter(v => FEMALE.test(v.name))
    const male = list.filter(v => MALE.test(v.name) && !FEMALE.test(v.name))
    const pool = (prof.gender === 'f' ? female : male)
    const order = Object.keys(PROFILES)
    const k = Math.max(0, order.indexOf(speaker))
    // spread characters over the available voices so they don't all sound alike
    if (pool.length) return pool[k % pool.length]
    return list[k % list.length]
  }

  /** Speak one line. Returns true if real speech started. */
  speak (text, speaker, locale, { force = false } = {}) {
    this.stop()
    if ((!this.on && !force) || this.mode !== 'speech' || !this.canSpeak(locale)) return false
    const vol = (audio.volumes.master ?? 0.8) * this.vol
    if (vol <= 0.01) return false
    const prof = PROFILES[speaker] || PROFILES.narrator
    const voice = this.#pickVoice(speaker, locale)
    // Short sentences avoid the browser cutting off long utterances.
    const parts = String(text).replace(/[„“”"«»]/g, '').match(/[^.!?…]+[.!?…]*\s*/g) || [text]
    try {
      for (const part of parts) {
        const u = new window.SpeechSynthesisUtterance(part.trim())
        if (voice) u.voice = voice
        u.lang = voice?.lang || (locale === 'bg' ? 'bg-BG' : 'en-US')
        u.pitch = prof.pitch
        u.rate = Math.max(0.3, Math.min(2.5, prof.rate * this.rate))
        u.volume = Math.min(1, vol)
        window.speechSynthesis.speak(u)
      }
      return true
    } catch (e) { return false }
  }

  stop () {
    this.paused = false
    if (!this.supported) return
    try { window.speechSynthesis.cancel() } catch (e) { /* ignore */ }
  }

  pause () {
    this.paused = true
    if (this.supported) try { window.speechSynthesis.pause() } catch (e) { /* ignore */ }
  }

  resume () {
    this.paused = false
    if (this.supported) try { window.speechSynthesis.resume() } catch (e) { /* ignore */ }
  }

  /** voices the player can pick from for a language */
  options (locale) { return this.voicesFor(locale).map(v => ({ value: v.voiceURI, label: v.name })) }

  /** One babble syllable for a typed character */
  blip (speaker, ch) {
    const prof = PROFILES[speaker] || PROFILES.narrator
    audio.babble({ ...prof.babble, speed: (prof.babble.speed || 1) * this.rate }, ch, this.vol)
  }

  /** sentence-end melody for the fairy-tale voices */
  cadence (speaker, kind) {
    const prof = PROFILES[speaker] || PROFILES.narrator
    audio.cadence({ ...prof.babble }, kind, this.vol)
  }

  /** short sample of a character's voice (used by the settings) */
  preview (speaker, text, locale) {
    if (this.mode === 'speech' && this.canSpeak(locale)) return this.speak(text, speaker, locale, { force: true })
    const prof = PROFILES[speaker] || PROFILES.narrator
    const letters = [...String(text).replace(/[^\p{L}]/gu, '')].slice(0, 18)
    const step = 70 / this.rate
    letters.forEach((c, i) => {
      if (i % 3 === 0) setTimeout(() => audio.babble({ ...prof.babble, speed: (prof.babble.speed || 1) * this.rate }, c, this.vol), i * step / 1.5)
    })
    setTimeout(() => audio.cadence({ ...prof.babble }, '!', this.vol), letters.length * step / 1.5 + 80)
    return false
  }
}

export const voice = new VoiceManager()
