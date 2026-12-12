// Small living things that react to the traveller: butterflies & moths, jumping fish, ground birds.
import * as THREE from 'three'
import { glowSprite, dist2, damp } from './util.js'

const wingGeo = (() => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.18, 0, 0, -0.16, 0.42, 0, -0.12, 0, 0, 0.18, 0.42, 0, -0.12, 0.32, 0, 0.26], 3))
  g.computeVertexNormals()
  return g
})()

/** Butterflies (or glowing moths) that wander near home and scatter when you come close */
export function butterflies (world, { count = 14, colors = ['#ffd06a', '#ffffff', '#8ad0ff'], glow = false, area = 70, minH = 0.8 } = {}) {
  const R = world.rand
  const list = []
  for (let i = 0; i < Math.round(count * Math.max(0.6, world.density)); i++) {
    let hx = 0; let hz = 0; let ok = false
    for (let k = 0; k < 20 && !ok; k++) {
      hx = world.center[0] + (R() - 0.5) * area * 2; hz = world.center[1] + (R() - 0.5) * area * 2
      const h = world.groundAt(hx, hz)
      ok = Number.isFinite(h) && (world.waterLevel === null || h > world.waterLevel + 0.3)
    }
    if (!ok) continue
    const c = colors[i % colors.length]
    const m = glow
      ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.8), side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, flatShading: true, emissive: c, emissiveIntensity: 0.25 })
    const b = new THREE.Group()
    const wl = new THREE.Mesh(wingGeo, m); const wr = new THREE.Mesh(wingGeo, m); wr.scale.x = -1
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 4), new THREE.MeshBasicMaterial({ color: '#2a1a30' }))
    bodyM.rotation.x = Math.PI / 2
    b.add(wl, wr, bodyM)
    if (glow) b.add(glowSprite(c, 1.4, 0.8))
    b.scale.setScalar(0.7 + R() * 0.5)
    world.root.add(b)
    const home = new THREE.Vector3(hx, 0, hz)
    b.position.set(hx, world.groundAt(hx, hz) + minH + R() * 1.5, hz)
    list.push({ b, wl, wr, home, vel: new THREE.Vector3(), ph: R() * 10, scared: 0 })
  }
  world.onUpdate((dt, t, player) => {
    for (const f of list) {
      const p = f.b.position
      const d = dist2(p.x, p.z, player.pos.x, player.pos.z)
      if (d < 4.5 && f.scared <= 0) f.scared = 1.6
      let want
      if (f.scared > 0) {
        f.scared -= dt
        want = new THREE.Vector3(p.x - player.pos.x, 0, p.z - player.pos.z).normalize().multiplyScalar(5)
        want.y = 2.2
      } else {
        const toHome = new THREE.Vector3(f.home.x - p.x, 0, f.home.z - p.z)
        want = new THREE.Vector3(Math.sin(t * 0.7 + f.ph) * 1.4, Math.sin(t * 1.3 + f.ph) * 0.6, Math.cos(t * 0.5 + f.ph * 2) * 1.4)
        if (toHome.length() > 6) want.add(toHome.normalize().multiplyScalar(1.5))
      }
      f.vel.lerp(want, 1 - Math.exp(-2.5 * dt))
      p.addScaledVector(f.vel, dt)
      const g = world.groundAt(p.x, p.z)
      const floor = (Number.isFinite(g) ? g : p.y) + minH
      if (p.y < floor) p.y = damp(p.y, floor, 6, dt)
      if (f.scared <= 0 && p.y > floor + 3) p.y = damp(p.y, floor + 2, 1, dt)
      f.b.rotation.y = Math.atan2(f.vel.x, f.vel.z)
      const flap = Math.sin(t * (f.scared > 0 ? 34 : 18) + f.ph) * 1.1
      f.wl.rotation.z = flap; f.wr.rotation.z = -flap
    }
  })
}

/** Fish that leap out of deep water near the traveller */
export function jumpingFish (world, { colors = ['#ff9a5a', '#6affe0', '#ff6ab8'], every = [2.5, 6] } = {}) {
  if (world.waterLevel === null) return
  const R = world.rand
  const fishGeo = new THREE.ConeGeometry(0.22, 0.9, 5)
  fishGeo.rotateX(Math.PI / 2)
  const tail = new THREE.ConeGeometry(0.2, 0.3, 3); tail.rotateX(-Math.PI / 2); tail.translate(0, 0, 0.55)
  const pool = colors.map(c => {
    const g = new THREE.Group()
    const m = new THREE.MeshStandardMaterial({ color: c, flatShading: true, metalness: 0.3, roughness: 0.4, emissive: c, emissiveIntensity: 0.2 })
    g.add(new THREE.Mesh(fishGeo, m), new THREE.Mesh(tail, m))
    g.visible = false
    world.root.add(g)
    return { g, t: -1 }
  })
  let timer = 2
  world.onUpdate((dt, t, player) => {
    timer -= dt
    if (timer <= 0) {
      timer = every[0] + R() * (every[1] - every[0])
      const f = pool.find(x => x.t < 0)
      if (f) {
        for (let k = 0; k < 12; k++) {
          const a = R() * Math.PI * 2; const r = 7 + R() * 16
          const x = player.pos.x + Math.cos(a) * r; const z = player.pos.z + Math.sin(a) * r
          const h = world.groundAt(x, z)
          if (Number.isFinite(h) && h < world.waterLevel - 1.6) {
            const dir = R() * Math.PI * 2
            f.from = new THREE.Vector3(x, world.waterLevel - 0.3, z)
            f.to = new THREE.Vector3(x + Math.cos(dir) * 3.2, world.waterLevel - 0.3, z + Math.sin(dir) * 3.2)
            f.t = 0; f.g.visible = true
            world.game.bursts.ring(new THREE.Vector3(x, world.waterLevel + 0.12, z), '#ffffff', 2.2, 0.8, { additive: false, opacity: 0.6 })
            world.game.sfx('plop')
            break
          }
        }
      }
    }
    for (const f of pool) {
      if (f.t < 0) continue
      f.t += dt / 0.95
      const k = Math.min(1, f.t)
      const pos = f.from.clone().lerp(f.to, k)
      pos.y += Math.sin(k * Math.PI) * 2
      const next = f.from.clone().lerp(f.to, Math.min(1, k + 0.02)); next.y += Math.sin(Math.min(1, k + 0.02) * Math.PI) * 2
      f.g.position.copy(pos)
      f.g.lookAt(next)
      f.g.rotation.z += Math.sin(t * 30) * 0.2
      if (k >= 1) {
        f.t = -1; f.g.visible = false
        world.game.bursts.ring(new THREE.Vector3(f.to.x, world.waterLevel + 0.12, f.to.z), '#ffffff', 2.6, 0.8, { additive: false, opacity: 0.6 })
        world.game.bursts.spawn(new THREE.Vector3(f.to.x, world.waterLevel + 0.1, f.to.z), '#ffffff', { count: 10, speed: 2, up: 3, life: 0.6, size: 0.35, gravity: -9, additive: false })
        world.game.sfx('plop')
      }
    }
  })
}

/** Little flocks sitting on the ground that take off when you run at them */
export function groundBirds (world, { spots = [], color = '#5a4a6a', belly = '#f0e0d0' } = {}) {
  const R = world.rand
  const bodyGeo = new THREE.SphereGeometry(0.16, 6, 5); bodyGeo.scale(1, 0.85, 1.4)
  const headGeo = new THREE.SphereGeometry(0.1, 6, 4)
  const beakGeo = new THREE.ConeGeometry(0.03, 0.12, 4); beakGeo.rotateX(-Math.PI / 2)
  const wing = new THREE.PlaneGeometry(0.34, 0.2); wing.translate(0.17, 0, 0); wing.rotateX(-Math.PI / 2)
  const bm = new THREE.MeshStandardMaterial({ color, flatShading: true })
  const hm = new THREE.MeshStandardMaterial({ color: belly, flatShading: true })
  const km = new THREE.MeshBasicMaterial({ color: '#ffb03a' })
  const wm = new THREE.MeshStandardMaterial({ color, flatShading: true, side: THREE.DoubleSide })
  const flocks = spots.map(([x, z]) => {
    const birds = []
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group()
      const head = new THREE.Group(); head.position.set(0, 0.14, -0.18)
      head.add(new THREE.Mesh(headGeo, hm)); const beak = new THREE.Mesh(beakGeo, km); beak.position.z = -0.12; head.add(beak)
      const wl = new THREE.Mesh(wing, wm); const wr = new THREE.Mesh(wing, wm); wr.scale.x = -1
      wl.position.y = wr.position.y = 0.06
      g.add(new THREE.Mesh(bodyGeo, bm), head, wl, wr)
      const bx = x + (R() - 0.5) * 3.5; const bz = z + (R() - 0.5) * 3.5
      g.position.set(bx, world.groundAt(bx, bz) + 0.14, bz)
      g.rotation.y = R() * 6.28
      world.root.add(g)
      birds.push({ g, head, wl, wr, home: g.position.clone(), ry: g.rotation.y, vel: new THREE.Vector3(), ph: R() * 10 })
    }
    return { x, z, birds, state: 'sit', t: 0 }
  })
  world.onUpdate((dt, t, player) => {
    for (const fl of flocks) {
      const d = dist2(player.pos.x, player.pos.z, fl.x, fl.z)
      if (fl.state === 'sit' && d < 8.5) {
        fl.state = 'fly'; fl.t = 0
        world.game.sfx('flutter')
        fl.birds.forEach(b => {
          const away = new THREE.Vector3(b.home.x - player.pos.x, 0, b.home.z - player.pos.z).normalize()
          away.applyAxisAngle(new THREE.Vector3(0, 1, 0), (R() - 0.5) * 1.2)
          b.vel.copy(away.multiplyScalar(6 + R() * 3)); b.vel.y = 4 + R() * 2
        })
      }
      if (fl.state === 'fly') {
        fl.t += dt
        fl.birds.forEach(b => {
          b.vel.y += 1.5 * dt
          b.g.position.addScaledVector(b.vel, dt)
          b.g.rotation.y = Math.atan2(-b.vel.x, -b.vel.z)
          const f = Math.sin(t * 28 + b.ph) * 1.1
          b.wl.rotation.z = f; b.wr.rotation.z = -f
        })
        if (fl.t > 6) { fl.state = 'gone'; fl.birds.forEach(b => { b.g.visible = false }) }
      } else if (fl.state === 'gone') {
        fl.t += dt
        if (fl.t > 25 && d > 35) {
          fl.state = 'sit'
          fl.birds.forEach(b => { b.g.visible = true; b.g.position.copy(b.home); b.g.rotation.y = b.ry; b.wl.rotation.z = 0; b.wr.rotation.z = 0 })
        }
      } else {
        // pecking and hopping
        fl.birds.forEach(b => {
          const peck = Math.max(0, Math.sin(t * 2.3 + b.ph)) ** 6
          b.head.rotation.x = peck * 0.9
          b.g.position.y = b.home.y + Math.max(0, Math.sin(t * 1.1 + b.ph * 3)) ** 20 * 0.25
        })
      }
    }
  })
}
