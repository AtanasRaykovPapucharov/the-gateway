import * as THREE from 'three'
import { glowTexture } from '../util.js'

/** Short-lived sparkle bursts, CPU-animated (cheap: a few dozen points each) */
export class Bursts {
  constructor (scene) {
    this.scene = scene
    this.list = []
  }

  spawn (pos, color = '#ffd27a', { count = 40, speed = 6, life = 1.2, up = 3, size = 0.5, gravity = -4, additive = true, flat = false } = {}) {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const v = []
    for (let i = 0; i < count; i++) {
      p.set([pos.x, pos.y, pos.z], i * 3)
      const dir = new THREE.Vector3(Math.random() - 0.5, flat ? Math.random() * 0.25 : Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize()
      v.push(dir.multiplyScalar(speed * (0.4 + Math.random() * 0.8)).add(new THREE.Vector3(0, up * Math.random(), 0)))
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const m = new THREE.PointsMaterial({
      size, map: glowTexture(), color: additive ? new THREE.Color(color).multiplyScalar(2) : new THREE.Color(color), transparent: true,
      opacity: additive ? 1 : 0.7, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true
    })
    const pts = new THREE.Points(g, m)
    pts.frustumCulled = false
    this.scene.add(pts)
    this.list.push({ pts, v, life, t: 0, gravity, base: m.opacity, grow: additive ? 0 : 1.2 })
  }

  ring (pos, color = '#ffffff', radius = 6, life = 1, { additive = true, opacity = 1 } = {}) {
    const m = new THREE.MeshBasicMaterial({ color: additive ? new THREE.Color(color).multiplyScalar(2) : new THREE.Color(color), transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), m)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.copy(pos)
    this.scene.add(mesh)
    this.list.push({ mesh, life, t: 0, radius, base: opacity })
  }

  update (dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]
      b.t += dt
      const k = b.t / b.life
      if (b.pts) {
        const a = b.pts.geometry.attributes.position
        for (let j = 0; j < b.v.length; j++) {
          b.v[j].y += b.gravity * dt
          b.v[j].multiplyScalar(Math.exp(-1.5 * dt))
          a.setXYZ(j, a.getX(j) + b.v[j].x * dt, a.getY(j) + b.v[j].y * dt, a.getZ(j) + b.v[j].z * dt)
        }
        a.needsUpdate = true
        b.pts.material.opacity = b.base * (1 - k)
        if (b.grow) b.pts.material.size *= 1 + b.grow * dt
      } else if (b.mesh) {
        b.mesh.scale.setScalar(0.5 + k * b.radius)
        b.mesh.material.opacity = b.base * (1 - k) * (1 - k)
      }
      if (k >= 1) {
        const o = b.pts || b.mesh
        this.scene.remove(o)
        o.geometry.dispose(); o.material.dispose()
        this.list.splice(i, 1)
      }
    }
  }

  dispose () {
    this.list.forEach(b => { const o = b.pts || b.mesh; this.scene.remove(o); o.geometry.dispose(); o.material.dispose() })
    this.list = []
  }
}
