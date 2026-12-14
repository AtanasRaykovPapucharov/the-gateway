import * as THREE from 'three'
import { Terrain } from './terrain.js'
import { makeSky, makeStars, makeWater, makeParticles, windMaterial } from './fx/materials.js'
import { makeNoise, mulberry32, dist2, glowSprite, damp } from './util.js'
import { Portal } from './Portal.js'
import { makeOrb, animateOrb } from './missions.js'
import { Npc } from './Npc.js'
import * as fauna from './fauna.js'

const QUALITY_SEG = { low: 96, medium: 128, high: 150 }

export class World {
  constructor (game, cfg, index, quality = 'medium', { introSeen = false } = {}) {
    this.introSeen = introSeen
    this.game = game
    this.cfg = cfg
    this.index = index
    this.quality = quality
    this.root = new THREE.Group()
    this.colliders = []
    this.platforms = []
    this.bridges = []
    this.updaters = []
    this.center = cfg.center || [0, 0]
    this.bounds = cfg.bounds || 95
    this.killY = cfg.killY ?? -30
    this.waterLevel = cfg.water ? cfg.water.level : null
    this.noise = makeNoise(cfg.seed || 7)
    this.rand = mulberry32((cfg.seed || 7) * 31 + 5)
    this.exclusions = []
    this.density = quality === 'low' ? 0.55 : quality === 'high' ? 1.25 : 1
    this.mats = {
      std: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      wind: (s) => windMaterial({}, s)
    }
    this.build()
  }

  // ------------------------------------------------------------------ helpers
  groundAt (x, z) {
    let h = this.terrain.heightAt(x, z)
    for (const p of this.platforms) {
      if (dist2(x, z, p.x, p.z) < p.r && (p.y > h || !Number.isFinite(h))) h = p.y
    }
    for (const b of this.bridges) {
      if (!b.active) continue
      const abx = b.bx - b.ax; const abz = b.bz - b.az
      const L2 = abx * abx + abz * abz
      let t = ((x - b.ax) * abx + (z - b.az) * abz) / L2
      if (t < -0.02 || t > 1.02) continue
      t = Math.max(0, Math.min(1, t))
      const px = b.ax + abx * t; const pz = b.az + abz * t
      if (Math.hypot(x - px, z - pz) < b.w / 2) {
        const bh = b.ay + (b.by - b.ay) * t + Math.sin(t * Math.PI) * (b.arc || 0)
        if (!Number.isFinite(h) || bh > h) h = bh
      }
    }
    return h
  }

  addCollider (x, z, r, top) { this.colliders.push({ x, z, r, top }) }
  addWall (ax, az, bx, bz, r) { this.colliders.push({ seg: true, ax, az, bx, bz, r }) }
  exclude (x, z, r = 5) { this.exclusions.push([x, z, r]) }
  isFree (x, z) { return !this.exclusions.some(([ex, ez, r]) => dist2(x, z, ex, ez) < r) }
  onUpdate (fn) { this.updaters.push(fn) }

  /** Scatter points in a disc around center with rejection filter */
  scatter (count, { radius = this.bounds, minR = 0, filter = () => true, cx = this.center[0], cz = this.center[1], tries = 12 } = {}) {
    const out = []
    const n = Math.round(count * this.density)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < tries; k++) {
        const a = this.rand() * Math.PI * 2
        const r = minR + Math.sqrt(this.rand()) * (radius - minR)
        const x = cx + Math.cos(a) * r; const z = cz + Math.sin(a) * r
        const h = this.groundAt(x, z)
        if (!Number.isFinite(h)) continue
        if (!this.isFree(x, z)) continue
        if (!filter(x, z, h)) continue
        out.push({ x, z, y: h })
        break
      }
    }
    return out
  }

  /** Instanced placement. items: [{x,z,y?,s?,ry?,sy?}] */
  instance (geo, mat, items, { shadow = true, collider = 0, colliderTop, yOff = 0, receive = false } = {}) {
    if (!items.length) return null
    const m = new THREE.InstancedMesh(geo, mat, items.length)
    const d = new THREE.Object3D()
    items.forEach((it, i) => {
      const y = it.y ?? this.groundAt(it.x, it.z)
      d.position.set(it.x, y + yOff + (it.dy || 0), it.z)
      d.rotation.set(it.rx || 0, it.ry ?? this.rand() * Math.PI * 2, it.rz || 0)
      const s = it.s ?? 1
      d.scale.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || 1))
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      if (it.c) m.setColorAt(i, it.c instanceof THREE.Color ? it.c : new THREE.Color(it.c))
      if (collider) this.addCollider(it.x, it.z, collider * s, colliderTop !== undefined ? y + colliderTop * s : undefined)
    })
    m.castShadow = shadow
    m.receiveShadow = receive
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
    this.root.add(m)
    return m
  }

  mesh (geo, mat, x, z, { y, ry = 0, s = 1, shadow = true, collider = 0 } = {}) {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y ?? this.groundAt(x, z), z)
    m.rotation.y = ry
    m.scale.setScalar(s)
    m.castShadow = shadow
    m.receiveShadow = true
    this.root.add(m)
    if (collider) this.addCollider(x, z, collider * s)
    return m
  }

  addBridge (b) {
    const bridge = { w: 3, arc: 0, active: true, ...b }
    this.bridges.push(bridge)
    const len = Math.hypot(b.bx - b.ax, b.bz - b.az)
    const n = Math.max(2, Math.round(len / 1.1))
    const g = new THREE.Group()
    const plankM = bridge.material || new THREE.MeshStandardMaterial({ color: bridge.color || '#a8764a', flatShading: true, roughness: 0.9 })
    const plank = new THREE.BoxGeometry(bridge.w, 0.25, 0.9)
    const yaw = Math.atan2(b.bx - b.ax, b.bz - b.az)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const p = new THREE.Mesh(plank, plankM)
      p.position.set(b.ax + (b.bx - b.ax) * t, b.ay + (b.by - b.ay) * t + Math.sin(t * Math.PI) * bridge.arc - 0.13, b.az + (b.bz - b.az) * t)
      p.rotation.y = yaw
      p.castShadow = true; p.receiveShadow = true
      g.add(p)
    }
    if (bridge.rails !== false) {
      const railM = new THREE.MeshStandardMaterial({ color: bridge.railColor || '#6b4a30', flatShading: true })
      for (const side of [-1, 1]) {
        for (let i = 0; i <= n; i += 2) {
          const t = i / n
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 5), railM)
          const ox = Math.cos(yaw) * side * bridge.w / 2; const oz = -Math.sin(yaw) * side * bridge.w / 2
          post.position.set(b.ax + (b.bx - b.ax) * t + ox, b.ay + (b.by - b.ay) * t + Math.sin(t * Math.PI) * bridge.arc + 0.45, b.az + (b.bz - b.az) * t + oz)
          g.add(post)
        }
      }
    }
    this.root.add(g)
    bridge.group = g
    return bridge
  }

  // ------------------------------------------------------------------ build
  build () {
    const cfg = this.cfg
    const pal = cfg.palette
    const scene = this.root
    // sky + fog
    this.sky = makeSky(pal.sky)
    scene.add(this.sky)
    if (pal.stars) { this.stars = makeStars(1800, pal.stars); scene.add(this.stars) }
    this.fog = new THREE.FogExp2(pal.fog, pal.fogDensity)

    // lights
    this.hemi = new THREE.HemisphereLight(pal.hemi[0], pal.hemi[1], pal.hemi[2])
    scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight(pal.sunLight[0], pal.sunLight[1])
    this.sunDir = new THREE.Vector3(...pal.sky.sunDir).normalize()
    this.sun.castShadow = this.quality !== 'low'
    const sm = this.quality === 'high' ? 2048 : 1024
    this.sun.shadow.mapSize.set(sm, sm)
    const sc = this.sun.shadow.camera
    sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 220
    this.sun.shadow.bias = -0.0008
    this.sun.shadow.normalBias = 0.6
    scene.add(this.sun, this.sun.target)

    // terrain
    const seg = QUALITY_SEG[this.quality] || 128
    this.terrain = new Terrain({
      size: cfg.size || 260,
      seg: cfg.seg || Math.round(seg * (cfg.size || 260) / 260),
      height: (x, z) => cfg.height(x, z, this.noise),
      color: (x, z, h, slope) => cfg.color(x, z, h, slope, this.noise)
    })
    scene.add(this.terrain.mesh)

    // reserve key locations
    this.exclude(cfg.start.x, cfg.start.z, 6)
    this.exclude(cfg.portal.x, cfg.portal.z, 6)
    ;(cfg.lore || []).forEach(l => this.exclude(l.x, l.z, 3))
    ;(cfg.npcs || []).forEach(n => this.exclude(n.x, n.z, 3))

    // world-specific props / structures (also sets up platforms/bridges)
    this.api = cfg.build(this) || {}

    // water (after props: may depend on platforms)
    if (cfg.water) {
      this.heightTex = this.terrain.heightTexture(160)
      this.water = makeWater({
        size: (cfg.size || 260) * 3, level: cfg.water.level, shallow: cfg.water.shallow, deep: cfg.water.deep,
        foam: cfg.water.foam || '#ffffff', fog: { color: pal.fog, density: pal.fogDensity }, heightTex: this.heightTex,
        terrainSize: this.terrain.size, opacity: cfg.water.opacity ?? 0.9, sunDir: pal.sky.sunDir
      })
      this.water.visible = cfg.water.visible !== false
      scene.add(this.water)
    }

    // ambient particles
    ;(cfg.particles || []).forEach(p => {
      const pts = makeParticles({ ...p, count: Math.round(p.count * this.density) })
      pts.userData.follow = p.follow !== false
      scene.add(pts)
      this.particles = this.particles || []
      this.particles.push(pts)
    })

    // portal
    const pc = cfg.portal
    this.portal = new Portal({ c1: pal.portal[0], c2: pal.portal[1], stone: pal.portal[2] })
    const py = this.groundAt(pc.x, pc.z)
    this.portal.place(pc.x, py, pc.z, pc.yaw || 0)
    scene.add(this.portal.group)

    // lore feathers
    this.lore = (cfg.lore || []).map((l, i) => {
      const o = makeOrb('feather', pal.lore || '#ffffff')
      o.position.set(l.x, this.groundAt(l.x, l.z) + (l.y ?? 1.4), l.z)
      o.userData.glow.scale.setScalar(2.6)
      scene.add(o)
      return { o, i, taken: false }
    })

    // the Thorn Warden - a silent watcher
    if (cfg.warden) this.#buildWarden(cfg.warden)

    // people who live here
    this.npcs = {}
    ;(cfg.npcs || []).forEach(n => {
      if (n.leaveAfterIntro && this.introSeen) return
      const npc = new Npc(n.id, { glowing: n.glowing })
      npc.place(this, n.x, n.z, n.yaw || 0)
      npc.cfg = n
      if (n.hidden) npc.group.visible = false
      this.root.add(npc.group)
      if (!n.hidden) this.addCollider(n.x, n.z, 0.55)
      this.npcs[n.id] = npc
    })

    // wildlife
    const fa = cfg.fauna || {}
    if (fa.butterflies) fauna.butterflies(this, fa.butterflies)
    if (fa.fish) fauna.jumpingFish(this, fa.fish)
    if (fa.birds) fauna.groundBirds(this, fa.birds)

    // mission
    this.mission = cfg.mission(this, this.api)
  }

  #buildWarden ({ x, z }) {
    const g = new THREE.Group()
    const metal = new THREE.MeshStandardMaterial({ color: '#4a4f5e', metalness: 0.9, roughness: 0.25, flatShading: true })
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 2.6, 6), metal); body.position.y = 2.2
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), metal); head.position.y = 3.9; head.scale.y = 1.3
    g.add(body, head)
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.9 + Math.random() * 0.8, 4), metal)
      const a = Math.random() * Math.PI * 2; const y = 1.2 + Math.random() * 3
      sp.position.set(Math.cos(a) * 0.45, y, Math.sin(a) * 0.45)
      sp.rotation.z = -Math.cos(a) * 1.2; sp.rotation.x = Math.sin(a) * 1.2
      g.add(sp)
    }
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 2.4, 4), metal)
      arm.position.set(side * 0.75, 2.4, 0); arm.rotation.z = side * 0.35
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 3), metal)
      blade.position.set(side * 1.15, 1.1, 0); blade.rotation.x = Math.PI
      g.add(arm, blade)
    }
    const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a3a').multiplyScalar(3) })
    for (const side of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), eyeM); e.position.set(side * 0.18, 4.0, -0.42); g.add(e) }
    const glow = glowSprite('#ff2a3a', 2.5, 0.5); glow.position.y = 4; g.add(glow)
    g.position.set(x, this.groundAt(x, z), z)
    g.traverse(o => { if (o.isMesh) o.castShadow = true })
    this.root.add(g)
    this.warden = { g, gone: false, fade: 1, seen: false }
  }

  // ------------------------------------------------------------------ update
  update (dt, t, player, camera) {
    // keep shadow camera on the player
    const p = player.pos
    this.sun.position.set(p.x + this.sunDir.x * 80, p.y + this.sunDir.y * 80, p.z + this.sunDir.z * 80)
    this.sun.target.position.copy(p)
    this.sky.position.copy(camera.position)
    if (this.stars) this.stars.position.copy(camera.position)
    if (this.particles) this.particles.forEach(pt => { if (pt.userData.follow) pt.material.uniforms.center.value.set(p.x, 0, p.z) })
    if (this.water) { this.water.position.x = Math.round(p.x / 20) * 20; this.water.position.z = Math.round(p.z / 20) * 20 }
    this.portal.update(dt, t)
    for (const fn of this.updaters) fn(dt, t, player)
    for (const id in this.npcs) this.npcs[id].update(dt, t, player)

    // lore
    for (const l of this.lore) {
      if (l.taken) continue
      animateOrb(l.o, t, dt)
      if (dist2(p.x, p.z, l.o.position.x, l.o.position.z) < 1.8 && Math.abs(p.y + 1 - l.o.position.y) < 2.6) {
        l.taken = true
        l.o.visible = false
        this.game.bursts.spawn(l.o.position, '#ffffff', { count: 40, speed: 5 })
        this.game.onLore(l.i)
      }
    }

    // warden
    if (this.warden && !this.warden.gone) {
      const w = this.warden
      w.g.lookAt(p.x, w.g.position.y, p.z)
      const d = dist2(p.x, p.z, w.g.position.x, w.g.position.z)
      if (d < 55 && !w.seen) { w.seen = true; this.game.emit('toast', { key: 'toast.warden' }); this.game.sfx('warden') }
      if (d < 24) {
        w.gone = true
        this.game.bursts.spawn(w.g.position.clone().add(new THREE.Vector3(0, 2, 0)), '#ff2a3a', { count: 60, speed: 4 })
        this.game.sfx('glitch')
        w.g.visible = false
      } else {
        w.g.children.forEach(c => { if (c.isSprite) c.material.opacity = 0.4 + Math.random() * 0.2 })
      }
    }
  }

  setLoreTaken (indices) {
    this.lore.forEach(l => { if (indices.includes(l.i)) { l.taken = true; l.o.visible = false } })
  }

  dispose () {
    this.root.traverse(o => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()) }
    })
    this.heightTex?.dispose()
    this.updaters = []
  }

  // generic helpers for world builders
  flock ({ count = 9, cx = 0, cz = 0, y = 30, r = 40, color = '#3a2a4a', speed = 0.25 }) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.9, 0, 0.3, 0, 0, -0.3, 0, 0.1, 0.4, 0, 0, -0.3, 0.9, 0, 0.3, 0, 0.1, 0.4], 3))
    geo.computeVertexNormals()
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), count)
    m.frustumCulled = false
    this.root.add(m)
    const d = new THREE.Object3D()
    const offs = Array.from({ length: count }, () => [this.rand() * 6 - 3, this.rand() * 3, this.rand() * 6 - 3, this.rand() * 6])
    this.onUpdate((dt, t) => {
      const a = t * speed
      offs.forEach((o, i) => {
        const aa = a + o[0] * 0.02
        d.position.set(cx + Math.cos(aa) * r + o[0], y + o[1] + Math.sin(t + o[3]) * 0.6, cz + Math.sin(aa) * r + o[2])
        d.rotation.set(0, -aa, 0)
        const flap = 0.5 + Math.abs(Math.sin(t * 8 + o[3])) * 0.8
        d.scale.set(1.3, flap, 1.3)
        d.updateMatrix(); m.setMatrixAt(i, d.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    })
  }

  clouds ({ count = 14, y = [35, 55], r = 160, speed = 1.2, color = '#ffffff', opacity = 0.9, scale = [1.5, 3], minR = 0, flat = 1 }) {
    const geos = []
    for (let i = 0; i < 3; i++) geos.push(cloudGeo(this.rand))
    const mat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 1, transparent: opacity < 1, opacity, emissive: color, emissiveIntensity: 0.25 })
    const groups = geos.map(() => [])
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2; const rr = minR + Math.sqrt(this.rand()) * (r - minR)
      groups[i % 3].push({ x: this.center[0] + Math.cos(a) * rr, z: this.center[1] + Math.sin(a) * rr, y: y[0] + this.rand() * (y[1] - y[0]), s: scale[0] + this.rand() * (scale[1] - scale[0]), sy: flat, ry: this.rand() * 6 })
    }
    const meshes = groups.map((items, i) => this.instance(geos[i], mat, items, { shadow: false })).filter(Boolean)
    meshes.forEach(m => { m.userData.drift = 0 })
    this.onUpdate((dt) => { meshes.forEach(m => { m.rotation.y += speed * dt * 0.004 }) })
    return meshes
  }

  glowPoint (x, y, z, color, size = 4, opacity = 0.9) {
    const s = glowSprite(color, size, opacity)
    s.position.set(x, y, z)
    this.root.add(s)
    return s
  }

  /** Grow-in animation helper for completion transformations */
  growIn (obj, delay = 0, dur = 1.5) {
    obj.scale.setScalar(0.001)
    obj.visible = true
    let t = -delay
    const target = obj.userData.targetScale ?? 1
    const fn = (dt) => {
      t += dt
      if (t < 0) return
      const k = Math.min(1, t / dur)
      const e = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2)
      obj.scale.setScalar(Math.max(0.001, target * e))
      if (k >= 1) { const i = this.updaters.indexOf(fn); if (i >= 0) this.updaters.splice(i, 1) }
    }
    this.onUpdate(fn)
  }

  fadeTo (getter, setter, to, speed = 1.5) {
    const fn = (dt) => {
      const v = damp(getter(), to, speed, dt)
      setter(v)
      if (Math.abs(v - to) < 0.002) { setter(to); const i = this.updaters.indexOf(fn); if (i >= 0) this.updaters.splice(i, 1) }
    }
    this.onUpdate(fn)
  }
}

function cloudGeo (rand) {
  const parts = []
  for (let i = 0; i < 5; i++) {
    const r = 2 + rand() * 2.2
    const g = new THREE.IcosahedronGeometry(r, 1)
    g.translate((i - 2) * 2.4, rand() * 1.2, (rand() - 0.5) * 2)
    parts.push(g)
  }
  const pos = []
  parts.forEach(g => pos.push(...g.attributes.position.array))
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  return geo
}
