// Characters who live in the worlds: they breathe, look at the traveller, wave, and gesture while they talk.
import * as THREE from 'three'
import { damp, dampAngle, clamp, glowSprite } from './util.js'

const STYLES = {
  amaro: { robe: '#2f6a4a', trim: '#ffcf6a', skin: '#f2c8a8', scale: 1.05, beard: '#f4f0ea', hat: 'brim', hatColor: '#5a3a2a', staff: true },
  ondo: { robe: '#ffc83a', trim: '#2a3a6a', skin: '#e8b898', scale: 1.1, beard: '#b8b0a8', hat: 'cap', hatColor: '#2a3a6a' },
  kai: { robe: '#ff8a3a', trim: '#c8303a', skin: '#e8c0a0', scale: 1.0, hat: 'bald', beads: true },
  ysel: { robe: '#2a8a7a', trim: '#7affc8', skin: '#d8e8f0', scale: 1.05, hat: 'antlers', glow: '#7affc8', hair: '#1a3a4a' },
  tamsin: { robe: '#e8b080', trim: '#c8503a', skin: '#b87a58', scale: 1.0, hat: 'wrap', hatColor: '#fff0d8', jar: true },
  lira: { robe: '#fff4e8', trim: '#ff9ad5', skin: '#ffe0cc', scale: 0.85, hair: '#5a3424', hat: 'ponytail', glow: '#ffd0f0', scarf: '#ff9ad5' }
}

export class Npc {
  constructor (id, { glowing = false } = {}) {
    this.id = id
    const st = STYLES[id] || STYLES.amaro
    this.style = st
    this.group = new THREE.Group()
    this.body = new THREE.Group()
    this.group.add(this.body)
    this.body.scale.setScalar(st.scale)
    this.talking = false
    this.waveT = 0
    this.waved = false
    this.yaw = 0
    this.vanishT = -1
    this.appearT = 1
    this.near = false

    const mat = (c, o = {}) => glowing
      ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(1.35), transparent: true, opacity: 0.92 })
      : new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8, ...o })

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.55, 9, 1, true), mat(st.robe, { side: THREE.DoubleSide }))
    robe.position.y = 0.95
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 4, 18), mat(st.trim))
    hem.rotation.x = Math.PI / 2; hem.position.y = 0.22
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.44, 0.95, 8), mat(st.robe))
    torso.position.y = 1.05
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 4, 14), mat(st.trim))
    sash.rotation.x = Math.PI / 2; sash.position.y = 1.12

    this.head = new THREE.Group(); this.head.position.y = 1.6
    const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 1), mat(st.skin))
    skull.position.y = 0.27
    const eyeM = new THREE.MeshBasicMaterial({ color: glowing ? '#ff6ab8' : '#1a1030' })
    this.eyes = [1, -1].map(sx => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 4), eyeM); e.position.set(0.11 * sx, 0.3, -0.29); return e })
    this.head.add(skull, ...this.eyes)

    if (st.beard) {
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 6), mat(st.beard))
      beard.rotation.x = Math.PI; beard.position.set(0, -0.02, -0.18)
      this.head.add(beard)
    }
    if (st.hat === 'brim') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 12), mat(st.hatColor))
      brim.position.y = 0.5
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 8), mat(st.hatColor))
      crown.position.y = 0.8; crown.rotation.z = 0.15
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 4, 10), mat('#ffcf6a'))
      band.rotation.x = Math.PI / 2; band.position.y = 0.58
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6, 4), mat('#ff6f91'))
      feather.position.set(0.25, 0.8, 0.1); feather.rotation.z = -0.6
      this.head.add(brim, crown, band, feather)
    } else if (st.hat === 'cap') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(st.hatColor))
      cap.position.y = 0.36
      const peak = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.3), mat(st.hatColor))
      peak.position.set(0, 0.38, -0.36)
      this.head.add(cap, peak)
    } else if (st.hat === 'wrap') {
      const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(st.hatColor))
      wrap.position.y = 0.3
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.04), mat(st.hatColor))
      tail.position.set(0.1, 0.05, 0.32); tail.rotation.x = 0.3
      this.head.add(wrap, tail)
    } else if (st.hat === 'antlers') {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(st.hair))
      hair.position.y = 0.3
      this.head.add(hair)
      const tipM = new THREE.MeshBasicMaterial({ color: new THREE.Color(st.glow).multiplyScalar(2) })
      for (const sx of [1, -1]) {
        for (let i = 0; i < 3; i++) {
          const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.45 - i * 0.08, 4), mat('#c8b890'))
          b.position.set(sx * (0.18 + i * 0.07), 0.68 + i * 0.1, 0.02 * i); b.rotation.z = -sx * (0.35 + i * 0.25)
          const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), tipM)
          tip.position.set(sx * (0.22 + i * 0.13), 0.9 + i * 0.12, 0.02 * i)
          this.head.add(b, tip)
        }
      }
    } else if (st.hat === 'ponytail') {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(st.hair))
      hair.position.y = 0.3
      this.pony = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 6), mat(st.hair))
      this.pony.geometry.translate(0, -0.27, 0)
      this.pony.position.set(0, 0.5, 0.3); this.pony.rotation.x = -0.5
      this.head.add(hair, this.pony)
    }
    if (st.jar) {
      const pts = [0, 0.12, 0.24, 0.3, 0.26, 0.12, 0.14].map((r, i) => new THREE.Vector2(r + 0.02, i * 0.08))
      const jar = new THREE.Mesh(new THREE.LatheGeometry(pts, 10), mat('#c8603a'))
      jar.position.y = 0.6
      this.head.add(jar)
    }

    const armGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.62, 6); armGeo.translate(0, -0.31, 0)
    const handGeo = new THREE.IcosahedronGeometry(0.09, 0); handGeo.translate(0, -0.66, 0)
    const mkArm = (x) => { const a = new THREE.Group(); a.add(new THREE.Mesh(armGeo, mat(st.robe)), new THREE.Mesh(handGeo, mat(st.skin))); a.position.set(x, 1.45, 0); return a }
    this.armL = mkArm(-0.38); this.armR = mkArm(0.38)
    if (st.staff) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.1, 5), mat('#7a4a2e'))
      staff.position.set(0, -0.62, -0.05)
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fd8ff').multiplyScalar(2) }))
      orb.position.y = 1.1
      staff.add(orb)
      this.armL.add(staff)
    }
    if (st.beads) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI - Math.PI / 2
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), mat('#6a2a1a'))
        bead.position.set(Math.sin(a) * 0.3, 1.45 - Math.cos(a) * 0.25, -0.28)
        this.body.add(bead)
      }
    }
    if (st.scarf) {
      const sc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 5, 10), mat(st.scarf))
      sc.rotation.x = Math.PI / 2; sc.position.y = 1.55
      this.body.add(sc)
    }

    this.body.add(robe, hem, torso, sash, this.head, this.armL, this.armR)
    if (!glowing) this.body.traverse(o => { if (o.isMesh) o.castShadow = true })
    if (st.glow) {
      this.aura = glowSprite(st.glow, glowing ? 6 : 3.2, glowing ? 0.7 : 0.35)
      this.aura.position.y = 1.3
      this.body.add(this.aura)
    }
    this.blinkT = Math.random() * 3
    this.phase = Math.random() * 10
  }

  place (world, x, z, yaw = 0) {
    this.home = new THREE.Vector3(x, world.groundAt(x, z), z)
    this.group.position.copy(this.home)
    this.yaw = yaw
    this.body.rotation.y = yaw
  }

  setTalking (on) { this.talking = on }
  wave () { this.waveT = 2.2 }
  vanish () { if (this.vanishT < 0) this.vanishT = 0 }
  appear () { this.group.visible = true; this.appearT = 0; this.vanishT = -1 }

  update (dt, t, player) {
    if (!this.group.visible) return
    const p = this.group.position
    const dx = player.pos.x - p.x; const dz = player.pos.z - p.z
    const d = Math.hypot(dx, dz)
    this.near = d < 3.6

    // turn to face the traveller when close or talking
    if (d < 16 || this.talking) this.yaw = dampAngle(this.yaw, Math.atan2(-dx, -dz), 3, dt)
    this.body.rotation.y = this.yaw
    if (d < 9 && !this.waved && !this.talking) { this.waved = true; this.wave() }
    if (d > 25) this.waved = false

    const breathe = Math.sin(t * 2 + this.phase) * 0.02
    this.body.position.y = breathe * 0.5
    this.body.scale.y = this.style.scale * (1 + breathe)

    let aL = 0; let aR = 0; let zL = 0.12; let zR = -0.12; let nod = Math.sin(t * 0.6 + this.phase) * 0.05
    if (this.waveT > 0) {
      this.waveT -= dt
      aR = -2.6; zR = -0.3 + Math.sin(t * 12) * 0.35
    } else if (this.talking) {
      const g = t * 3 + this.phase
      aR = -0.6 - Math.max(0, Math.sin(g)) * 0.9
      aL = -0.3 - Math.max(0, Math.sin(g + 2)) * 0.6
      zR = -0.25 - Math.sin(g * 1.3) * 0.15
      zL = 0.2
      nod = Math.sin(t * 5) * 0.08
      this.body.position.y += Math.abs(Math.sin(t * 5)) * 0.03
    }
    this.armL.rotation.x = damp(this.armL.rotation.x, aL, 8, dt)
    this.armR.rotation.x = damp(this.armR.rotation.x, aR, 8, dt)
    this.armL.rotation.z = damp(this.armL.rotation.z, zL, 8, dt)
    this.armR.rotation.z = damp(this.armR.rotation.z, zR, 10, dt)
    this.head.rotation.x = damp(this.head.rotation.x, nod - (d < 6 ? 0.08 : 0), 6, dt)
    this.head.rotation.z = Math.sin(t * 0.8 + this.phase) * 0.04
    if (this.pony) this.pony.rotation.z = Math.sin(t * 3) * 0.15

    this.blinkT -= dt
    const blink = this.blinkT < 0.12
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3
    this.eyes.forEach(e => { e.scale.y = blink ? 0.15 : 1 })
    if (this.aura) this.aura.material.opacity = (this.aura.userData.base ??= this.aura.material.opacity) * (0.8 + Math.sin(t * 3) * 0.2)

    // appear / vanish
    if (this.appearT < 1) {
      this.appearT = Math.min(1, this.appearT + dt * 1.5)
      const a = this.appearT; const c = 1.7
      this.group.scale.setScalar(Math.max(0.001, 1 + (c + 1) * Math.pow(a - 1, 3) + c * Math.pow(a - 1, 2)))
    }
    if (this.vanishT >= 0) {
      this.vanishT += dt
      const k = clamp(this.vanishT / 0.7, 0, 1)
      this.group.scale.set(1 - k * 0.8, 1 + k * 1.5, 1 - k * 0.8)
      this.group.position.y = this.home.y + k * 1.5
      if (k >= 1) { this.group.visible = false; this.vanishT = -1 }
    }
  }

  get headPos () { return new THREE.Vector3(this.group.position.x, this.group.position.y + 1.85 * this.style.scale, this.group.position.z) }
}
