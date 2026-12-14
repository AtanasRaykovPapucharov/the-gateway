// Mission types: collect, activate (with optional sequence), deliver, stealth, path
import * as THREE from 'three'
import { glowSprite, dist2, damp, clamp } from './util.js'
import { crystalGeo, featherGeo } from './props.js'
import { makeRingMaterial } from './fx/materials.js'

export function makeOrb (kind, color) {
  const g = new THREE.Group()
  const col = new THREE.Color(color)
  let geo
  if (kind === 'shard') geo = crystalGeo()
  else if (kind === 'feather') geo = featherGeo()
  else if (kind === 'sigil') geo = new THREE.TorusKnotGeometry(0.38, 0.1, 48, 6, 2, 3)
  else if (kind === 'seed') geo = new THREE.IcosahedronGeometry(0.5, 1)
  else if (kind === 'echo') geo = new THREE.TetrahedronGeometry(0.6, 0)
  else geo = new THREE.SphereGeometry(0.35, 12, 8)
  const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(kind === 'wisp' ? 2.6 : 1.9) }))
  const shell = new THREE.Mesh(geo.clone().scale(1.25, 1.25, 1.25), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, wireframe: kind !== 'wisp' }))
  const glow = glowSprite(col, kind === 'wisp' ? 4.5 : 3.6, 0.85)
  g.add(core, shell, glow)
  g.userData = { core, shell, glow, phase: Math.random() * 10, kind }
  return g
}

export function animateOrb (o, t, dt) {
  const u = o.userData
  u.core.rotation.y += dt * 1.6
  u.shell.rotation.y -= dt * 0.8
  u.shell.rotation.x += dt * 0.5
  o.children[0].position.y = Math.sin(t * 2 + u.phase) * 0.25
  u.shell.position.y = o.children[0].position.y
  u.glow.position.y = o.children[0].position.y
  u.glow.material.opacity = 0.7 + Math.sin(t * 3 + u.phase) * 0.15
}

class BaseMission {
  constructor (ctx, cfg) {
    this.ctx = ctx
    this.cfg = cfg
    this.game = ctx.game
    this.count = 0
    this.complete = false
    this.group = new THREE.Group()
    ctx.root.add(this.group)
  }

  get total () { return this.cfg.total ?? 0 }
  targets () { return [] }
  progress () {
    this.game.emit('progress', { count: this.count, total: this.total })
    if (this.count >= this.total && !this.complete) {
      this.complete = true
      this.game.onMissionComplete()
    }
  }

  update () {}
  dispose () {}
}

/** Collect N items. cfg.items [{x,z,y?}], cfg.kind, cfg.color, cfg.flee (wisps), cfg.home (Vector3 where collected fly to) */
export class CollectMission extends BaseMission {
  constructor (ctx, cfg) {
    super(ctx, cfg)
    this.items = cfg.items.map((p, i) => {
      const o = makeOrb(cfg.kind, cfg.colors ? cfg.colors[i % cfg.colors.length] : cfg.color)
      const y = ctx.groundAt(p.x, p.z) + (p.y ?? 1.3)
      o.position.set(p.x, y, p.z)
      this.group.add(o)
      return { o, home: new THREE.Vector3(p.x, y, p.z), taken: false, flee: 0, tired: 0, vel: new THREE.Vector3(), seed: Math.random() * 100, fly: 0 }
    })
    this._total = this.items.length
  }

  get total () { return this._total }
  targets () { return this.items.filter(i => !i.taken).map(i => i.o.position) }

  update (dt, t, player) {
    for (const it of this.items) {
      animateOrb(it.o, t, dt)
      if (it.taken) {
        if (!this.cfg.home) {
          // absorbed into the traveller: swirl in, shrink, vanish
          if (it.absorb < 1) {
            it.absorb = Math.min(1, it.absorb + dt * 3)
            const chest = new THREE.Vector3(player.pos.x, player.pos.y + 1.3, player.pos.z)
            it.o.position.lerp(chest, 1 - Math.exp(-14 * dt))
            it.o.scale.setScalar(Math.max(0.001, 1 - it.absorb))
            it.o.rotation.y += dt * 20
            if (it.absorb >= 1) it.o.visible = false
          }
          continue
        }
        if (this.cfg.home && it.fly < 1) {
          it.fly = Math.min(1, it.fly + dt * 0.5)
          const e = it.fly * it.fly
          it.o.position.lerpVectors(it.from, this.cfg.home, e)
          it.o.position.y += Math.sin(it.fly * Math.PI) * 10
          if (it.fly >= 1) it.orbit = Math.random() * 6.28
        } else if (this.cfg.home) {
          it.orbit += dt * 0.6
          it.o.position.set(this.cfg.home.x + Math.cos(it.orbit) * 6, this.cfg.home.y + Math.sin(t + it.seed) * 1.5, this.cfg.home.z + Math.sin(it.orbit) * 6)
        }
        continue
      }
      const d = dist2(player.pos.x, player.pos.z, it.o.position.x, it.o.position.z)
      if (this.cfg.flee) this.#flee(it, d, dt, t, player)
      // gentle magnetism: items drift toward the traveller when close
      if (d < 3.6 && (!this.cfg.flee || it.tired > 0)) {
        const chest = new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z)
        it.o.position.lerp(chest, 1 - Math.exp(-(3.6 - d) * 2.2 * dt))
      }
      const dy = Math.abs(player.pos.y + 1 - it.o.position.y)
      if (d < (this.cfg.radius ?? 1.6) && dy < 2.6) {
        it.taken = true
        it.from = it.o.position.clone()
        this.count++
        this.game.bursts.spawn(it.o.position, this.cfg.color || '#fff', { count: 50, speed: 7 })
        this.game.bursts.ring(new THREE.Vector3(it.o.position.x, this.ctx.groundAt(it.o.position.x, it.o.position.z) + 0.1, it.o.position.z), this.cfg.color || '#fff', 7)
        this.game.sfx('collect', this.count / this.total)
        it.absorb = 0
        player.bounce(-2.5)
        this.progress()
      }
    }
  }

  #flee (it, d, dt, t, player) {
    const g = this.ctx
    if (it.tired > 0) { it.tired -= dt; it.vel.multiplyScalar(Math.exp(-4 * dt)) } else if (d < 9) {
      it.flee += dt
      const away = new THREE.Vector3(it.o.position.x - player.pos.x, 0, it.o.position.z - player.pos.z).normalize()
      // steer back toward home if too far
      const toHome = new THREE.Vector3(it.home.x - it.o.position.x, 0, it.home.z - it.o.position.z)
      if (toHome.length() > 22) away.add(toHome.normalize().multiplyScalar(1.4)).normalize()
      away.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t * 2 + it.seed) * 0.6)
      it.vel.lerp(away.multiplyScalar(8.6), 1 - Math.exp(-3 * dt))
      if (it.flee > 2.6) { it.tired = 1.8; it.flee = 0; this.game.sfx('wisp') }
    } else {
      it.flee = Math.max(0, it.flee - dt)
      const wander = new THREE.Vector3(Math.sin(t * 0.5 + it.seed), 0, Math.cos(t * 0.4 + it.seed * 2)).multiplyScalar(1.2)
      it.vel.lerp(wander, 1 - Math.exp(-dt))
    }
    it.o.position.x += it.vel.x * dt
    it.o.position.z += it.vel.z * dt
    const r = Math.hypot(it.o.position.x - g.center[0], it.o.position.z - g.center[1])
    if (r > g.bounds - 4) { it.o.position.x *= (g.bounds - 4) / r; it.o.position.z *= (g.bounds - 4) / r }
    for (const c of g.colliders) {
      if (c.seg) continue
      const dx = it.o.position.x - c.x; const dz = it.o.position.z - c.z; const dd = Math.hypot(dx, dz)
      if (dd < c.r + 0.6 && dd > 0) { it.o.position.x = c.x + dx / dd * (c.r + 0.6); it.o.position.z = c.z + dz / dd * (c.r + 0.6) }
    }
    const gy = g.groundAt(it.o.position.x, it.o.position.z)
    it.o.position.y = damp(it.o.position.y, (Number.isFinite(gy) ? gy : it.o.position.y) + 1.4, 6, dt)
    it.o.userData.tired = it.tired > 0
    it.o.userData.glow.scale.setScalar(it.tired > 0 ? 3 : 4.5)
  }
}

/** Activate zones by standing in them. cfg.zones [{x,z,r?,hold?,color, onActivate(i), onWrong?}], cfg.sequence: array of indices */
export class ActivateMission extends BaseMission {
  constructor (ctx, cfg) {
    super(ctx, cfg)
    this.step = 0
    this.zones = cfg.zones.map((z, i) => {
      const mat = makeRingMaterial(z.color || '#ffd27a')
      const r = z.r || 3.2
      const ring = new THREE.Mesh(new THREE.CircleGeometry(r, 48), mat)
      ring.rotation.x = -Math.PI / 2
      ring.position.set(z.x, ctx.groundAt(z.x, z.z) + 0.15, z.z)
      this.group.add(ring)
      return { ...z, r, i, ring, mat, hold: 0, done: false, cool: 0 }
    })
  }

  get total () { return this.zones.length }
  targets () {
    if (this.cfg.sequence) return this.zones.filter(z => !z.done).map(z => z.ring.position)
    return this.zones.filter(z => !z.done).map(z => z.ring.position)
  }

  update (dt, t, player) {
    for (const z of this.zones) {
      z.cool = Math.max(0, z.cool - dt)
      const d = dist2(player.pos.x, player.pos.z, z.x, z.z)
      const inside = d < z.r
      z.mat.uniforms.uActive.value = damp(z.mat.uniforms.uActive.value, inside ? 1 : 0, 8, dt)
      if (z.done) { z.mat.uniforms.progress.value = 1; continue }
      if (inside && z.cool <= 0) {
        z.hold += dt
        if (!z._ticked) { z._ticked = true; this.game.sfx('charge') }
      } else { z.hold = Math.max(0, z.hold - dt * 2); z._ticked = false }
      const need = z.hold > 0 ? (z.holdTime ?? 1.4) : 1
      z.mat.uniforms.progress.value = clamp(z.hold / need, 0, 1)
      if (z.hold >= (z.holdTime ?? 1.4)) {
        z.hold = 0
        if (this.cfg.sequence) {
          const expected = this.cfg.sequence[this.step]
          if (z.i === expected) {
            z.done = true; this.step++; this.count++
            z.onActivate?.(z.i, true)
            this.game.bursts.spawn(new THREE.Vector3(z.x, z.ring.position.y + 2, z.z), z.color, { count: 40 })
            this.progress()
          } else {
            z.onActivate?.(z.i, false)
            this.game.sfx('wrong')
            this.game.emit('toast', { key: 'toast.wrongOrder' })
            // reset
            this.zones.forEach(zz => { if (zz.done) { zz.done = false; zz.onReset?.(zz.i) } zz.cool = 1.2 })
            this.step = 0; this.count = 0
            this.progress()
          }
        } else {
          z.done = true; this.count++
          z.onActivate?.(z.i, true)
          this.game.bursts.spawn(new THREE.Vector3(z.x, z.ring.position.y + 2, z.z), z.color, { count: 50 })
          this.game.bursts.ring(z.ring.position, z.color, 9)
          this.progress()
        }
      }
    }
  }
}

/** Carry items one-by-one to a drop zone. cfg.items, cfg.drop {x,z,r}, cfg.hazards [{update(dt,t)->pos, r}], cfg.onDeliver(i) */
export class DeliverMission extends BaseMission {
  constructor (ctx, cfg) {
    super(ctx, cfg)
    this.carrying = null
    this.items = cfg.items.map((p) => {
      const o = makeOrb('seed', cfg.color)
      o.position.set(p.x, ctx.groundAt(p.x, p.z) + 1.3, p.z)
      this.group.add(o)
      return { o, state: 'ground', fly: 0 }
    })
    const dm = makeRingMaterial(cfg.color)
    this.dropRing = new THREE.Mesh(new THREE.CircleGeometry(cfg.drop.r, 48), dm)
    this.dropRing.rotation.x = -Math.PI / 2
    this.dropRing.position.set(cfg.drop.x, ctx.groundAt(cfg.drop.x, cfg.drop.z) + 0.2, cfg.drop.z)
    this.dropMat = dm
    this.group.add(this.dropRing)
    this.hazardCool = 0
  }

  get total () { return this.items.length }
  targets () {
    if (this.carrying) return [this.dropRing.position]
    return this.items.filter(i => i.state === 'ground').map(i => i.o.position)
  }

  update (dt, t, player) {
    this.dropMat.uniforms.progress.value = this.count / this.total
    this.dropMat.uniforms.uActive.value = this.carrying ? 1 : 0.2
    this.hazardCool = Math.max(0, this.hazardCool - dt)
    for (const it of this.items) {
      animateOrb(it.o, t, dt)
      if (it.state === 'ground') {
        const d = dist2(player.pos.x, player.pos.z, it.o.position.x, it.o.position.z)
        if (!this.carrying && d < 1.8 && this.hazardCool <= 0) {
          it.state = 'carried'; this.carrying = it
          this.game.sfx('pickup')
          this.game.emit('toast', { key: 'toast.carry' })
        }
      } else if (it.state === 'carried') {
        const w = new THREE.Vector3(); player.carrySlot.getWorldPosition(w)
        it.o.position.lerp(w, 1 - Math.exp(-12 * dt))
        const d = dist2(player.pos.x, player.pos.z, this.cfg.drop.x, this.cfg.drop.z)
        if (d < this.cfg.drop.r) {
          it.state = 'flying'; this.carrying = null; it.from = it.o.position.clone(); it.fly = 0
          this.game.sfx('deliver')
        }
      } else if (it.state === 'flying') {
        it.fly = Math.min(1, it.fly + dt * 1.2)
        const target = new THREE.Vector3(this.cfg.drop.x, this.dropRing.position.y + 0.5, this.cfg.drop.z)
        it.o.position.lerpVectors(it.from, target, it.fly)
        it.o.position.y += Math.sin(it.fly * Math.PI) * 3
        if (it.fly >= 1) {
          it.state = 'done'; it.o.visible = false
          this.count++
          this.game.bursts.spawn(target, this.cfg.color, { count: 70, speed: 9, up: 8 })
          this.game.bursts.ring(target, this.cfg.color, 12)
          this.cfg.onDeliver?.(this.count)
          this.game.sfx('collect', this.count / this.total)
          this.progress()
        }
      }
    }
    // hazards knock the player and make them drop the seed
    for (const hz of (this.cfg.hazards || [])) {
      const p = hz.pos
      const d = dist2(player.pos.x, player.pos.z, p.x, p.z)
      if (d < hz.r && this.hazardCool <= 0) {
        const away = new THREE.Vector2(player.pos.x - p.x, player.pos.z - p.z).normalize().multiplyScalar(16)
        player.knock.copy(away)
        player.vel.y = 7; player.grounded = false
        this.hazardCool = 1.2
        this.game.sfx('gust')
        if (this.carrying) {
          const it = this.carrying
          it.state = 'ground'; this.carrying = null
          const nx = player.pos.x + away.x * 0.25; const nz = player.pos.z + away.y * 0.25
          it.o.position.set(nx, this.ctx.groundAt(nx, nz) + 1.3, nz)
          this.game.emit('toast', { key: 'toast.dropped' })
        }
      }
    }
  }
}

/** Collect while avoiding seekers. cfg.items, cfg.seekers (Seeker[]), cfg.checkpoint */
export class StealthMission extends CollectMission {
  constructor (ctx, cfg) {
    super(ctx, cfg)
    this.seekers = cfg.seekers
    this.checkpoint = new THREE.Vector3(cfg.start.x, 0, cfg.start.z)
    this.caughtCool = 0
    this.alarm = 0
  }

  update (dt, t, player) {
    const before = this.count
    super.update(dt, t, player)
    if (this.count > before) {
      const it = this.items.filter(i => i.taken).at(-1)
      this.checkpoint.set(it.home.x, 0, it.home.z)
    }
    this.caughtCool = Math.max(0, this.caughtCool - dt)
    let seen = false
    for (const s of this.seekers) {
      s.update(dt, t, this.ctx)
      if (this.complete) continue
      if (s.sees(player.pos)) seen = true
    }
    this.alarm = seen ? this.alarm + dt : Math.max(0, this.alarm - dt * 2)
    this.seekers.forEach(s => s.setAlert(this.alarm / 0.45))
    if (this.alarm > 0.45 && this.caughtCool <= 0 && !this.complete) {
      this.alarm = 0
      this.caughtCool = 2
      this.game.sfx('caught')
      this.game.emit('caught')
      player.spawn(this.checkpoint.x, this.checkpoint.z, this.ctx, player.yaw)
    }
  }

  powerDown () { this.seekers.forEach(s => s.powerDown()) }
}

/** Sequential echoes on floating islands; each reveals the next bridge. */
export class PathMission extends CollectMission {
  constructor (ctx, cfg) {
    super(ctx, cfg)
    this.items.forEach((it, i) => { it.o.visible = i === 0; it.locked = i > 0 })
  }

  targets () {
    const next = this.items.find(i => !i.taken)
    return next ? [next.o.position] : []
  }

  update (dt, t, player) {
    // only the next echo is collectable
    const next = this.items.find(i => !i.taken)
    this.items.forEach(i => { if (!i.taken) i._skip = i !== next })
    const saved = this.items
    this.items = saved.filter(i => i.taken || !i._skip)
    const before = this.count
    super.update(dt, t, player)
    this.items = saved
    if (this.count > before) {
      this.cfg.onEcho?.(this.count - 1)
      const nn = this.items.find(i => !i.taken)
      if (nn) { nn.o.visible = true; this.game.bursts.spawn(nn.o.position, this.cfg.colors[this.count % this.cfg.colors.length], { count: 30 }) }
    }
  }
}

/** Patrolling searchlight drone */
export class Seeker {
  constructor (scene, path, { speed = 5, radius = 5.5, height = 9, sweep = 0, phase = 0 } = {}) {
    this.path = path.map(p => new THREE.Vector3(p[0], 0, p[1]))
    this.lens = []
    let tot = 0
    for (let i = 0; i < this.path.length; i++) {
      const l = this.path[i].distanceTo(this.path[(i + 1) % this.path.length]); this.lens.push(l); tot += l
    }
    this.total = tot
    this.s = phase * tot
    this.speed = speed; this.radius = radius; this.height = height; this.sweep = sweep
    this.group = new THREE.Group()
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: '#e8ecf8', flatShading: true, metalness: 0.4, roughness: 0.3 }))
    body.scale.y = 1.4
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 4, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fd8ff').multiplyScalar(1.6) }))
    ring.rotation.x = Math.PI / 2
    this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bfe6ff').multiplyScalar(2.2) }))
    this.eye.position.y = -0.9
    this.ring = ring
    this.drone = new THREE.Group()
    this.drone.add(body, ring, this.eye)
    this.coneM = new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 24, 1, true), this.coneM)
    this.spotM = new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), this.spotM)
    this.spot.rotation.x = -Math.PI / 2
    this.group.add(this.drone, this.cone, this.spot)
    scene.add(this.group)
    this.focus = new THREE.Vector3()
    this.active = true
    this.alert = 0
  }

  posAt (s) {
    s = ((s % this.total) + this.total) % this.total
    for (let i = 0; i < this.path.length; i++) {
      if (s <= this.lens[i]) return this.path[i].clone().lerp(this.path[(i + 1) % this.path.length], s / this.lens[i])
      s -= this.lens[i]
    }
    return this.path[0].clone()
  }

  update (dt, t, world) {
    if (!this.active) {
      this.drone.position.y = damp(this.drone.position.y, 1.2, 1.5, dt)
      this.coneM.opacity = damp(this.coneM.opacity, 0, 3, dt)
      this.spotM.opacity = damp(this.spotM.opacity, 0, 3, dt)
      return
    }
    this.s += this.speed * dt
    const p = this.posAt(this.s)
    const g = world.groundAt(p.x, p.z)
    const base = Number.isFinite(g) ? g : 0
    this.drone.position.set(p.x, base + this.height + Math.sin(t * 2) * 0.3, p.z)
    this.ring.rotation.z = t * 2
    const sx = Math.cos(t * 0.9) * this.sweep; const sz = Math.sin(t * 0.9) * this.sweep
    this.focus.set(p.x + sx, 0, p.z + sz)
    const fg = world.groundAt(this.focus.x, this.focus.z)
    this.focus.y = Number.isFinite(fg) ? fg : base
    this.spot.position.set(this.focus.x, this.focus.y + 0.2, this.focus.z)
    // cone between drone and focus
    const top = this.drone.position.clone()
    const mid = top.clone().add(this.focus).multiplyScalar(0.5)
    const len = top.distanceTo(this.focus)
    this.cone.position.copy(mid)
    this.cone.scale.set(1, len / this.height, 1)
    this.cone.lookAt(this.focus)
    this.cone.rotateX(-Math.PI / 2)
  }

  sees (pos) {
    if (!this.active) return false
    return dist2(pos.x, pos.z, this.focus.x, this.focus.z) < this.radius * 0.92 && pos.y < this.focus.y + 4
  }

  setAlert (a) {
    a = clamp(a, 0, 1)
    const c = new THREE.Color('#cfeaff').lerp(new THREE.Color('#ff4a5a'), a)
    this.coneM.color.copy(c); this.spotM.color.copy(c)
    this.spotM.opacity = 0.35 + a * 0.4
    this.eye.material.color.copy(c).multiplyScalar(2.2)
  }

  powerDown () { this.active = false; this.eye.material.color.set('#333') }
}
