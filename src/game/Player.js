import * as THREE from 'three'
import { clamp, damp, dampAngle, glowSprite } from './util.js'

const WALK = 7.2
const RUN = 11.5
const SWIM = 4.6
const GRAV = 24
const JUMP_V = 9.2

export class Player {
  constructor () {
    this.group = new THREE.Group()
    this.pos = this.group.position
    this.vel = new THREE.Vector3()
    this.yaw = 0
    this.grounded = true
    this.swimming = false
    this.speed = 0
    this.stride = 0
    this.lastSafe = new THREE.Vector3()
    this.safeTimer = 0
    this.frozen = false
    this.knock = new THREE.Vector2()
    this.events = { step: null, jump: null, land: null, splash: null, stroke: null }
    this.#build()
  }

  #build () {
    const g = this.group
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8, ...o })
    this.body = new THREE.Group() // yaw
    g.add(this.body)
    this.rig = new THREE.Group() // squash, stretch & lean
    this.body.add(this.rig)

    this.cloak = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.45, 8, 1, true), std('#3b2a7a', { side: THREE.DoubleSide }))
    this.cloak.geometry.translate(0, -0.72, 0)
    this.cloak.position.y = 1.7
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 4, 16), std('#ffcf6a', { emissive: '#7a4a00' }))
    trim.rotation.x = Math.PI / 2; trim.position.y = -1.4
    this.cloak.add(trim)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.9, 8), std('#2a1f5a'))
    torso.position.y = 1.05

    // head group pivots at the neck so it can nod, look around and tilt
    this.headG = new THREE.Group()
    this.headG.position.y = 1.58
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), std('#ffd9c2'))
    head.position.y = 0.28
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), std('#4a36a0'))
    hood.position.y = 0.32; hood.rotation.x = -0.35
    this.hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), std('#4a36a0'))
    this.hoodTip.position.set(0, 0.47, 0.38); this.hoodTip.rotation.x = -2.2
    const eyeM = new THREE.MeshBasicMaterial({ color: '#1a1030' })
    this.eyes = []
    for (const sx of [1, -1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), eyeM); e.position.set(0.12 * sx, 0.3, -0.3)
      this.eyes.push(e)
    }
    const blush = new THREE.MeshBasicMaterial({ color: '#ff9aa8', transparent: true, opacity: 0.6 })
    const b1 = new THREE.Mesh(new THREE.CircleGeometry(0.05, 8), blush); b1.position.set(0.2, 0.22, -0.29); b1.rotation.y = Math.PI
    const b2 = b1.clone(); b2.position.x = -0.2
    this.headG.add(head, hood, this.hoodTip, ...this.eyes, b1, b2)

    // scarf (two segments trailing)
    this.scarf = new THREE.Group()
    const scarfM = std('#ff6f91', { emissive: '#40101a' })
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.8), scarfM); s1.position.z = 0.4
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.7), scarfM); s2.position.z = 0.35
    this.scarfTail = new THREE.Group(); this.scarfTail.position.z = 0.75; this.scarfTail.add(s2)
    this.scarf.add(s1, this.scarfTail)
    this.scarf.position.set(0.1, 1.55, 0.15)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 5, 10), scarfM)
    collar.rotation.x = Math.PI / 2; collar.position.y = 1.55

    // legs
    const legM = std('#24193f')
    const legGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.55, 5); legGeo.translate(0, -0.27, 0)
    const footGeo = new THREE.BoxGeometry(0.16, 0.08, 0.26); footGeo.translate(0, -0.56, -0.05)
    const mkLeg = (x) => { const l = new THREE.Group(); l.add(new THREE.Mesh(legGeo, legM), new THREE.Mesh(footGeo, std('#5a3a2a'))); l.position.set(x, 0.58, 0); return l }
    this.legL = mkLeg(0.17); this.legR = mkLeg(-0.17)

    // arms pivot at the shoulders
    const armGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.62, 6); armGeo.translate(0, -0.31, 0)
    const handGeo = new THREE.IcosahedronGeometry(0.09, 0); handGeo.translate(0, -0.66, 0)
    const sleeveM = std('#3b2a7a'); const skinM = std('#ffd9c2')
    const mkArm = (x) => { const a = new THREE.Group(); a.add(new THREE.Mesh(armGeo, sleeveM), new THREE.Mesh(handGeo, skinM)); a.position.set(x, 1.45, 0); return a }
    this.armL = mkArm(-0.36); this.armR = mkArm(0.36)

    // lantern hangs from the right hand
    this.lantern = new THREE.Group()
    const lampCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(2.2) }))
    const cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: '#5a3a1a', wireframe: true }))
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 4, 10, Math.PI), new THREE.MeshBasicMaterial({ color: '#5a3a1a' }))
    handle.position.y = 0.2
    this.lampGlow = glowSprite('#ffc46a', 1.8, 0.9)
    this.lampPivot = new THREE.Group()
    this.lampPivot.position.y = -0.7
    this.lantern.position.y = -0.3
    this.lantern.add(lampCore, cage, handle, this.lampGlow)
    this.lampPivot.add(this.lantern)
    this.armR.add(this.lampPivot)
    this.lampLight = new THREE.PointLight('#ffb35a', 0, 14, 1.6)
    this.lantern.add(this.lampLight)

    this.rig.add(this.cloak, torso, this.headG, this.scarf, collar, this.legL, this.legR, this.armL, this.armR)
    this.rig.traverse(o => { if (o.isMesh) o.castShadow = true })

    // blob shadow for readability
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }))
    sh.rotation.x = -Math.PI / 2
    this.blob = sh

    this.carrySlot = new THREE.Object3D()
    this.carrySlot.position.y = 3.0
    g.add(this.carrySlot)

    // animation state
    this.sq = 0; this.sqv = 0 // squash spring
    this.lean = 0
    this.prevYaw = 0
    this.idleT = 0
    this.blinkT = 2
    this.lookT = 0; this.lookYaw = 0
    this.appear = 1
    this.lampSwing = 0; this.lampSwingV = 0
    this.lastSwimPhase = 0
  }

  /** squash (+) or stretch (−) impulse */
  bounce (v) { this.sqv += v }

  /** play the arrival animation */
  materialize () { this.appear = 0 }

  setNight (on) { this.lampLight.intensity = on ? 18 : 0 }

  spawn (x, z, world, yaw = 0) {
    const h = world.groundAt(x, z)
    this.pos.set(x, (Number.isFinite(h) ? h : 0) + 0.05, z)
    this.vel.set(0, 0, 0)
    this.yaw = yaw
    this.prevYaw = yaw
    this.body.rotation.y = yaw
    this.lastSafe.copy(this.pos)
    this.grounded = true
  }

  respawn (world) {
    const g = world.groundAt(this.lastSafe.x, this.lastSafe.z)
    if (!Number.isFinite(g) || g < world.killY + 3) this.lastSafe.set(world.cfg.start.x, 0, world.cfg.start.z)
    this.spawn(this.lastSafe.x, this.lastSafe.z, world, this.yaw)
    this.materialize()
  }

  update (dt, inp, world, camYaw) {
    const prevGround = this.grounded
    let mx = 0; let mz = 0
    if (!this.frozen) {
      // camera-relative movement
      const fx = -Math.sin(camYaw); const fz = -Math.cos(camYaw)
      const rx = Math.cos(camYaw); const rz = -Math.sin(camYaw)
      mx = fx * inp.y + rx * inp.x
      mz = fz * inp.y + rz * inp.x
    }
    const mag = Math.min(1, Math.hypot(mx, mz))
    const target = (this.swimming ? SWIM : inp.run ? RUN : WALK) * mag
    this.speed = damp(this.speed, target, 10, dt)
    if (mag > 0.05) {
      const want = Math.atan2(-mx, -mz)
      this.yaw = dampAngle(this.yaw, want, 12, dt)
    }
    const dirx = mag > 0.05 ? mx / mag : -Math.sin(this.yaw)
    const dirz = mag > 0.05 ? mz / mag : -Math.cos(this.yaw)

    let stepX = dirx * this.speed * dt + this.knock.x * dt
    let stepZ = dirz * this.speed * dt + this.knock.y * dt
    this.knock.multiplyScalar(Math.exp(-3 * dt))

    // slope check
    const curG = world.groundAt(this.pos.x, this.pos.z)
    const nx = this.pos.x + stepX; const nz = this.pos.z + stepZ
    const newG = world.groundAt(nx, nz)
    if (Number.isFinite(newG) && Number.isFinite(curG) && this.grounded) {
      const stepLen = Math.hypot(stepX, stepZ) || 1
      const slope = (newG - curG) / stepLen
      if (slope > 2.2) { stepX = 0; stepZ = 0 } else if (slope > 0.7) { const k = 1 / (1 + (slope - 0.7) * 0.9); stepX *= k; stepZ *= k }
    }
    // ledge guard: never walk off into the void by accident (jumping is still allowed)
    if (this.grounded && !inp.jump && Number.isFinite(curG)) {
      const voidAt = (x, z) => !Number.isFinite(world.groundAt(x, z)) || world.groundAt(x, z) < world.killY + 2
      const lookX = this.pos.x + stepX * 4; const lookZ = this.pos.z + stepZ * 4
      if (voidAt(lookX, lookZ) || voidAt(this.pos.x + stepX, this.pos.z + stepZ)) {
        const okX = !voidAt(this.pos.x + stepX * 4, this.pos.z)
        const okZ = !voidAt(this.pos.x, this.pos.z + stepZ * 4)
        if (okX && Math.abs(stepX) >= Math.abs(stepZ)) stepZ = 0
        else if (okZ) stepX = 0
        else if (okX) stepZ = 0
        else { stepX = 0; stepZ = 0 }
      }
    }
    this.pos.x += stepX; this.pos.z += stepZ

    // colliders
    for (const c of world.colliders) {
      if (c.seg) {
        // capsule collider (walls): push out from the closest point on the segment
        const abx = c.bx - c.ax; const abz = c.bz - c.az
        let t = ((this.pos.x - c.ax) * abx + (this.pos.z - c.az) * abz) / (abx * abx + abz * abz)
        t = Math.max(0, Math.min(1, t))
        const qx = c.ax + abx * t; const qz = c.az + abz * t
        const ex = this.pos.x - qx; const ez = this.pos.z - qz
        const rr = c.r + 0.45; const d = Math.hypot(ex, ez)
        if (d < rr) {
          if (d > 0.0001) { this.pos.x = qx + ex / d * rr; this.pos.z = qz + ez / d * rr } else { this.pos.x = qx + abz / Math.hypot(abx, abz) * rr; this.pos.z = qz - abx / Math.hypot(abx, abz) * rr }
        }
        continue
      }
      const dx = this.pos.x - c.x; const dz = this.pos.z - c.z
      const rr = c.r + 0.45
      if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue
      if (c.top !== undefined && this.pos.y > c.top) continue
      const d = Math.hypot(dx, dz)
      if (d < rr && d > 0.0001) { this.pos.x = c.x + dx / d * rr; this.pos.z = c.z + dz / d * rr }
    }
    // soft world bounds
    const r = Math.hypot(this.pos.x - world.center[0], this.pos.z - world.center[1])
    if (r > world.bounds) {
      const k = world.bounds / r
      this.pos.x = world.center[0] + (this.pos.x - world.center[0]) * k
      this.pos.z = world.center[1] + (this.pos.z - world.center[1]) * k
      world.onBoundary?.(this.pos)
    }

    // vertical
    const ground = world.groundAt(this.pos.x, this.pos.z)
    const water = world.waterLevel
    const deep = water !== null && Number.isFinite(ground) && ground < water - 1.15
    const floor = deep ? water - 1.0 : ground
    this.swimming = deep && this.pos.y <= floor + 0.08
    if (inp.jump && (this.grounded || this.swimming) && !this.frozen) {
      this.vel.y = this.swimming ? JUMP_V * 0.6 : JUMP_V
      this.grounded = false
      this.bounce(-5)
      this.events.jump?.()
    }
    this.vel.y -= GRAV * dt
    this.pos.y += this.vel.y * dt

    if (Number.isFinite(floor) && this.pos.y <= floor) {
      if (!prevGround) {
        const impact = clamp(-this.vel.y / 20, 0, 1)
        this.bounce(4 + impact * 9)
        if (this.vel.y < -6) this.events.land?.(impact)
      }
      if (!prevGround && deep) this.events.splash?.()
      this.pos.y = floor
      this.vel.y = 0
      this.grounded = true
    } else if (Number.isFinite(floor) && this.grounded && this.pos.y - floor < 0.5 && this.vel.y <= 0) {
      this.pos.y = floor // stick to slopes going down
    } else {
      this.grounded = false
    }

    // safe point tracking
    this.safeTimer += dt
    if (this.safeTimer > 0.6 && this.grounded && !this.swimming && Number.isFinite(ground) && r < world.bounds - 1.5) {
      this.safeTimer = 0
      this.lastSafe.copy(this.pos)
    }
    if (this.pos.y < world.killY) {
      world.onFall?.()
      this.respawn(world)
    }

    this.#animate(dt, ground)

    // blob shadow
    if (Number.isFinite(ground)) {
      this.blob.visible = true
      this.blob.position.set(this.pos.x, ground + 0.05, this.pos.z)
      const hgt = clamp(this.pos.y - ground, 0, 8)
      this.blob.scale.setScalar(1 - hgt * 0.08)
      this.blob.material.opacity = 0.25 * (1 - hgt / 9)
    } else this.blob.visible = false
  }

  #animate (dt, ground) {
    const t = performance.now() * 0.001
    const moving = this.speed > 0.3
    const k = clamp(this.speed / RUN, 0, 1) // 0 idle … 1 sprint
    const air = !this.grounded && !this.swimming

    // stride
    this.stride += dt * this.speed * 1.45
    const sw = moving && this.grounded && !this.swimming ? Math.sin(this.stride) : 0
    const amp = 0.45 + k * 0.55

    // squash & stretch spring (volume-preserving)
    this.sqv += (-90 * this.sq - 11 * this.sqv) * dt
    this.sq += this.sqv * dt
    const sq = clamp(this.sq, -0.35, 0.35)
    const stretchAir = air ? clamp(this.vel.y / 30, -0.12, 0.12) : 0
    const sy = 1 - sq * 0.35 + stretchAir
    const sxz = 1 / Math.sqrt(Math.max(0.5, sy))

    // lean into turns, forward with speed
    let dy = this.yaw - this.prevYaw
    while (dy > Math.PI) dy -= Math.PI * 2
    while (dy < -Math.PI) dy += Math.PI * 2
    this.prevYaw = this.yaw
    const turnRate = dt > 0 ? dy / dt : 0
    this.lean = damp(this.lean, clamp(-turnRate * 0.06 * k, -0.35, 0.35), 8, dt)

    // body bob
    let bob = 0
    if (this.swimming) bob = Math.sin(t * 2.6) * 0.08 - 0.45
    else if (moving && this.grounded) bob = Math.abs(Math.sin(this.stride)) * (0.06 + k * 0.1)
    const breathe = !moving && !air ? Math.sin(t * 2.2) * 0.015 : 0

    this.body.position.y = damp(this.body.position.y, bob, 18, dt)
    this.body.rotation.y = this.yaw
    this.rig.scale.set(sxz, sy + breathe, sxz)
    this.rig.rotation.z = this.lean
    this.rig.rotation.x = damp(this.rig.rotation.x, this.swimming ? -0.5 : moving ? -0.06 - 0.14 * k : 0, 8, dt)

    // legs & arms
    let lL, lR, aL, aR, aLz = 0.12, aRz = -0.12
    if (this.swimming) {
      const st = t * 5
      aL = st; aR = st + Math.PI
      aLz = 0.25; aRz = -0.25
      lL = Math.sin(t * 9) * 0.35; lR = -lL
    } else if (air) {
      const up = clamp(this.vel.y / 9, -1, 1)
      lL = -0.9 + up * 0.2; lR = 0.4
      aL = -0.6 - up * 0.5; aR = -0.3 - up * 0.3
      aLz = 0.7; aRz = -0.6
    } else {
      lL = sw * 0.75 * amp; lR = -sw * 0.75 * amp
      aL = -sw * 0.7 * amp; aR = sw * 0.35 * amp - 0.25
      aLz = 0.1 + k * 0.1; aRz = -0.15
    }
    const ad = this.swimming ? 30 : 14
    this.legL.rotation.x = damp(this.legL.rotation.x, lL, 18, dt)
    this.legR.rotation.x = damp(this.legR.rotation.x, lR, 18, dt)
    if (this.swimming) { this.armL.rotation.x = aL; this.armR.rotation.x = aR } else {
      this.armL.rotation.x = damp(this.armL.rotation.x % (Math.PI * 2), aL, ad, dt)
      this.armR.rotation.x = damp(this.armR.rotation.x % (Math.PI * 2), aR, ad, dt)
    }
    this.armL.rotation.z = damp(this.armL.rotation.z, aLz, 10, dt)
    this.armR.rotation.z = damp(this.armR.rotation.z, aRz, 10, dt)

    // lantern pendulum (stays roughly vertical, lags behind motion)
    const handAcc = (this.armR.rotation.x - (this._prevArm ?? 0)) / Math.max(dt, 0.001)
    this._prevArm = this.armR.rotation.x
    this.lampSwingV += (-60 * this.lampSwing - 4 * this.lampSwingV - handAcc * 1.2 - this.sqv * 0.5) * dt
    this.lampSwing = clamp(this.lampSwing + this.lampSwingV * dt, -1, 1)
    this.lampPivot.rotation.x = -this.armR.rotation.x - this.rig.rotation.x + this.lampSwing * 0.6
    this.lampPivot.rotation.z = -this.armR.rotation.z - this.lean
    this.lampGlow.material.opacity = 0.75 + Math.sin(t * 7) * 0.08 + Math.sin(t * 23) * 0.04

    // cloak flares and trails with speed
    this.cloak.rotation.x = damp(this.cloak.rotation.x, air ? 0.25 : 0.12 * k + sw * 0.03, 8, dt)
    const flare = 1 + k * 0.1 + (air ? 0.12 : 0)
    this.cloak.scale.set(flare, 1, flare)

    // scarf flutters
    this.scarf.rotation.x = damp(this.scarf.rotation.x, clamp(1.3 - k * 1.05 - (air ? 0.6 : 0) - (this.swimming ? 0.8 : 0), 0.12, 1.3), 5, dt)
    this.scarf.rotation.y = Math.sin(t * 3.1) * 0.12 * (0.3 + k) + this.lean * 0.8
    this.scarfTail.rotation.x = Math.sin(t * (5 + k * 6) + 1) * 0.3 * (0.4 + k)
    this.hoodTip.rotation.z = Math.sin(t * 4 + 0.5) * 0.12 * (0.3 + k)

    // head: idle look-around, blink, nod while walking
    this.idleT = moving || air ? 0 : this.idleT + dt
    this.lookT -= dt
    if (this.lookT <= 0) { this.lookT = 2 + Math.random() * 3; this.lookYaw = this.idleT > 1.5 ? (Math.random() - 0.5) * 1.4 : 0 }
    this.headG.rotation.y = damp(this.headG.rotation.y, moving ? -this.lean * 1.2 : this.lookYaw, 4, dt)
    this.headG.rotation.x = damp(this.headG.rotation.x, moving ? Math.sin(this.stride * 2) * 0.04 : air ? -0.15 : Math.sin(t * 0.7) * 0.05, 8, dt)
    this.blinkT -= dt
    const blink = this.blinkT < 0.12
    if (this.blinkT < 0) this.blinkT = 2.5 + Math.random() * 3
    this.eyes.forEach(e => { e.scale.y = blink ? 0.15 : 1 })

    // arrival (materialize) - overshooting pop
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 1.6)
      const a = this.appear; const c = 1.7
      const e = 1 + (c + 1) * Math.pow(a - 1, 3) + c * Math.pow(a - 1, 2)
      this.group.scale.setScalar(Math.max(0.001, e))
    }

    // footsteps
    if (moving && this.grounded && !this.swimming) {
      const phase = Math.floor(this.stride / Math.PI)
      if (phase !== this._lastPhase) { this._lastPhase = phase; this.events.step?.(k) }
    }
    // swim strokes
    if (this.swimming && moving) {
      const ph = Math.floor(t * 5 / Math.PI)
      if (ph !== this.lastSwimPhase) { this.lastSwimPhase = ph; this.events.stroke?.() }
    }
    void ground
  }
}
