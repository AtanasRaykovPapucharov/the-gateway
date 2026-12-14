// Fully synthesized audio: generative music, ambience beds and sound effects (WebAudio, no assets)

const SCALES = {
  lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pentaMaj: [0, 2, 4, 7, 9],
  pentaMin: [0, 3, 5, 7, 10],
  phrygDom: [0, 1, 4, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11]
}

// root (midi), scale, tempo, chord degrees, timbre flavour
const THEMES = {
  menu: { root: 50, scale: 'major', bpm: 64, prog: [0, 5, 3, 4], arp: 0.55, lead: 0.35, pad: 'warm', bell: 0.25 },
  maktos: { root: 50, scale: 'lydian', bpm: 72, prog: [0, 1, 5, 4], arp: 0.7, lead: 0.4, pad: 'warm', bell: 0.2 },
  lunara: { root: 45, scale: 'dorian', bpm: 66, prog: [0, 3, 6, 4], arp: 0.6, lead: 0.3, pad: 'glass', bell: 0.35 },
  windhollow: { root: 55, scale: 'pentaMaj', bpm: 76, prog: [0, 3, 1, 4], arp: 0.5, lead: 0.55, pad: 'airy', bell: 0.5, flute: true },
  sylvaris: { root: 52, scale: 'pentaMin', bpm: 62, prog: [0, 2, 3, 1], arp: 0.75, lead: 0.3, pad: 'glass', bell: 0.4 },
  ashkara: { root: 52, scale: 'phrygDom', bpm: 80, prog: [0, 1, 0, 6], arp: 0.6, lead: 0.5, pad: 'drone', bell: 0.15, flute: true },
  candora: { root: 48, scale: 'aeolian', bpm: 58, prog: [0, 5, 2, 6], arp: 0.35, lead: 0.25, pad: 'choir', bell: 0.3 },
  weave: { root: 53, scale: 'lydian', bpm: 56, prog: [0, 4, 1, 5], arp: 0.8, lead: 0.4, pad: 'choir', bell: 0.6 },
  ending: { root: 50, scale: 'major', bpm: 60, prog: [0, 4, 5, 3], arp: 0.7, lead: 0.5, pad: 'warm', bell: 0.5 }
}

const mtof = m => 440 * Math.pow(2, (m - 69) / 12)

export class AudioEngine {
  constructor () {
    this.ctx = null
    this.volumes = { master: 0.8, music: 0.6, sfx: 0.8 }
    this.theme = null
    this.step = 0
    this.nextTime = 0
    this.timer = null
    this.ambNodes = []
  }

  init () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    const ctx = this.ctx = new AC()
    this.master = ctx.createGain()
    this.comp = ctx.createDynamicsCompressor()
    this.comp.threshold.value = -16; this.comp.ratio.value = 3
    this.master.connect(this.comp).connect(ctx.destination)
    this.musicBus = ctx.createGain(); this.sfxBus = ctx.createGain(); this.ambBus = ctx.createGain()
    this.reverb = ctx.createConvolver()
    this.reverb.buffer = this.#impulse(3.6, 2.2)
    this.revSend = ctx.createGain(); this.revSend.gain.value = 0.55
    this.revSend.connect(this.reverb).connect(this.master)
    this.musicBus.connect(this.master); this.musicBus.connect(this.revSend)
    this.sfxBus.connect(this.master)
    this.sfxRev = ctx.createGain(); this.sfxRev.gain.value = 0.35; this.sfxBus.connect(this.sfxRev).connect(this.reverb)
    this.ambBus.connect(this.master)
    this.noiseBuf = this.#noiseBuffer(2)
    this.applyVolumes()
    this.timer = setInterval(() => this.#schedule(), 40)
    if (this.pendingTheme) this.playTheme(this.pendingTheme)
    if (this.pendingAmb !== undefined) this.setAmbience(this.pendingAmb)
  }

  setVolumes (v) { Object.assign(this.volumes, v); this.applyVolumes() }
  applyVolumes () {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.volumes.master, t, 0.1)
    this.musicBus.gain.setTargetAtTime(this.volumes.music * 0.55, t, 0.1)
    this.ambBus.gain.setTargetAtTime(this.volumes.music * 0.5, t, 0.1)
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx * 0.9, t, 0.1)
  }

  duck (on) {
    if (!this.ctx) return
    this.musicBus.gain.setTargetAtTime(this.volumes.music * (on ? 0.25 : 0.55), this.ctx.currentTime, 0.4)
  }

  #impulse (dur, decay) {
    const ctx = this.ctx; const len = ctx.sampleRate * dur
    const b = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return b
  }

  #noiseBuffer (dur) {
    const ctx = this.ctx; const len = ctx.sampleRate * dur
    const b = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    return b
  }

  // ------------------------------------------------------------ music
  playWorld (name, ambience) {
    this.playTheme(name)
    this.setAmbience(ambience)
  }

  playTheme (name) {
    if (!this.ctx) { this.pendingTheme = name; return }
    if (this.themeName === name) return
    this.themeName = name
    this.theme = THEMES[name] || THEMES.menu
    this.step = 0
    this.nextTime = this.ctx.currentTime + 0.3
  }

  stopMusic () { this.theme = null; this.themeName = null; this.setAmbience(null) }

  #schedule () {
    const ctx = this.ctx
    if (!ctx || !this.theme || ctx.state !== 'running') return
    const th = this.theme
    const spb = 60 / th.bpm / 2 // eighth notes
    while (this.nextTime < ctx.currentTime + 0.25) {
      this.#musicStep(th, this.step, this.nextTime, spb)
      this.step++
      this.nextTime += spb
    }
  }

  #degree (th, deg, oct = 0) {
    const sc = SCALES[th.scale]
    const o = Math.floor(deg / sc.length)
    const i = ((deg % sc.length) + sc.length) % sc.length
    return th.root + sc[i] + 12 * (o + oct)
  }

  #musicStep (th, step, t, spb) {
    const bar = Math.floor(step / 8)
    const chordDeg = th.prog[Math.floor(bar / 2) % th.prog.length]
    const pos = step % 16
    const chord = [0, 2, 4].map(k => this.#degree(th, chordDeg + k))
    if (pos === 0) {
      // pad + bass for two bars
      const dur = spb * 16
      chord.forEach((m, i) => this.#pad(mtof(m + 12), t, dur, th.pad, i))
      this.#bass(mtof(chord[0] - 12), t, dur)
    }
    // arpeggio
    if (Math.random() < th.arp && step % 1 === 0) {
      const patt = [0, 1, 2, 1, 2, 3, 2, 1]
      const k = patt[step % 8]
      const m = this.#degree(th, chordDeg + k * 2, 1)
      this.#pluck(mtof(m), t, spb * 2.5, 0.07 + Math.random() * 0.03)
    }
    // lead phrase
    if (pos % 4 === 0 && Math.random() < th.lead) {
      const m = this.#degree(th, chordDeg + [0, 2, 4, 5, 7][Math.floor(Math.random() * 5)], 2)
      if (th.flute) this.#flute(mtof(m), t, spb * (2 + Math.floor(Math.random() * 3)))
      else this.#bellTone(mtof(m), t, 0.06)
    }
    if (pos === 8 && Math.random() < th.bell) this.#bellTone(mtof(this.#degree(th, chordDeg + 4, 2)), t, 0.05)
  }

  #env (g, t, a, peak, d, sustain, rel, end) {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + a)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sustain), t + a + d)
    g.gain.setValueAtTime(Math.max(0.0001, peak * sustain), end)
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel)
  }

  #pad (f, t, dur, kind, i) {
    const ctx = this.ctx
    const g = ctx.createGain()
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'
    lp.frequency.value = kind === 'glass' ? 2200 : kind === 'choir' ? 1400 : kind === 'drone' ? 900 : 1200
    lp.Q.value = kind === 'choir' ? 6 : 0.7
    const types = kind === 'glass' ? ['triangle', 'sine'] : kind === 'choir' ? ['sawtooth', 'triangle'] : ['sawtooth', 'sine']
    const oscs = [-7, 7].map((det, k) => {
      const o = ctx.createOscillator(); o.type = types[k]; o.frequency.value = f; o.detune.value = det + i * 2
      o.connect(lp); o.start(t); o.stop(t + dur + 2.5); return o
    })
    if (kind === 'choir') {
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.3 + i * 0.1
      const lg = ctx.createGain(); lg.gain.value = 300
      lfo.connect(lg).connect(lp.frequency); lfo.start(t); lfo.stop(t + dur + 2.5)
    }
    lp.connect(g).connect(this.musicBus)
    this.#env(g, t, 1.6, 0.045, 1, 0.8, 2.2, t + dur)
    void oscs
  }

  #bass (f, t, dur) {
    const ctx = this.ctx
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f
    const g = ctx.createGain()
    o.connect(g).connect(this.musicBus)
    this.#env(g, t, 0.4, 0.11, 2, 0.6, 1.2, t + dur - 0.5)
    o.start(t); o.stop(t + dur + 1)
  }

  #pluck (f, t, dur, vol) {
    const ctx = this.ctx
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2
    const g = ctx.createGain(); const g2 = ctx.createGain(); g2.gain.value = 0.3
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
    o.connect(g); o2.connect(g2).connect(g)
    if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.8; g.connect(pan).connect(this.musicBus) } else g.connect(this.musicBus)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1)
  }

  #bellTone (f, t, vol, bus = this.musicBus, dur = 3) {
    if (!Number.isFinite(f) || !Number.isFinite(t)) return
    const ctx = this.ctx
    const g = ctx.createGain()
    ;[[1, 1], [2.76, 0.4], [5.4, 0.2], [0.5, 0.25]].forEach(([r, a]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * r
      const og = ctx.createGain(); og.gain.value = a
      o.connect(og).connect(g); o.start(t); o.stop(t + dur)
    })
    g.connect(bus)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  }

  #flute (f, t, dur) {
    const ctx = this.ctx
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f
    const vib = ctx.createOscillator(); vib.frequency.value = 5
    const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + 0.6)
    vib.connect(vg).connect(o.frequency)
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 12
    const ng = ctx.createGain(); ng.gain.value = 0.25
    n.connect(bp).connect(ng)
    const g = ctx.createGain()
    o.connect(g); ng.connect(g); g.connect(this.musicBus)
    this.#env(g, t, 0.12, 0.05, 0.3, 0.7, 0.5, t + dur)
    o.start(t); vib.start(t); n.start(t)
    o.stop(t + dur + 0.7); vib.stop(t + dur + 0.7); n.stop(t + dur + 0.7)
  }

  // ------------------------------------------------------------ ambience
  setAmbience (kind) {
    if (!this.ctx) { this.pendingAmb = kind; return }
    const t = this.ctx.currentTime
    this.ambNodes.forEach(n => { try { n.g.gain.setTargetAtTime(0.0001, t, 0.6); n.src.stop(t + 3) } catch (e) {} })
    this.ambNodes = []
    if (this.ambTimer) { clearInterval(this.ambTimer); this.ambTimer = null }
    if (!kind) return
    const ctx = this.ctx
    const mk = (type, freq, q, vol, lfoRate = 0.08, lfoDepth = 0.5) => {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q
      const g = ctx.createGain(); g.gain.value = 0.0001
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate
      const lg = ctx.createGain(); lg.gain.value = freq * lfoDepth
      lfo.connect(lg).connect(f.frequency)
      src.connect(f).connect(g).connect(this.ambBus)
      src.start(); lfo.start()
      g.gain.setTargetAtTime(vol, ctx.currentTime, 1.5)
      this.ambNodes.push({ src, g })
    }
    if (kind === 'wind') { mk('bandpass', 500, 0.8, 0.12, 0.07, 0.6); mk('lowpass', 250, 0.5, 0.1, 0.05, 0.3) }
    if (kind === 'waves') { mk('lowpass', 600, 0.6, 0.2, 0.12, 0.7); mk('bandpass', 1800, 0.6, 0.03, 0.2, 0.5) }
    if (kind === 'forest') {
      mk('lowpass', 300, 0.5, 0.06, 0.05, 0.3)
      this.ambTimer = setInterval(() => { if (Math.random() < 0.5) this.#cricket() }, 700)
    }
    if (kind === 'desert') { mk('bandpass', 900, 1.2, 0.1, 0.1, 0.7); mk('lowpass', 180, 0.5, 0.12, 0.04, 0.3) }
    if (kind === 'snow') { mk('highpass', 2500, 0.5, 0.025, 0.05, 0.2); mk('lowpass', 220, 0.5, 0.1, 0.06, 0.3) }
    if (kind === 'weave') {
      mk('lowpass', 140, 2, 0.12, 0.03, 0.4)
      this.ambTimer = setInterval(() => { if (Math.random() < 0.35) this.#bellTone(mtof(72 + [0, 4, 7, 11, 14][Math.floor(Math.random() * 5)]), this.ctx.currentTime, 0.02, this.ambBus, 5) }, 1200)
    }
  }

  #cricket () {
    const ctx = this.ctx; const t = ctx.currentTime
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 4200 + Math.random() * 800
    const g = ctx.createGain(); g.gain.value = 0
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 4500; bp.Q.value = 8
    o.connect(bp).connect(g).connect(this.ambBus)
    for (let i = 0; i < 3; i++) {
      g.gain.setValueAtTime(0.0, t + i * 0.08)
      g.gain.linearRampToValueAtTime(0.012, t + i * 0.08 + 0.01)
      g.gain.linearRampToValueAtTime(0.0, t + i * 0.08 + 0.05)
    }
    o.start(t); o.stop(t + 0.3)
  }

  // ------------------------------------------------------------ sfx
  sfx (name, a, b) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    try { this.#sfx(name, a, b) } catch (e) { /* never let a sound break the game */ }
  }

  #sfx (name, a, b) {
    const ctx = this.ctx
    const t = ctx.currentTime
    const S = this.sfxBus
    const tone = (f, type, start, dur, vol, slideTo) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t + start)
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + start + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t + start)
      g.gain.exponentialRampToValueAtTime(vol, t + start + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur)
      o.connect(g).connect(S); o.start(t + start); o.stop(t + start + dur + 0.05)
    }
    const noise = (start, dur, vol, type, freq, q = 1, slideTo) => {
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuf
      n.playbackRate.value = 0.8 + Math.random() * 0.4
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t + start); f.Q.value = q
      if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + start + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t + start)
      g.gain.exponentialRampToValueAtTime(vol, t + start + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur)
      n.connect(f).connect(g).connect(S); n.start(t + start, Math.random()); n.stop(t + start + dur + 0.05)
    }
    switch (name) {
      case 'step': {
        const ground = a || 'grass'
        const v = 0.05 + (b || 0) * 0.04
        const map = { grass: ['bandpass', 1400, 1.2], sand: ['bandpass', 2200, 0.8], snow: ['highpass', 2600, 0.6], stone: ['bandpass', 900, 2], moss: ['lowpass', 700, 0.8], crystal: ['bandpass', 3200, 4] }
        const [ty, fr, q] = map[ground] || map.grass
        noise(0, ground === 'snow' ? 0.12 : 0.07, v, ty, fr * (0.85 + Math.random() * 0.3), q)
        if (ground === 'crystal') tone(1800 + Math.random() * 600, 'sine', 0, 0.15, 0.015)
        break
      }
      case 'jump': tone(320, 'sine', 0, 0.18, 0.06, 620); noise(0, 0.12, 0.03, 'bandpass', 1200, 1); break
      case 'land': noise(0, 0.14, 0.09, 'lowpass', 500, 1); break
      case 'splash': noise(0, 0.5, 0.12, 'bandpass', 1400, 0.7, 400); break
      case 'collect': {
        const k = a || 0
        const base = 660 * Math.pow(2, Math.round(k * 4) / 12)
        ;[0, 4, 7, 12].forEach((s, i) => tone(base * Math.pow(2, s / 12), 'triangle', i * 0.07, 0.5, 0.08))
        this.#bellTone(base * 2, t + 0.28, 0.05, S, 2)
        break
      }
      case 'pickup': tone(440, 'triangle', 0, 0.2, 0.08, 880); tone(660, 'sine', 0.1, 0.3, 0.05); break
      case 'deliver': tone(880, 'sine', 0, 0.6, 0.06, 440); noise(0, 0.6, 0.05, 'bandpass', 2000, 2, 600); break
      case 'charge': tone(300, 'sine', 0, 1.2, 0.04, 600); break
      case 'lighthouse': [0, 7, 12, 19].forEach((s, i) => this.#bellTone(392 * Math.pow(2, s / 12), t + i * 0.12, 0.06, S, 3)); break
      case 'bell': {
        const notes = [523.25, 659.25, 783.99, 587.33]
        this.#bellTone(notes[((a | 0) % 4 + 4) % 4] / 2, t, 0.14, S, 5)
        break
      }
      case 'wrong': tone(220, 'sawtooth', 0, 0.5, 0.05, 160); tone(233, 'sawtooth', 0, 0.5, 0.05, 170); break
      case 'wisp': tone(1200, 'sine', 0, 0.12, 0.04, 1800); tone(1500, 'sine', 0.08, 0.12, 0.03, 2200); break
      case 'gust': noise(0, 0.9, 0.18, 'bandpass', 600, 0.8, 2400); break
      case 'caught': tone(880, 'square', 0, 0.15, 0.05); tone(660, 'square', 0.18, 0.25, 0.05); noise(0, 0.6, 0.08, 'highpass', 3000, 0.5); break
      case 'complete': {
        const chord = [0, 4, 7, 11, 14]
        chord.forEach((s, i) => tone(392 * Math.pow(2, s / 12), 'triangle', i * 0.1, 2.2, 0.06))
        chord.forEach((s, i) => this.#bellTone(784 * Math.pow(2, s / 12), t + 0.5 + i * 0.12, 0.04, S, 3))
        noise(0, 2, 0.04, 'bandpass', 3000, 0.6, 8000)
        break
      }
      case 'ping': {
        const k = a || 0
        tone(500 + k * 700, 'sine', 0, 0.3 + k * 0.2, 0.03 + k * 0.05)
        tone((500 + k * 700) * 1.5, 'sine', 0.02, 0.25, 0.015 + k * 0.02)
        break
      }
      case 'reveal': {
        tone(110, 'sine', 0, 2.5, 0.15, 55)
        noise(0, 2.4, 0.1, 'bandpass', 200, 0.8, 3000)
        ;[0, 7, 12, 16, 19, 24].forEach((s, i) => this.#bellTone(440 * Math.pow(2, s / 12), t + 0.4 + i * 0.12, 0.05, S, 3))
        break
      }
      case 'enter': {
        noise(0, 2.2, 0.16, 'bandpass', 300, 1, 6000)
        tone(200, 'sine', 0, 2.2, 0.08, 1600)
        tone(300, 'triangle', 0.3, 1.8, 0.04, 2400)
        break
      }
      case 'lore': [0, 5, 9, 12].forEach((s, i) => this.#bellTone(698 * Math.pow(2, s / 12), t + i * 0.15, 0.05, S, 3)); break
      case 'echo': { const k = a || 0; [0, 4, 7].forEach((s, i) => this.#bellTone(349 * Math.pow(2, (s + k * 2) / 12), t + i * 0.1, 0.06, S, 4)); break }
      case 'warden': tone(70, 'sawtooth', 0, 1.6, 0.05, 50); noise(0, 1.6, 0.04, 'bandpass', 3000, 6, 1500); break
      case 'glitch': for (let i = 0; i < 6; i++) tone(200 + Math.random() * 1800, 'square', i * 0.04, 0.05, 0.03); break
      case 'plop': tone(600 + Math.random() * 300, 'sine', 0, 0.12, 0.03, 220); noise(0, 0.18, 0.025, 'bandpass', 1600, 1.5, 500); break
      case 'flutter': for (let i = 0; i < 8; i++) noise(i * 0.045, 0.05, 0.035, 'bandpass', 1800 + Math.random() * 800, 2); break
      case 'greet': [0, 4, 7].forEach((s, i) => tone(660 * Math.pow(2, s / 12), 'triangle', i * 0.07, 0.25, 0.03)); break
      case 'click': tone(900, 'sine', 0, 0.06, 0.04, 1200); break
      case 'hover': tone(1400, 'sine', 0, 0.04, 0.012); break
      case 'open': tone(520, 'sine', 0, 0.3, 0.04, 780); this.#bellTone(1040, t + 0.05, 0.02, S, 1.5); break
      case 'type': tone(1800 + Math.random() * 400, 'sine', 0, 0.025, 0.008); break
      default: break
    }
  }

  /**
   * A sung "fairy-tale voice" syllable. Syllables walk along a pentatonic scale around the
   * character's own note, with a gliding attack, soft vibrato, a sparkly octave and the
   * vowel colour of the letter being typed.
   */
  babble (prof, ch = 'a', vol = 1) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    try {
      const VOW = { a: [800, 1250], e: [520, 1850], i: [320, 2300], o: [520, 900], u: [360, 780], y: [400, 1600] }
      const map = { а: 'a', я: 'a', е: 'e', э: 'e', и: 'i', й: 'i', ы: 'y', о: 'o', ё: 'o', у: 'u', ю: 'u', ъ: 'y', ь: 'i' }
      const c = String(ch).toLowerCase()
      const key = map[c] || c
      const v = VOW[key] || this._lastVowel || VOW.a
      if (VOW[key]) this._lastVowel = v
      const scale = prof.scale || [0, 2, 4, 7, 9, 12, 14]
      // gentle melodic walk, mostly steps, sometimes a leap
      const r = Math.random()
      this._bIdx = Math.max(0, Math.min(scale.length - 1, (this._bIdx ?? 2) + (r < 0.4 ? 1 : r < 0.8 ? -1 : (r < 0.9 ? 2 : -2))))
      const f = prof.base * Math.pow(2, scale[this._bIdx] / 12)
      this.#voiceNote(prof, f, 0.13 / (prof.speed || 1), vol, v)
    } catch (e) { /* never break the game */ }
  }

  /** end of a sentence: a little sung cadence (falls for ".", rises for "?", leaps for "!") */
  cadence (prof, kind = '.', vol = 1) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    try {
      const steps = kind === '?' ? [0, 4, 7] : kind === '!' ? [0, 7, 12] : [4, 2, 0]
      const base = prof.base * (kind === '.' ? 1 : 1.06)
      steps.forEach((st, i) => setTimeout(() => this.#voiceNote(prof, base * Math.pow(2, st / 12), 0.16, vol * (i === 2 ? 1 : 0.8), this._lastVowel || [800, 1250], i === 2), i * 70))
      this._bIdx = 2
    } catch (e) { /* ignore */ }
  }

  #voiceNote (prof, f, dur, vol, v, sparkle = false) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const t = ctx.currentTime
    const out = ctx.createGain()
    out.gain.setValueAtTime(0.0001, t)
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.15 * vol), t + 0.012)
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.1 * vol), t + dur * 0.55)
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    // voice body with a sliding attack and vibrato
    const o = ctx.createOscillator(); o.type = prof.wave || 'triangle'
    o.frequency.setValueAtTime(f * (prof.glide || 1.08), t)
    o.frequency.exponentialRampToValueAtTime(f, t + 0.035)
    const vib = ctx.createOscillator(); vib.frequency.value = prof.vibrato || 6.5
    const vg = ctx.createGain(); vg.gain.value = f * 0.018
    vib.connect(vg).connect(o.frequency)
    // vowel colour (soft formants) mixed with the dry tone
    const mix = ctx.createGain()
    const b = prof.bright || 1
    v.forEach((fr, i) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr * b; bp.Q.value = 4
      const fg = ctx.createGain(); fg.gain.value = i ? 0.45 : 0.7
      o.connect(bp).connect(fg).connect(mix)
    })
    const dry = ctx.createGain(); dry.gain.value = 0.55
    o.connect(dry).connect(mix)
    // sparkle: a quiet bell-like octave (and a fifth above for the magical characters)
    const sp = ctx.createOscillator(); sp.type = 'sine'; sp.frequency.value = f * 2
    const sg = ctx.createGain(); sg.gain.value = (prof.sparkle ?? 0.25) * (sparkle ? 1.6 : 1)
    sp.connect(sg).connect(mix)
    let sp2 = null
    if ((prof.sparkle ?? 0) > 0.3) {
      sp2 = ctx.createOscillator(); sp2.type = 'sine'; sp2.frequency.value = f * 3
      const s2 = ctx.createGain(); s2.gain.value = 0.08
      sp2.connect(s2).connect(mix)
    }
    if (prof.breathy) {
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuf
      const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = v[1] * b; hp.Q.value = 2.5
      const ng = ctx.createGain(); ng.gain.value = 0.2
      n.connect(hp).connect(ng).connect(mix); n.start(t, Math.random()); n.stop(t + dur)
    }
    mix.connect(out)
    out.connect(this.sfxBus)
    // a touch more echo than other sounds: voices from far away
    const wet = ctx.createGain(); wet.gain.value = prof.echo ?? 0.35
    out.connect(wet).connect(this.reverb)
    ;[o, vib, sp, sp2].forEach(x => { if (x) { x.start(t); x.stop(t + dur + 0.03) } })
  }

  /** freeze / unfreeze every sound (used by the pause screen) */
  suspendAll () { try { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend() } catch (e) { /* ignore */ } }
  resumeAll () { try { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume() } catch (e) { /* ignore */ } }

  dispose () {
    clearInterval(this.timer); clearInterval(this.ambTimer)
    this.ctx?.close()
  }
}

export const audio = new AudioEngine()
