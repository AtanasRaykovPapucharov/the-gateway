import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { Input } from './Input.js'
import { Player } from './Player.js'
import { World } from './World.js'
import { WORLDS } from './worlds/index.js'
import { Bursts } from './fx/Burst.js'
import { shared } from './fx/materials.js'
import { Emitter, Ticker, clamp, damp, dampAngle, dist2, lerp, smoothstep } from './util.js'

const REVEAL_DIST = 15
const WHISPER_AFTER = 70

export class Game extends Emitter {
  constructor (canvas, { audio, quality = 'medium', guide = true, sensitivity = 1 } = {}) {
    super()
    this.canvas = canvas
    this.audio = audio
    this.quality = quality
    this.guideOn = guide
    this.paused = true
    this.time = 0
    this.phase = 'idle'
    this.index = -1
    this.shake = 0
    this.arrivalT = 0
    this.cinematic = false
    this.cineSpeaker = null
    this.cineLook = new THREE.Vector3()
    this.cineAngle = 0
    this.cineSide = 1
    this.portalCine = 0
    this.nearNpc = null

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.2, 900)
    this.cam = { yaw: 0, pitch: 0.38, dist: 9.5, targetDist: 9.5, lastManual: 0, intro: 0 }
    this.camTarget = new THREE.Vector3()

    this.input = new Input(canvas)
    this.input.sensitivity = sensitivity
    this.player = new Player()
    this.scene.add(this.player.group, this.player.blob)
    this.bursts = new Bursts(this.scene)
    this.#guideArrow()
    this.#wirePlayerSounds()
    this.#setupComposer()

    this._resize = () => this.resize()
    this.ro = new ResizeObserver(this._resize)
    this.ro.observe(canvas.parentElement || canvas)
    this.resize()

    this.clock = new Ticker()
    this.frame = 0
    this.renderer.setAnimationLoop(() => this.#tick())
    if (typeof window !== 'undefined') window.__game = this
  }

  // ------------------------------------------------------------ setup
  #setupComposer () {
    const q = this.quality
    const dpr = window.devicePixelRatio || 1
    this.renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) : q === 'high' ? Math.min(dpr, 2) : Math.min(dpr, 1.5))
    this.renderer.shadowMap.enabled = q !== 'low'
    this.composer?.dispose?.()
    this.composer = null
    if (q !== 'low') {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q === 'high' ? 4 : 2 })
      this.composer = new EffectComposer(this.renderer, rt)
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.55, 0.82)
      this.composer.addPass(this.bloom)
      this.composer.addPass(new OutputPass())
    }
  }

  setQuality (q) {
    if (q === this.quality) return
    this.quality = q
    this.#setupComposer()
    this.resize()
  }

  setGuide (on) { this.guideOn = on }
  setSensitivity (s) { this.input.sensitivity = s }

  resize () {
    const el = this.canvas.parentElement || this.canvas
    const w = el.clientWidth || window.innerWidth; const h = el.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = w / h < 0.8 ? 70 : 58
    this.baseFov = this.camera.fov
    this.camera.updateProjectionMatrix()
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio())
      this.composer.setSize(w, h)
      this.bloom.resolution.set(w / 2, h / 2)
    }
  }

  #guideArrow () {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0.55); shape.lineTo(0.42, -0.25); shape.lineTo(0, -0.05); shape.lineTo(-0.42, -0.25); shape.closePath()
    const g = new THREE.ShapeGeometry(shape)
    g.rotateX(-Math.PI / 2)
    this.arrowM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe08a').multiplyScalar(2), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })
    this.arrow = new THREE.Mesh(g, this.arrowM)
    this.arrow.renderOrder = 5
    this.scene.add(this.arrow)
  }

  #wirePlayerSounds () {
    const p = this.player
    const feet = () => new THREE.Vector3(p.pos.x, p.pos.y + 0.15, p.pos.z)
    const dust = () => this.world?.cfg.palette.dust || '#f0e0c8'
    p.events.step = (k) => {
      this.audio?.sfx('step', this.world?.cfg.ground, k)
      if (k > 0.7) this.bursts.spawn(feet(), dust(), { count: 5, speed: 1.6, up: 0.6, life: 0.6, size: 0.55, gravity: 0.6, additive: false, flat: true })
    }
    p.events.jump = () => {
      this.audio?.sfx('jump')
      this.bursts.spawn(feet(), dust(), { count: 8, speed: 2.2, up: 0.4, life: 0.5, size: 0.5, gravity: 0, additive: false, flat: true })
    }
    p.events.land = (impact = 0.3) => {
      this.audio?.sfx('land', this.world?.cfg.ground)
      this.bursts.spawn(feet(), dust(), { count: 10 + Math.round(impact * 14), speed: 3 + impact * 3, up: 0.5, life: 0.7, size: 0.6, gravity: 0.4, additive: false, flat: true })
      this.bursts.ring(feet(), dust(), 2.5 + impact * 2, 0.5, { additive: false, opacity: 0.5 })
      this.shake = Math.max(this.shake, impact * 0.35)
    }
    p.events.splash = () => {
      this.audio?.sfx('splash')
      this.bursts.spawn(feet(), '#ffffff', { count: 24, speed: 4, up: 4, life: 0.8, size: 0.45, gravity: -9, additive: false })
      this.bursts.ring(new THREE.Vector3(p.pos.x, this.world.waterLevel + 0.15, p.pos.z), '#ffffff', 4, 0.9, { additive: false, opacity: 0.7 })
    }
    p.events.stroke = () => {
      if (this.world?.waterLevel === null) return
      this.bursts.ring(new THREE.Vector3(p.pos.x, this.world.waterLevel + 0.15, p.pos.z), '#ffffff', 2.6, 0.9, { additive: false, opacity: 0.55 })
    }
  }

  sfx (name, arg) { this.audio?.sfx(name, arg) }

  // ------------------------------------------------------------ world flow
  loadWorld (index, { loreTaken = [], completed = false, introSeen = false } = {}) {
    if (this.world) {
      this.scene.remove(this.world.root)
      this.world.dispose()
      this.bursts.dispose()
    }
    const cfg = WORLDS[index]
    this.index = index
    this.world = new World(this, cfg, index, this.quality, { introSeen })
    this.world.onBoundary = (p) => this.#edge(p)
    this.edgeT = 0
    this.edgeToast = false
    this.portalCine = 0
    this.nearNpc = null
    this.scene.add(this.world.root)
    this.scene.fog = this.world.fog
    this.world.setLoreTaken(loreTaken)
    this.player.setNight(!!cfg.night)
    this.player.spawn(cfg.start.x, cfg.start.z, this.world, cfg.start.yaw || 0)
    this.player.group.scale.setScalar(0.001)
    this.player.frozen = false
    this.player.group.visible = true
    this.arrivalT = 1.1 // the traveller steps out of light after the camera swoop starts
    this.cam.yaw = cfg.start.yaw || 0
    this.cam.pitch = 0.38
    this.cam.intro = 1
    this.phase = 'mission'
    this.seekTime = 0
    this.whisper = false
    this.resonance = 0
    this._resT = 0
    this._pingT = 0
    this.audio?.playWorld(cfg.music, cfg.ambience)
    this.emit('worldReady', { index, total: this.world.mission.total })
    this.emit('progress', { count: 0, total: this.world.mission.total })
    if (completed) this.debugComplete(true)
    this.#updateCamera(0.016, true)
  }

  onMissionComplete () {
    if (this.phase !== 'mission') return
    this.world.cfg.onComplete?.(this.world, this.world.api)
    this.phase = 'seek'
    this.seekTime = 0
    this.world.portal.awaken()
    this.audio?.sfx('complete')
    this.emit('missionComplete', { index: this.index })
  }

  onLore (i) {
    this.audio?.sfx('lore')
    this.emit('lore', { world: this.index, index: i })
  }

  // ------------------------------------------------------------ loop
  #tick () {
    const rawDt = Math.min(this.clock.getDelta(), 0.05)
    this.frame++
    if (!this.world) return
    if (this.paused) {
      if (this.frame % 3 === 0) this.#render()
      return
    }
    this.time += rawDt
    shared.time.value = this.time
    shared.player.value.copy(this.player.pos)
    if (this.cinematic) this.#updateCinematic(rawDt)
    else this.#update(rawDt)
    this.#render()
  }

  #render () {
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  #update (dt) {
    const t = this.time
    const inp = this.input.read()
    if (this.cam.intro > 0.3) { inp.x = 0; inp.y = 0; inp.jump = false }
    this.#arrival(dt)
    if (this.portalCine > 0) { inp.x = 0; inp.y = 0; inp.jump = false }
    this.player.update(dt, inp, this.world, this.cam.yaw)
    this.world.update(dt, t, this.player, this.camera)
    // someone to talk to?
    let near = null
    for (const id in this.world.npcs) { const n = this.world.npcs[id]; if (n.group.visible && n.near && n.vanishT < 0) near = id }
    if (near !== this.nearNpc) { this.nearNpc = near; this.emit('npcNear', { id: near }) }
    if (this.phase === 'mission' || this.phase === 'seek' || this.phase === 'revealed') this.world.mission.update(dt, t, this.player)
    this.bursts.update(dt)
    this.#portalLogic(dt)
    this.#updateCamera(dt, false, inp)
    this.#updateArrow(dt, t)
  }

  #arrival (dt) {
    if (this.arrivalT > 0) {
      this.arrivalT -= dt
      if (this.arrivalT <= 0) {
        this.player.materialize()
        const p = this.player.pos
        this.bursts.spawn(new THREE.Vector3(p.x, p.y + 1, p.z), this.world.cfg.palette.portal[1], { count: 50, speed: 5, up: 3 })
        this.bursts.ring(new THREE.Vector3(p.x, p.y + 0.1, p.z), this.world.cfg.palette.portal[0], 5, 0.9)
        this.audio?.sfx('echo', 2)
      }
    }
  }

  /** the edge of the world shimmers when you lean against it */
  #edge (p) {
    if (this.time - this.edgeT < 0.18) return
    this.edgeT = this.time
    const c = this.world.center
    const out = new THREE.Vector3(p.x - c[0], 0, p.z - c[1]).normalize()
    const side = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar((Math.random() - 0.5) * 3)
    const at = new THREE.Vector3(p.x + out.x * 0.9 + side.x, p.y + 0.4 + Math.random() * 1.6, p.z + out.z * 0.9 + side.z)
    this.bursts.spawn(at, this.world.cfg.palette.portal[1], { count: 6, speed: 0.8, up: 1.5, life: 0.9, size: 0.45, gravity: 0.5 })
    if (!this.edgeToast) { this.edgeToast = true; this.emit('toast', { key: 'toast.edge' }); this.audio?.sfx('hover') }
  }

  #portalLogic (dt) {
    const w = this.world; const p = this.player.pos; const portal = w.portal
    const d = dist2(p.x, p.z, portal.group.position.x, portal.group.position.z)
    if (this.phase === 'seek') {
      this.seekTime += dt
      const close = 1 - smoothstep(REVEAL_DIST, 120, d)
      this.resonance = damp(this.resonance, close, 4, dt)
      this._pingT -= dt
      if (this._pingT <= 0) {
        this.audio?.sfx('ping', this.resonance)
        this._pingT = lerp(1.9, 0.2, this.resonance)
      }
      this._resT -= dt
      if (this._resT <= 0) { this._resT = 0.1; this.emit('resonance', { value: this.resonance, active: true }) }
      if (this.seekTime > WHISPER_AFTER && !this.whisper) { this.whisper = true; this.emit('toast', { key: 'toast.whisper' }) }
      if (d < REVEAL_DIST) {
        this.phase = 'revealed'
        portal.doReveal()
        this.audio?.sfx('reveal')
        this.shake = 0.6
        this.portalCine = 3.4
        this.bursts.ring(portal.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)), '#ffffff', 16, 1.6)
        this.bursts.spawn(portal.group.position.clone().add(new THREE.Vector3(0, 1, 0)), w.cfg.palette.portal[1], { count: 90, speed: 10, up: 6 })
        this.emit('resonance', { value: 1, active: false })
        this.emit('portalRevealed')
      }
    } else if (this.phase === 'revealed') {
      if (portal.isOpen && d < 2.6 && Math.abs(p.y - portal.group.position.y) < 3) this.#enterPortal()
    } else if (this.phase === 'entering') {
      this.enterT += dt
      const k = Math.min(1, this.enterT / 1.4)
      const target = portal.group.position.clone().add(new THREE.Vector3(0, 2.2, 0))
      this.player.pos.lerp(target, 1 - Math.exp(-4 * dt))
      this.player.group.scale.setScalar(Math.max(0.01, 1 - k))
      this.player.body.rotation.y += dt * 12 * k
      this.camera.fov = lerp(this.camera.fov, 100, dt * 1.5)
      this.camera.updateProjectionMatrix()
      if (k >= 1 && !this.entered) { this.entered = true; this.emit('portalEnter', { index: this.index }) }
    }
  }

  #enterPortal () {
    this.phase = 'entering'
    this.enterT = 0
    this.entered = false
    this.player.frozen = true
    this.audio?.sfx('enter')
    this.emit('portalEntering', { index: this.index })
  }

  #updateCamera (dt, snap = false, inp = null) {
    const c = this.cam
    if (this.portalCine > 0) {
      this.portalCine -= dt
      this.input.consumeLook()
      const pp = this.world.portal.group.position
      const p = this.player.pos
      const away = new THREE.Vector3(p.x - pp.x, 0, p.z - pp.z)
      if (away.lengthSq() < 0.01) away.set(0, 0, 1)
      away.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.35 + (3.4 - this.portalCine) * 0.08)
      const pos = new THREE.Vector3(pp.x + away.x * 13, pp.y + 4.5, pp.z + away.z * 13)
      const g = this.world.groundAt(pos.x, pos.z)
      if (Number.isFinite(g) && pos.y < g + 1) pos.y = g + 1
      this.camera.position.lerp(pos, 1 - Math.exp(-2.4 * dt))
      this.cineLook.lerp(new THREE.Vector3(pp.x, pp.y + 2.5, pp.z), 1 - Math.exp(-4 * dt))
      this.camera.lookAt(this.cineLook)
      if (this.portalCine <= 0) this.#syncCamFromPose()
      return
    }
    const look = this.input.consumeLook()
    if (Math.abs(look.dx) + Math.abs(look.dy) > 0.0001) c.lastManual = this.time
    c.yaw -= look.dx
    c.pitch = clamp(c.pitch + look.dy, -0.15, 1.2)
    c.targetDist = clamp(c.targetDist + look.zoom, 4.5, 20)
    // gentle auto-follow behind the traveller when walking forward
    if (inp && this.time - c.lastManual > 1.6 && inp.y > 0.3 && this.player.speed > 2) {
      c.yaw = dampAngle(c.yaw, this.player.yaw, 0.9, dt)
    }
    let dist = c.targetDist; let pitch = c.pitch
    if (c.intro > 0) {
      c.intro = Math.max(0, c.intro - dt * 0.42)
      const e = c.intro * c.intro * (3 - 2 * c.intro)
      dist = lerp(dist, 34, e); pitch = lerp(pitch, 0.85, e)
    }
    c.dist = snap ? dist : damp(c.dist, dist, 6, dt)
    const p = this.player.pos
    this.camTarget.set(p.x, p.y + 1.7, p.z)
    const cp = Math.cos(pitch)
    const pos = new THREE.Vector3(
      this.camTarget.x + Math.sin(c.yaw) * cp * c.dist,
      this.camTarget.y + Math.sin(pitch) * c.dist,
      this.camTarget.z + Math.cos(c.yaw) * cp * c.dist
    )
    const g = this.world.groundAt(pos.x, pos.z)
    if (Number.isFinite(g) && pos.y < g + 0.8) pos.y = g + 0.8
    if (this.world.waterLevel !== null && pos.y < this.world.waterLevel + 0.6) pos.y = this.world.waterLevel + 0.6
    if (snap) this.camera.position.copy(pos)
    else this.camera.position.lerp(pos, 1 - Math.exp(-14 * dt))
    this.camera.lookAt(this.camTarget)
    if (this.shake > 0.001) {
      this.shake *= Math.exp(-7 * dt)
      const s = this.shake
      this.camera.rotation.z += Math.sin(this.time * 47) * s * 0.06
      this.camera.position.y += Math.sin(this.time * 61) * s * 0.4
    }
    if (this.phase !== 'entering') {
      const baseFov = this.camera.aspect < 0.8 ? 70 : 58
      const runFov = baseFov + clamp((this.player.speed - 7.2) / 4.3, 0, 1) * 6
      if (Math.abs(this.camera.fov - runFov) > 0.05) { this.camera.fov = damp(this.camera.fov, runFov, 4, dt); this.camera.updateProjectionMatrix() }
    }
  }

  #updateArrow (dt, t) {
    const p = this.player.pos
    let target = null; let color = '#ffe08a'
    if (this.phase === 'mission' && this.guideOn) {
      let best = Infinity
      for (const v of this.world.mission.targets()) {
        const d = dist2(p.x, p.z, v.x, v.z)
        if (d < best) { best = d; target = v }
      }
      if (best < 3.5) target = null
    } else if (this.phase === 'seek' && this.whisper) {
      target = this.world.portal.group.position; color = '#ff9ad5'
    }
    if (!target || this.player.frozen) { this.arrowM.opacity = damp(this.arrowM.opacity, 0, 8, dt); if (this.arrowM.opacity < 0.02) this.arrow.visible = false; return }
    this.arrow.visible = true
    this.arrowM.color.set(color).multiplyScalar(2)
    const a = Math.atan2(target.x - p.x, target.z - p.z)
    const r = 1.9
    this.arrow.position.set(p.x + Math.sin(a) * r, p.y + 0.25, p.z + Math.cos(a) * r)
    this.arrow.rotation.y = a + Math.PI
    this.arrowM.opacity = damp(this.arrowM.opacity, 0.55 + Math.sin(t * 4) * 0.25, 8, dt)
  }

  // ------------------------------------------------------------ cinematic dialogue
  /** speaker id → frame that character (or orbit the traveller); false → back to play */
  setCinematic (speaker) {
    const on = speaker !== false && speaker !== null && speaker !== undefined
    if (on && !this.cinematic) {
      this.cineLook.copy(this.camTarget)
      this.cineAngle = Math.atan2(this.camera.position.x - this.player.pos.x, this.camera.position.z - this.player.pos.z)
    }
    if (on && speaker !== this.cineSpeaker) {
      const npc = this.world?.npcs[speaker]
      if (npc) {
        const p = this.player.pos; const a = npc.group.position
        const perpX = -(a.z - p.z); const perpZ = a.x - p.x
        this.cineSide = ((this.camera.position.x - p.x) * perpX + (this.camera.position.z - p.z) * perpZ) >= 0 ? 1 : -1
      }
    }
    if (!on && this.cinematic) this.#syncCamFromPose()
    this.cinematic = on
    this.cineSpeaker = on ? speaker : null
    this.input.enabled = !on && !this.paused
    if (this.world) for (const id in this.world.npcs) this.world.npcs[id].setTalking(on && id === speaker)
  }

  #updateCinematic (dt) {
    const t = this.time
    this.#arrival(dt)
    this.player.update(dt, { x: 0, y: 0, run: false, jump: false }, this.world, this.cam.yaw)
    this.world.update(dt, t, this.player, this.camera)
    this.bursts.update(dt)
    this.input.consumeLook()
    this.arrowM.opacity = damp(this.arrowM.opacity, 0, 8, dt)
    const p = this.player.pos
    const npc = this.world.npcs[this.cineSpeaker]
    let pos; let look
    if (npc && npc.group.visible) {
      const A = npc.headPos
      const P = new THREE.Vector3(p.x, p.y + 1.6, p.z)
      const dir = new THREE.Vector3(A.x - P.x, 0, A.z - P.z)
      const L = dir.length() || 1
      dir.divideScalar(L)
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(this.cineSide)
      const mid = A.clone().add(P).multiplyScalar(0.5)
      pos = mid.clone().addScaledVector(perp, 3.8 + L * 0.55).addScaledVector(dir, -0.8 - L * 0.25)
      pos.y = mid.y + 0.9 + L * 0.08
      look = mid.clone().lerp(A, 0.3)
      look.y -= 0.15
    } else {
      this.cineAngle += dt * 0.1
      pos = new THREE.Vector3(p.x + Math.sin(this.cineAngle) * 8.5, p.y + 3.4, p.z + Math.cos(this.cineAngle) * 8.5)
      look = new THREE.Vector3(p.x, p.y + 1.4, p.z)
    }
    const g = this.world.groundAt(pos.x, pos.z)
    if (Number.isFinite(g) && pos.y < g + 0.9) pos.y = g + 0.9
    if (this.world.waterLevel !== null && pos.y < this.world.waterLevel + 0.7) pos.y = this.world.waterLevel + 0.7
    this.camera.position.lerp(pos, 1 - Math.exp(-2.2 * dt))
    this.cineLook.lerp(look, 1 - Math.exp(-3 * dt))
    this.camera.lookAt(this.cineLook)
    if (this.camera.fov !== this.baseFov) { this.camera.fov = damp(this.camera.fov, this.baseFov ?? 58, 3, dt); this.camera.updateProjectionMatrix() }
  }

  /** hand the camera back to the follow rig from wherever the cinematic left it */
  #syncCamFromPose () {
    const p = this.player.pos; const cp = this.camera.position
    const dx = cp.x - p.x; const dz = cp.z - p.z; const dy = cp.y - (p.y + 1.7)
    const horiz = Math.max(0.5, Math.hypot(dx, dz))
    this.cam.yaw = Math.atan2(dx, dz)
    this.cam.pitch = clamp(Math.atan2(dy, horiz), -0.1, 1.1)
    this.cam.dist = clamp(Math.hypot(horiz, dy), 4.5, 20)
    this.cam.lastManual = this.time
  }

  npcLeave (id) {
    const n = this.world?.npcs[id]
    if (!n || !n.group.visible) return
    n.vanish()
    this.world.colliders = this.world.colliders.filter(c => c.seg || !(Math.abs(c.x - n.home.x) < 0.01 && Math.abs(c.z - n.home.z) < 0.01))
    this.bursts.spawn(n.headPos, '#ffd0f0', { count: 60, speed: 4, up: 3 })
    this.audio?.sfx('echo', 4)
  }

  // ------------------------------------------------------------ control
  pause () { this.paused = true; this.input.enabled = false }
  resume () { this.paused = false; this.input.enabled = !this.cinematic; this.clock.getDelta() }
  returnToSafety () {
    const s = this.world.cfg.start
    this.player.spawn(s.x, s.z, this.world, s.yaw || 0)
  }

  /** test helpers */
  debugComplete (silent = false) {
    const m = this.world.mission
    if (m.complete) return
    if (silent) { m.complete = true; this.onMissionComplete() } else { m.count = m.total; m.progress() }
  }

  debugTeleport (x, z) { this.player.spawn(x, z, this.world, this.player.yaw) }

  dispose () {
    this.renderer.setAnimationLoop(null)
    this.ro.disconnect()
    this.input.dispose()
    if (this.world) { this.world.dispose() }
    this.bursts.dispose()
    this.composer?.dispose?.()
    this.renderer.dispose()
    this.clear()
    if (window.__game === this) window.__game = null
  }
}
