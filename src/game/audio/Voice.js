// Character voices: real speech via the browser's text-to-speech, or synthesized fairy-tale "babble".
import { audio } from './AudioEngine.js'

/** Each character has a speech profile (pitch / tempo / preferred voice) and a babble timbre. */
export const PROFILES = {
  narrator: { pitch: 1.0, rate: 0.92, gender: 'f', babble: { base: 230, wave: 'sine', bright: 0.9, speed: 1 } },
  amaro: { pitch: 0.62, rate: 0.82, gender: 'm', babble: { base: 118, wave: 'sawtooth', bright: 0.6, speed: 0.8 } },
  lira: { pitch: 1.55, rate: 1.06, gender: 'f', babble: { base: 430, wave: 'triangle', bright: 1.3, speed: 1.25 } },
  ondo: { pitch: 0.5, rate: 0.9, gender: 'm', babble: { base: 98, wave: 'square', bright: 0.5, speed: 0.9 } },
  kai: { pitch: 0.82, rate: 0.78, gender: 'm', babble: { base: 150, wave: 'sine', bright: 0.7, speed: 0.75 } },
  ysel: { pitch: 1.28, rate: 0.9, gender: 'f', babble: { base: 330, wave: 'sine', bright: 1.1, speed: 0.95, breathy: true } },
  tamsin: { pitch: 1.08, rate: 1.0, gender: 'f', babble: { base: 265, wave: 'triangle', bright: 1, speed: 1.1 } }
}

const FEMALE = /female|woman|girl|zira|samantha|victoria|karen|moira|tessa|fiona|susan|hazel|helena|anna|maria|elena|kalina|daria|milena|irina|sabina|jenny|aria|libby|sonia|emma|amy|joanna|salli|kimberly|ivy|kendra|natalia|svetlana/i
const MALE = /\bmale\b|\bman\b|david|mark|daniel|alex|fred|ivan|george|guy|ryan|thomas|james|oliver|brian|joey|justin|matthew|dimitar|boris|pavel|nikolai|yuri|maxim/i

class VoiceManager {
  constructor () {
    this.mode = 'speech' // 'speech' | 'babble' | 'off'
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
    this.voices = []
    if (this.supported) {
      const load = () => { try { this.voices = window.speechSynthesis.getVoices() || [] } catch (e) { this.voices = [] } }
      load()
      try { window.speechSynthesis.addEventListener?.('voiceschanged', load) } catch (e) { /* older browsers */ }
      if (!window.speechSynthesis.addEventListener) window.speechSynthesis.onvoiceschanged = load
    }
  }

  setMode (m) { this.mode = m; if (m !== 'speech') this.stop() }

  langCode (locale) { return locale === 'bg' ? 'bg' : 'en' }

  voicesFor (locale) {
    const want = this.langCode(locale)
    return this.voices.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(want))
  }

  /** Can this device actually speak the given language? */
  canSpeak (locale) { return this.supported && this.voicesFor(locale).length > 0 }

  /** Is the babble voice in use right now (chosen, or the fallback for missing speech)? */
  babbling (locale) { return this.mode === 'babble' || (this.mode === 'speech' && !this.canSpeak(locale)) }

  #pickVoice (speaker, locale) {
    const list = this.voicesFor(locale)
    if (!list.length) return null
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
  speak (text, speaker, locale) {
    this.stop()
    if (this.mode !== 'speech' || !this.canSpeak(locale)) return false
    const vol = (audio.volumes.master ?? 0.8) * Math.max(0.35, audio.volumes.sfx ?? 0.8)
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
        u.rate = prof.rate
        u.volume = Math.min(1, vol)
        window.speechSynthesis.speak(u)
      }
      return true
    } catch (e) { return false }
  }

  stop () {
    if (!this.supported) return
    try { window.speechSynthesis.cancel() } catch (e) { /* ignore */ }
  }

  /** One babble syllable for a typed character */
  blip (speaker, ch) {
    const prof = PROFILES[speaker] || PROFILES.narrator
    audio.babble(prof.babble, ch)
  }
}

export const voice = new VoiceManager()
