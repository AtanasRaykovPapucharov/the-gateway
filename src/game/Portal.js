import * as THREE from 'three'
import { makePortalMaterial, makeParticles } from './fx/materials.js'
import { glowSprite, damp } from './util.js'

/**
 * Portal lifecycle: dormant (hidden, faint shimmer) -> awake (resonance active, still hidden)
 * -> revealed (rises from the ground) -> entered
 */
export class Portal {
  constructor ({ c1, c2, stone = '#5d5478', rune = '#ffd27a' }) {
    this.group = new THREE.Group()
    this.state = 'dormant'
    this.reveal = 0
    this.inner = new THREE.Group()
    this.group.add(this.inner)

    const R = 2.7
    // floating rune stones arranged in an arch
    const stoneM = new THREE.MeshStandardMaterial({ color: stone, flatShading: true, roughness: 0.7 })
    this.runeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(rune).multiplyScalar(1.8) })
    this.stones = []
    const n = 11
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * Math.PI * 1.25 - Math.PI * 0.125
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.7), stoneM)
      const rr = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.74), this.runeM)
      s.add(rr)
      s.position.set(Math.cos(a) * R, Math.sin(a) * R + 2.6, 0)
      s.rotation.z = a
      s.userData.base = s.position.clone()
      const a2 = Math.random() * Math.PI * 2
      s.userData.from = new THREE.Vector3(Math.cos(a2) * (5 + Math.random() * 4), -2.5 - Math.random() * 2, Math.sin(a2) * (5 + Math.random() * 4))
      s.userData.spin = new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      s.userData.rz = a
      s.castShadow = true
      this.inner.add(s)
      this.stones.push(s)
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.5, 10), stoneM)
    base.position.y = 0.1
    this.inner.add(base)
    const runeRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.06, 4, 40), this.runeM)
    runeRing.rotation.x = Math.PI / 2; runeRing.position.y = 0.38
    this.inner.add(runeRing)

    this.surfaceM = makePortalMaterial(c1, c2)
    this.surface = new THREE.Mesh(new THREE.CircleGeometry(2.45, 48), this.surfaceM)
    this.surface.position.y = 2.6
    this.inner.add(this.surface)
    this.glow = glowSprite(c2, 12, 0)
    this.glow.position.y = 2.6
    this.inner.add(this.glow)

    this.swirl = makeParticles({ count: 160, area: 8, height: [0, 6], color: c1, color2: '#ffffff', size: 2.2, drift: [0, 0.8, 0], sway: 0.25, twinkle: 0.6 })
    this.inner.add(this.swirl)
    this.swirl.visible = false

    // dormant shimmer — very subtle, only noticeable up close
    this.shimmer = makeParticles({ count: 26, area: 5, height: [0.2, 3.5], color: c2, size: 1.4, drift: [0, 0.5, 0], sway: 0.2, twinkle: 0.9 })
    this.group.add(this.shimmer)

    this.inner.visible = false
    this.inner.position.y = -7
    this.light = new THREE.PointLight(new THREE.Color(c2), 0, 22, 1.5)
    this.light.position.y = 2.6
    this.inner.add(this.light)
  }

  place (x, y, z, faceYaw = 0) {
    this.group.position.set(x, y, z)
    this.inner.rotation.y = faceYaw
  }

  awaken () { if (this.state === 'dormant') this.state = 'awake' }

  doReveal () {
    if (this.state === 'revealed') return
    this.state = 'revealed'
    this.inner.visible = true
    this.swirl.visible = true
  }

  update (dt, t) {
    if (this.state === 'revealed') {
      this.reveal = Math.min(1, this.reveal + dt * 0.45)
      const e = 1 - Math.pow(1 - Math.min(1, this.reveal * 1.6), 3)
      this.inner.position.y = -3 + e * 3
      this.surfaceM.uniforms.open.value = damp(this.surfaceM.uniforms.open.value, this.reveal > 0.6 ? 1 : 0, 3, dt)
      this.glow.material.opacity = this.surfaceM.uniforms.open.value * 0.55 * (this.glowScale ?? 1)
      this.light.intensity = this.surfaceM.uniforms.open.value * 40 * (this.glowScale ?? 1)
      this.stones.forEach((s, i) => {
        // each rune stone flies in from the ground, staggered, with an overshoot
        const u = s.userData
        const k = Math.max(0, Math.min(1, (this.reveal - 0.05 - i * 0.035) / 0.45))
        const c = 1.6
        const ek = k <= 0 ? 0 : 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2)
        s.position.set(
          u.from.x + (u.base.x - u.from.x) * ek,
          u.from.y + (u.base.y - u.from.y) * ek + Math.sin(t * 1.6 + i * 0.7) * 0.15 * k,
          u.from.z + (u.base.z - u.from.z) * ek)
        s.rotation.set(u.spin.x * (1 - k) + Math.sin(t + i) * 0.1 * k, u.spin.y * (1 - k), u.rz + u.spin.z * (1 - k))
        s.scale.setScalar(0.3 + 0.7 * Math.min(1, k * 1.5))
      })
      this.shimmer.visible = false
    }
    this.surface.rotation.z = t * 0.2
  }

  get isOpen () { return this.state === 'revealed' && this.reveal > 0.85 }
}
