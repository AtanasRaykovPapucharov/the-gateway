// The seven worlds of the Gateway
import * as THREE from 'three'
import { smoothstep, lerp, dist2, glowSprite, damp } from '../util.js'
import * as P from '../props.js'
import { CollectMission, ActivateMission, DeliverMission, StealthMission, PathMission, Seeker, makeOrb } from '../missions.js'
import { makeAurora, makeParticles } from '../fx/materials.js'

const col = new THREE.Color()
const tmpA = new THREE.Color(); const tmpB = new THREE.Color()
const mix = (a, b, t) => col.copy(tmpA.set(a)).lerp(tmpB.set(b), Math.max(0, Math.min(1, t)))

// ======================================================================= 0 MAKTOS - the Golden Meadows
const riverZ = x => 18 * Math.sin(x * 0.025) + 10

const maktos = {
  id: 'maktos',
  seed: 11,
  music: 'maktos',
  ambience: 'wind',
  ground: 'grass',
  start: { x: 0, z: 50, yaw: 0 },
  npcs: [{ id: 'amaro', x: -2.8, z: 45.5 }],
  fauna: {
    butterflies: { count: 16, colors: ['#ffd06a', '#ffffff', '#8ad0ff', '#ff9ad5'], area: 70 },
    fish: {},
    birds: { spots: [[10, 40], [-30, 20], [30, -20]], color: '#6a4a5a' }
  },
  bounds: 79,
  portal: { x: -72, z: 7, yaw: Math.PI / 2 },
  lore: [{ x: 28, z: 68 }, { x: -18, z: -64 }],
  palette: {
    sky: { top: '#4f74e0', horizon: '#ffd9a8', bottom: '#e0b884', sunDir: [0.55, 0.32, -0.6], sunColor: '#ffe8b0', sunSize: 0.8 },
    fog: '#f5d6ac', fogDensity: 0.0068,
    hemi: ['#cfe0ff', '#c99a5a', 1.25],
    sunLight: ['#fff0d0', 2.6],
    portal: ['#ffb347', '#ff6fd8', '#6b5a7e'],
    lore: '#fff3d6',
    dust: '#f2d68a'
  },
  water: { level: 0, shallow: '#7fe3d2', deep: '#2f6fa8' },
  height (x, z, N) {
    const r = Math.hypot(x, z)
    let h = 2.6 + 4.2 * N.fbm(x * 0.012, z * 0.012) + 1.1 * N.fbm(x * 0.05 + 3, z * 0.05)
    h = Math.max(h, 0.9 + 0.3 * N.fbm(x * 0.1, z * 0.1))
    h = lerp(h, 1.4, smoothstep(30, 12, Math.hypot(x + 36, z + 44)))
    h = lerp(h, -2.6, smoothstep(9, 3, Math.abs(z - riverZ(x))))
    h += smoothstep(82, 125, r) * (28 + 14 * N.fbm(x * 0.03, z * 0.03))
    return h
  },
  color (x, z, h, slope, N) {
    if (h < -0.5) return mix('#b8a378', '#8a7a5a', -h / 3)
    if (h < 0.7) return mix('#f0dca8', '#e2c98e', N.n2(x * 0.3, z * 0.3) * 0.5 + 0.5)
    if (h > 22) return mix('#d8c6d8', '#fff6f0', (h - 22) / 10)
    if (slope > 0.95 || h > 13) return mix('#b48a6a', '#9a7468', N.n2(x * 0.2, z * 0.2) * 0.5 + 0.5)
    const n = N.n2(x * 0.04, z * 0.04) * 0.5 + 0.5
    const n2 = N.n2(x * 0.17, z * 0.17) * 0.5 + 0.5
    mix('#f2c25a', '#d9993c', n)
    return col.lerp(tmpB.set('#b9c86a'), Math.max(0, n2 - 0.62) * 1.6)
  },
  particles: [{ count: 260, area: 120, height: [0.5, 14], color: '#fff2b0', color2: '#ffd27a', size: 2.2, drift: [1.2, 0.15, 0.4], sway: 1, twinkle: 0.6 }],
  build (w) {
    const R = w.rand
    // valley of the sleeping monoliths
    const monoM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.2 })
    const crystals = []
    const monos = [[-47, -52, 14], [-27, -58, 11], [-52, -33, 12.5], [-20, -36, 9]]
    monos.forEach(([x, z, h], i) => {
      w.mesh(P.monolith({ stone: ['#3c4a7a', '#4a3c7a', '#2f5a7a', '#5a4a8a'][i], h }), monoM, x, z, { ry: R() * 3, collider: 2.2 })
      const cm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fd8ff').multiplyScalar(1.4), transparent: true, opacity: 0.9 })
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), cm)
      c.scale.y = 1.8
      c.position.set(x, w.groundAt(x, z) + h + 2.2, z)
      w.root.add(c)
      crystals.push(c)
      w.glowPoint(x, c.position.y, z, '#9fd8ff', 7, 0.5)
    })
    w.mesh(P.stoneRing({ stone: '#7a6a8a', r: 5.5, n: 9 }), w.mats.std, -36, -44, { collider: 0 })
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; w.addCollider(-36 + Math.cos(a) * 5.5, -44 + Math.sin(a) * 5.5, 0.7) }
    const arch = w.mesh(P.arch({ stone: '#8a7a9a', r: 6, t: 1.2 }), w.mats.std, -12, -52, { ry: 0.6, y: w.groundAt(-12, -52) - 0.5 })
    void arch
    w.addCollider(-12 + Math.cos(0.6) * 6, -52 - Math.sin(0.6) * 6, 1.4)
    w.addCollider(-12 - Math.cos(0.6) * 6, -52 + Math.sin(0.6) * 6, 1.4)
    w.onUpdate((dt, t) => crystals.forEach((c, i) => { c.rotation.y = t * 0.4 + i; c.position.y += Math.sin(t * 1.3 + i) * 0.004 }))

    // bridge over the river
    w.addBridge({ ax: 0, az: -3, bx: 0, bz: 23, ay: w.terrain.heightAt(0, -3), by: w.terrain.heightAt(0, 23), arc: 1.4, w: 3.4 })

    // grass & flowers (instanced with wind)
    const bladeGeo = P.blade({ color: '#ffffff', h: 1.1 })
    const golds = ['#f6c85a', '#e8a93e', '#ffd77a', '#d9963a', '#c8c060']
    const grass = w.scatter(4200, { radius: 88, filter: (x, z, h) => h > 0.7 && h < 12 }).map(p => ({ ...p, s: 0.7 + R() * 0.8, c: golds[Math.floor(R() * golds.length)] }))
    w.instance(P.tuft({ h: 1.1 }), w.mats.wind(0.32), grass, { shadow: false })
    const fl = w.scatter(450, { radius: 85, filter: (x, z, h) => h > 0.8 && h < 10 }).map(p => ({ ...p, s: 0.9 + R() * 0.6, c: ['#8a7bff', '#ffffff', '#ff8fd0', '#6ac8ff'][Math.floor(R() * 4)] }))
    w.instance(P.flower({ stem: '#ffffff', petal: '#ffffff' }), w.mats.wind(0.4), fl, { shadow: false })
    // reeds by the river
    const reeds = w.scatter(900, { radius: 90, filter: (x, z, h) => h > -0.4 && h < 0.9 }).map(p => ({ ...p, s: 1.4 + R() * 1.2, c: ['#7aa04a', '#a8b85a', '#6a8a3a'][Math.floor(R() * 3)] }))
    w.instance(bladeGeo, w.mats.wind(0.25), reeds, { shadow: false })

    // orchards of autumn trees
    const trees = w.scatter(80, { radius: 84, filter: (x, z, h) => h > 1.2 && h < 11 && dist2(x, z, -36, -44) > 26 && Math.abs(z - riverZ(x)) > 10 })
    const tGeos = [P.treeRound({ leaf: '#ff9a4a', leaf2: '#ffc15a' }, R), P.treeRound({ leaf: '#e8604a', leaf2: '#ff8a5a' }, R), P.treeRound({ leaf: '#ffd06a', leaf2: '#f0a040' }, R)]
    tGeos.forEach((g, i) => w.instance(g, w.mats.std, trees.filter((_, k) => k % 3 === i).map(p => ({ ...p, s: 0.9 + R() * 0.7 })), { collider: 0.5 }))
    const rocks = w.scatter(45, { radius: 88, filter: (x, z, h) => h > 0.5 })
    w.instance(P.rock({ color: '#b8a08a' }, R), w.mats.std, rocks.map(p => ({ ...p, s: 0.6 + R() * 1.6, dy: -0.3 })), { collider: 0.8 })
    // ruined towers on the ridge
    ;[[58, -62], [70, 20], [-66, 66]].forEach(([x, z]) => {
      w.mesh(P.hoodoo({ a: '#c8b8a8', b: '#a89888' }, R), w.mats.std, x, z, { collider: 1.6, s: 1.3 })
    })
    w.flock({ cx: 0, cz: 0, y: 34, r: 50, color: '#5a3a4a', count: 11 })
    w.flock({ cx: -30, cz: -30, y: 26, r: 22, color: '#4a3050', count: 7, speed: 0.4 })
    w.clouds({ count: 18, y: [48, 70], r: 170, scale: [1.6, 3.2], color: '#fff4ea' })
    return { crystals }
  },
  mission (w, api) {
    return new CollectMission(w, {
      kind: 'shard', color: '#8fd8ff',
      items: [{ x: -36, z: -44, y: 1.6 }, { x: -54, z: -54 }, { x: 42, z: -48 }, { x: 56, z: 50 }, { x: -60, z: 44 }],
      home: new THREE.Vector3(-36, w.groundAt(-36, -44) + 15, -44)
    })
  },
  onComplete (w, api) {
    api.crystals.forEach((c, i) => { w.growIn(c, i * 0.2, 1); c.material.color.set('#ffd9a0').multiplyScalar(2.4) })
  }
}

// ======================================================================= 1 LUNARA - the Sea of Two Moons
const LUNARA_ISLANDS = [
  [0, 0, 19, 3.4], [48, -34, 13, 3], [-52, -28, 14, 3.6], [-24, 58, 13, 3.2], [58, 46, 13, 3],
  [22, 24, 7, 1.6], [-26, 16, 7.5, 1.9], [12, -50, 8, 2.2], [-72, 26, 8, 2.1], [84, 2, 8, 2], [-76, -62, 8, 2.3], [30, 84, 7, 1.8], [-6, -84, 6, 1.5]
]
const lunara = {
  id: 'lunara',
  seed: 23,
  music: 'lunara',
  ambience: 'waves',
  ground: 'sand',
  start: { x: 0, z: 7, yaw: 0 },
  npcs: [{ id: 'ondo', x: -3.2, z: 2.5 }],
  fauna: {
    fish: { colors: ['#ff9a5a', '#ffd06a', '#ff6ab8', '#6affe0'], every: [1.8, 4] },
    birds: { spots: [[6, -5]], color: '#f0f0f6', belly: '#ffffff' }
  },
  bounds: 106,
  portal: { x: -76, z: -62, yaw: 0.8 },
  lore: [{ x: -72, z: 26 }, { x: 84, z: 2 }],
  warden: { x: 12, z: -50 },
  palette: {
    sky: { top: '#3d2f8e', horizon: '#ffb0c4', bottom: '#5a4ab0', sunDir: [-0.7, 0.16, -0.5], sunColor: '#ffc0a0', sunSize: 2.2 },
    fog: '#d9a6c6', fogDensity: 0.0058, stars: 0.35,
    hemi: ['#ffd0e8', '#4a6aa8', 1.3],
    sunLight: ['#ffd2b8', 2.2],
    portal: ['#5affe0', '#b06cff', '#5a6a8a'],
    lore: '#e0fff8',
    dust: '#fff4dc'
  },
  water: { level: 0, shallow: '#86f2e0', deep: '#3a2f9a', opacity: 0.9 },
  height (x, z, N) {
    let h = -7 + 1.4 * N.fbm(x * 0.02, z * 0.02)
    for (const [cx, cz, r, H] of LUNARA_ISLANDS) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r * 1.4) continue
      const a = Math.atan2(z - cz, x - cx)
      const rr = r * (1 + 0.16 * N.n2(Math.cos(a) * 1.3 + cx, Math.sin(a) * 1.3 + cz))
      const t = Math.max(0, Math.min(1, 1 - d / rr))
      let ih = -7 + (H + 7) * smoothstep(0, 0.55, t)
      ih += smoothstep(0.35, 0.8, t) * (1.2 * N.fbm(x * 0.08, z * 0.08) + 0.6)
      h = Math.max(h, ih)
    }
    return h
  },
  color (x, z, h, slope, N) {
    if (h < -3) return mix('#7a8ad0', '#b8b0e0', (h + 7) / 4)
    if (h < 0.9) return mix('#ffe9c0', '#f8d8a0', N.n2(x * 0.3, z * 0.3) * 0.5 + 0.5)
    if (slope > 1.1) return mix('#a89ab8', '#8a7aa0', 0.5)
    return mix('#6fd89a', '#4fc0a0', N.n2(x * 0.08, z * 0.08) * 0.5 + 0.5)
  },
  particles: [{ count: 300, area: 130, height: [0.4, 6], color: '#ffffff', color2: '#ffb8e8', size: 1.8, drift: [0.6, 0.1, 0.3], sway: 0.6, twinkle: 1 }],
  build (w) {
    const R = w.rand
    // two moons, attached to the sky dome
    const moon = (r, x, y, z, c) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.3), fog: false }))
      m.position.set(x, y, z); w.sky.add(m)
      const g = glowSprite(c, r * 6, 0.35); g.material.fog = false; g.position.copy(m.position); w.sky.add(g)
    }
    moon(22, 160, 170, -330, '#ffe8f4')
    moon(9, -120, 120, -380, '#c8f0ff')

    const palmGeo = P.treePalm({}, R)
    const palms = w.scatter(70, { radius: 100, filter: (x, z, h) => h > 1.2 }).map(p => ({ ...p, s: 0.9 + R() * 0.5 }))
    w.instance(palmGeo, w.mats.wind(0.02), palms, { collider: 0.4 })
    const bushes = w.scatter(160, { radius: 100, filter: (x, z, h) => h > 0.9 }).map(p => ({ ...p, s: 0.35 + R() * 0.4, c: ['#ff8fc8', '#ffd06a', '#8af0c8'][Math.floor(R() * 3)] }))
    w.instance(P.treeRound({ trunk: '#ffffff', leaf: '#ffffff', h: 0.2 }, R), w.mats.std, bushes, { shadow: false })
    // sea stacks
    const stacks = []
    for (let i = 0; i < 18; i++) {
      const a = R() * Math.PI * 2; const r = 25 + R() * 80
      const x = Math.cos(a) * r; const z = Math.sin(a) * r
      if (w.terrain.heightAt(x, z) > -4 || !w.isFree(x, z)) continue
      stacks.push({ x, z, y: -7, s: 1.2 + R() * 0.8, sy: 1.1 + R() * 0.6 })
    }
    w.instance(P.hoodoo({ a: '#9a8ab8', b: '#b8a8d0' }, R), w.mats.std, stacks, { collider: 1.4 })

    // lighthouses
    const lamps = []
    const lhs = LUNARA_ISLANDS.slice(1, 5)
    const bodyGeo = P.lighthouseBody({})
    const beamM = new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    const beamGeo = new THREE.ConeGeometry(3, 40, 16, 1, true)
    beamGeo.translate(0, -20, 0); beamGeo.rotateZ(Math.PI / 2)
    lhs.forEach(([x, z], i) => {
      w.mesh(bodyGeo, w.mats.std, x, z, { collider: 1.9 })
      const y = w.groundAt(x, z)
      const lampM = new THREE.MeshBasicMaterial({ color: '#4a4060' })
      const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), lampM)
      lamp.position.set(x, y + 12.3, z)
      const glow = glowSprite('#fff0b0', 14, 0); glow.position.copy(lamp.position)
      const beam = new THREE.Mesh(beamGeo, beamM.clone())
      beam.position.copy(lamp.position)
      const light = new THREE.PointLight('#ffe0a0', 0, 40, 1.4); light.position.copy(lamp.position)
      w.root.add(lamp, glow, beam, light)
      lamps.push({ lamp, glow, beam, light, on: false })
    })
    w.onUpdate((dt, t) => lamps.forEach((l, i) => {
      l.beam.rotation.y = t * 0.8 + i
      if (l.on) {
        l.beam.material.opacity = damp(l.beam.material.opacity, 0.22, 2, dt)
        l.glow.material.opacity = damp(l.glow.material.opacity, 0.9, 2, dt)
        l.light.intensity = damp(l.light.intensity, 60, 2, dt)
      }
    }))

    // floating jellyfish
    const jellies = []
    const jm = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: 0.55, depthWrite: false })
    for (let i = 0; i < 14; i++) {
      const c = ['#ff9ae0', '#8ae8ff', '#c0a0ff'][i % 3]
      const g = new THREE.Group()
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), jm(c))
      g.add(dome)
      for (let k = 0; k < 5; k++) {
        const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 3, 3), jm(c))
        tn.position.set(Math.cos(k * 1.3) * 0.7, -1.5, Math.sin(k * 1.3) * 0.7); g.add(tn)
      }
      g.add(glowSprite(c, 6, 0.4))
      const a = R() * Math.PI * 2; const r = 20 + R() * 75
      g.position.set(Math.cos(a) * r, 4 + R() * 6, Math.sin(a) * r)
      g.userData = { base: g.position.clone(), ph: R() * 10 }
      w.root.add(g); jellies.push(g)
    }
    w.onUpdate((dt, t) => jellies.forEach(j => {
      const u = j.userData
      j.position.y = u.base.y + Math.sin(t * 0.8 + u.ph) * 1.2
      j.position.x = u.base.x + Math.sin(t * 0.1 + u.ph) * 6
      j.scale.y = 1 + Math.sin(t * 2 + u.ph) * 0.12
    }))
    // a little raft at the start
    const raft = new THREE.Group()
    const logM = new THREE.MeshStandardMaterial({ color: '#a8764a', flatShading: true })
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 4, 6), logM); l.rotation.z = Math.PI / 2; l.position.z = (i - 2) * 0.6; raft.add(l) }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4, 5), logM); mast.position.y = 2; raft.add(mast)
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), new THREE.MeshStandardMaterial({ color: '#fff0e0', side: THREE.DoubleSide, flatShading: true })); sail.position.set(0, 2.4, 0.6); sail.rotation.y = Math.PI / 2; raft.add(sail)
    raft.position.set(9, 0.2, 18)
    w.root.add(raft)
    w.onUpdate((dt, t) => { raft.position.y = 0.1 + Math.sin(t * 1.3) * 0.15; raft.rotation.z = Math.sin(t) * 0.05 })
    w.flock({ cx: 0, cz: 0, y: 22, r: 40, color: '#ffffff', count: 9, speed: 0.3 })
    w.clouds({ count: 16, y: [40, 60], r: 180, color: '#ffe0f0', opacity: 0.95 })
    return { lamps, jellies }
  },
  mission (w, api) {
    return new ActivateMission(w, {
      zones: LUNARA_ISLANDS.slice(1, 5).map(([x, z], i) => ({
        x, z, r: 4.4, holdTime: 1.4, color: '#fff0a0',
        onActivate: () => { api.lamps[i].on = true; w.game.sfx('lighthouse') }
      }))
    })
  },
  onComplete (w, api) {
    api.jellies.forEach(j => j.children.forEach(c => { if (c.material?.color) c.material.color.multiplyScalar(1.6) }))
  }
}

// ======================================================================= 2 WINDHOLLOW - the bell peaks
const PEAKS = [[0, -10, 22, 42], [52, -42, 16, 24], [-52, -38, 15, 24], [-46, 44, 13, 22], [48, 42, 14, 22]]
const BELL_COLORS = ['#ff5a6a', '#5ab4ff', '#6ae08a', '#ffd25a']
const windhollow = {
  id: 'windhollow',
  seed: 37,
  music: 'windhollow',
  ambience: 'wind',
  ground: 'stone',
  start: { x: 0, z: 70, yaw: 0 },
  npcs: [{ id: 'kai', x: 3.2, z: 64.5 }],
  fauna: {
    butterflies: { count: 14, colors: ['#ff9ac8', '#ffffff', '#ffd6ea', '#b8a0ff'], area: 75 },
    birds: { spots: [[-20, 55], [25, 30]], color: '#3a3a5a' }
  },
  bounds: 80,
  killY: -14,
  portal: { x: -74, z: -8, yaw: Math.PI / 2 },
  lore: [{ x: 8, z: -2, y: 1.6 }, { x: 70, z: 6 }],
  palette: {
    sky: { top: '#6a9cf0', horizon: '#ffe6f0', bottom: '#ffd6e6', sunDir: [0.4, 0.55, -0.5], sunColor: '#fffbe0' },
    fog: '#f6e0ee', fogDensity: 0.0062,
    hemi: ['#e8f0ff', '#a88a9a', 1.3],
    sunLight: ['#fff6ea', 2.5],
    portal: ['#ff9ad5', '#7ad0ff', '#8a8a9a'],
    lore: '#fff0f8',
    dust: '#e6f4d8'
  },
  height (x, z, N) {
    const r = Math.hypot(x, z)
    let h = 2 + 1.8 * N.fbm(x * 0.02, z * 0.02)
    for (const [cx, cz, H, pr] of PEAKS) {
      const d = Math.hypot(x - cx, z - cz)
      h += H * smoothstep(pr, pr * 0.2, d) * (1 + 0.06 * N.n2(x * 0.1, z * 0.1))
    }
    h -= smoothstep(84, 97, r) * 55
    return h
  },
  color (x, z, h, slope, N) {
    if (h < -4) return mix('#c8b8d8', '#a898c0', 0.5)
    if (h > 20) return mix('#f4f4ff', '#ffffff', 0.5)
    if (slope > 1.25) return mix('#9a92a8', '#7a7290', N.n2(x * 0.2, z * 0.2) * 0.5 + 0.5)
    if (h > 3.2 && h < 17) {
      const band = Math.floor(h / 1.4) % 2
      return band ? mix('#8ad86a', '#7ac86a', 0.4) : mix('#b6e87a', '#a6d86a', 0.4)
    }
    return mix('#9ad87a', '#c8e88a', N.n2(x * 0.06, z * 0.06) * 0.5 + 0.5)
  },
  particles: [{ count: 280, area: 110, height: [0, 22], color: '#ffc0dc', color2: '#ffffff', size: 2.4, drift: [1.8, -0.6, 0.6], sway: 1.2, twinkle: 0.2, additive: false }],
  build (w) {
    const R = w.rand
    // pagoda temple on the high peak
    const [px, pz] = PEAKS[0]
    w.mesh(P.pagoda({ tiers: 4 }), w.mats.std, px, pz, { collider: 4.6, y: w.groundAt(px, pz) - 0.2 })
    // shrines & bells
    const bells = []
    PEAKS.slice(1).forEach(([x, z], i) => {
      const y = w.groundAt(x, z)
      w.mesh(P.torii({ color: '#d8353f' }), w.mats.std, x, z, { ry: Math.atan2(-x, -z) + Math.PI / 2, y: y - 0.2 })
      const ry = Math.atan2(-x, -z) + Math.PI / 2
      w.addCollider(x + Math.cos(ry) * 2.2, z - Math.sin(ry) * 2.2, 0.5)
      w.addCollider(x - Math.cos(ry) * 2.2, z + Math.sin(ry) * 2.2, 0.5)
      const bm = new THREE.MeshStandardMaterial({ color: BELL_COLORS[i], flatShading: true, metalness: 0.6, roughness: 0.3, emissive: BELL_COLORS[i], emissiveIntensity: 0.15 })
      const pivot = new THREE.Group(); pivot.position.set(x, y + 4.0, z)
      const bell = new THREE.Mesh(P.bellGeo(), bm); bell.position.y = -1.6; bell.castShadow = true
      pivot.add(bell)
      const glow = glowSprite(BELL_COLORS[i], 6, 0.2); glow.position.y = -0.9; pivot.add(glow)
      w.root.add(pivot)
      bells.push({ pivot, bm, glow, swing: 0, lit: false })
      // lanterns around
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + i; const lx = x + Math.cos(a) * 6; const lz = z + Math.sin(a) * 6
        w.mesh(P.lantern(), w.mats.std, lx, lz, { collider: 0.4 })
      }
    })
    w.onUpdate((dt, t) => bells.forEach(b => {
      b.swing = damp(b.swing, 0, 1.2, dt)
      b.pivot.rotation.x = Math.sin(t * 6) * b.swing
      b.bm.emissiveIntensity = damp(b.bm.emissiveIntensity, b.lit ? 1.4 : 0.15, 3, dt)
      b.glow.material.opacity = damp(b.glow.material.opacity, b.lit ? 0.85 : 0.2, 3, dt)
    }))

    // the order tablet near the start
    const sequence = [1, 3, 0, 2]
    const tx = 7; const tz = 60
    const tablet = w.mesh(new THREE.BoxGeometry(5.6, 3.4, 0.8), new THREE.MeshStandardMaterial({ color: '#7a7290', flatShading: true }), tx, tz, { y: w.groundAt(tx, tz) + 1.7, collider: 2, ry: -0.3 })
    const hintOrbs = sequence.map((bi, k) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(BELL_COLORS[bi]).multiplyScalar(0.5) }))
      o.position.set(-1.95 + k * 1.3, 0.3, 0.45)
      tablet.add(o)
      const num = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12 + k * 0.0, 0.1), new THREE.MeshBasicMaterial({ color: '#fff' }))
      for (let d = 0; d <= k; d++) { const dot = num.clone(); dot.position.set(-1.95 + k * 1.3 - k * 0.1 + d * 0.2, -0.75, 0.45); tablet.add(dot) }
      return { o, c: new THREE.Color(BELL_COLORS[bi]) }
    })
    w.onUpdate((dt, t) => {
      const slot = Math.floor(t * 1.4) % 6
      hintOrbs.forEach((h, k) => { h.o.material.color.copy(h.c).multiplyScalar(slot === k ? 2.6 : 0.55) })
    })
    w.glowPoint(tx, w.groundAt(tx, tz) + 4.4, tz, '#ffffff', 5, 0.3)

    // blossoms, pines, flags
    const trees = w.scatter(120, { radius: 82, filter: (x, z, h, s) => h > 1.5 && h < 19 })
    const g1 = P.treeBlossom({}, R); const g2 = P.treeBlossom({ leaf: '#ffffff', leaf2: '#ffd6ea' }, R); const g3 = P.treePine({ leaf: '#3a8a6a' }, R)
    w.instance(g1, w.mats.std, trees.filter((_, i) => i % 3 === 0).map(p => ({ ...p, s: 0.9 + R() * 0.5 })), { collider: 0.4 })
    w.instance(g2, w.mats.std, trees.filter((_, i) => i % 3 === 1).map(p => ({ ...p, s: 0.9 + R() * 0.5 })), { collider: 0.4 })
    w.instance(g3, w.mats.std, trees.filter((_, i) => i % 3 === 2).map(p => ({ ...p, s: 0.8 + R() * 0.6 })), { collider: 0.4 })
    const rocks = w.scatter(50, { radius: 84 })
    w.instance(P.rock({ color: '#a8a0b8' }, R), w.mats.std, rocks.map(p => ({ ...p, s: 0.5 + R() * 1.4, dy: -0.2 })), { collider: 0.7 })
    // prayer flags strung from the temple to each shrine
    const flagColors = ['#ff5a6a', '#ffd25a', '#6ae08a', '#5ab4ff', '#ffffff']
    const flagGeo = new THREE.PlaneGeometry(0.7, 0.9)
    const flagMats = flagColors.map(c => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, flatShading: true }))
    const flags = []
    PEAKS.slice(1).forEach(([x, z]) => {
      const a = new THREE.Vector3(px + (x - px) * 0.12, 0, pz + (z - pz) * 0.12)
      const b = new THREE.Vector3(px + (x - px) * 0.55, 0, pz + (z - pz) * 0.55)
      a.y = w.groundAt(a.x, a.z) + 5; b.y = w.groundAt(b.x, b.z) + 5
      const n = 18
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 1.6
        const f = new THREE.Mesh(flagGeo, flagMats[i % 5]); f.position.copy(p); f.position.y -= 0.5
        f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2
        w.root.add(f); flags.push(f)
      }
      ;[a, b].forEach(q => w.mesh(new THREE.CylinderGeometry(0.12, 0.15, 5.2, 5), new THREE.MeshStandardMaterial({ color: '#6b4a30' }), q.x, q.z, { y: q.y - 2.6, collider: 0.3 }))
    })
    w.onUpdate((dt, t) => flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 3 + i * 0.6) * 0.35 }))
    // sea of clouds below the edge
    w.clouds({ count: 80, y: [-16, -9], r: 230, minR: 96, scale: [3, 6], flat: 0.45, color: '#fff2f8', speed: 1.5 })
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ color: '#ffe8f2' }))
    sea.rotation.x = -Math.PI / 2; sea.position.y = -12
    w.root.add(sea)
    w.clouds({ count: 10, y: [45, 60], r: 170, color: '#ffffff' })
    w.flock({ cx: 0, cz: -10, y: 38, r: 34, color: '#2a2a3a', count: 7 })
    return { bells, sequence }
  },
  mission (w, api) {
    return new ActivateMission(w, {
      sequence: api.sequence,
      zones: PEAKS.slice(1).map(([x, z], i) => ({
        x, z, r: 3.4, holdTime: 0.6, color: BELL_COLORS[i],
        onActivate: (idx, ok) => { const b = api.bells[idx]; b.swing = 0.5; w.game.sfx('bell', idx); if (ok) b.lit = true },
        onReset: (idx) => { api.bells[idx].lit = false }
      }))
    })
  },
  onComplete (w, api) {
    api.bells.forEach((b, i) => { b.lit = true; setTimeout(() => { b.swing = 0.5; w.game.sfx('bell', i) }, i * 350) })
  }
}

// ======================================================================= 3 SYLVARIS - the lantern forest
const GIANTS = [[0, -30, 1.15], [-40, -8, 0.9], [36, -46, 0.95], [-22, 42, 0.85], [46, 22, 1], [-62, -52, 0.8], [68, -8, 0.8], [-48, 44, 0.9], [10, 70, 0.75]]
const sylvaris = {
  id: 'sylvaris',
  seed: 53,
  music: 'sylvaris',
  ambience: 'forest',
  ground: 'moss',
  night: true,
  start: { x: 6, z: 20, yaw: Math.PI },
  npcs: [{ id: 'ysel', x: 8.5, z: 25 }],
  fauna: {
    butterflies: { count: 18, glow: true, colors: ['#7affc8', '#ff8ae0', '#c8a0ff', '#d8ff6a'], area: 75, minH: 1.2 }
  },
  bounds: 81,
  portal: { x: -41, z: 37, yaw: -0.8 },
  lore: [{ x: -72, z: -4 }, { x: 40, z: 64 }],
  warden: { x: 62, z: -56 },
  palette: {
    sky: { top: '#140f3e', horizon: '#7a3a8a', bottom: '#20103a', sunDir: [-0.4, 0.06, 0.8], sunColor: '#ff9ac0', sunSize: 3 },
    fog: '#34286a', fogDensity: 0.012, stars: 0.8,
    hemi: ['#8a9aff', '#3a2a5a', 1.8],
    sunLight: ['#b8a0ff', 1.2],
    portal: ['#7affc8', '#ff7ae0', '#4a4a6a'],
    lore: '#d8ffe8',
    dust: '#7affd8'
  },
  water: { level: 0, shallow: '#3affd0', deep: '#0a2a5a', foam: '#c8fff0', opacity: 0.85 },
  height (x, z, N) {
    const r = Math.hypot(x, z)
    let h = 1.8 + 2.6 * N.fbm(x * 0.016, z * 0.016) + 0.6 * N.fbm(x * 0.08, z * 0.08)
    h = Math.max(h, 0.5)
    h = lerp(h, -1.6, smoothstep(11, 4, Math.hypot(x - 18, z - 6)))
    h += smoothstep(82, 115, r) * 18
    return h
  },
  color (x, z, h, slope, N) {
    if (h < 0) return mix('#2a4a6a', '#1a2a4a', 0.5)
    if (slope > 1) return mix('#4a3a6a', '#3a2a5a', 0.5)
    const n = N.n2(x * 0.05, z * 0.05) * 0.5 + 0.5
    return mix('#2f6a5a', '#3f5a8a', n).lerp(tmpB.set('#5a3a7a'), Math.max(0, N.n2(x * 0.13, z * 0.13) - 0.5))
  },
  particles: [
    { count: 520, area: 110, height: [0.4, 9], color: '#d8ff6a', color2: '#6affd0', size: 2.4, drift: [0.2, 0.2, 0.1], sway: 1.6, twinkle: 1 },
    { count: 120, area: 140, height: [10, 40], color: '#ff9ae0', color2: '#9ab0ff', size: 3, drift: [0.1, -0.2, 0], sway: 0.8, twinkle: 0.8 }
  ],
  build (w) {
    const R = w.rand
    const giantM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, emissive: '#3affc8', emissiveIntensity: 0 })
    const gg = P.giantTree({}, R)
    const giants = GIANTS.map(([x, z, s]) => ({ x, z, s, ry: R() * 6 }))
    w.instance(gg, giantM, giants, { collider: 4.3 })
    // hanging lights under the canopies
    const vines = []
    giants.forEach(({ x, z, s }) => {
      for (let i = 0; i < 7; i++) {
        const a = R() * 6.28; const r = 5 + R() * 8
        const c = ['#7affc8', '#ff8ae0', '#c8a0ff'][i % 3]
        const sp = w.glowPoint(x + Math.cos(a) * r, w.groundAt(x, z) + (18 + R() * 16) * s, z + Math.sin(a) * r, c, 3 + R() * 2, 0.85)
        sp.userData.ph = R() * 10
        vines.push(sp)
      }
    })
    w.onUpdate((dt, t) => vines.forEach(v => { v.position.y += Math.sin(t + v.userData.ph) * 0.01 }))
    // regular trees
    const trees = w.scatter(230, { radius: 86, filter: (x, z, h) => h > 0.6 && GIANTS.every(([gx, gz]) => dist2(x, z, gx, gz) > 7.5) && dist2(x, z, 18, 6) > 12 })
    const tg = [P.treeRound({ trunk: '#3a2a4a', leaf: '#2a7a7a', leaf2: '#3a9a8a' }, R), P.treeRound({ trunk: '#3a2a4a', leaf: '#5a3a9a', leaf2: '#7a4aaa' }, R), P.treePine({ trunk: '#2a2030', leaf: '#1f5a5a' }, R)]
    tg.forEach((g, i) => w.instance(g, w.mats.std, trees.filter((_, k) => k % 3 === i).map(p => ({ ...p, s: 1 + R() * 0.9 })), { collider: 0.5 }))
    // bioluminescent mushrooms
    const mush = w.scatter(380, { radius: 88, filter: (x, z, h) => h > 0.5 }).map(p => ({ ...p, s: 0.6 + R() * 1.4, c: new THREE.Color(['#5affd8', '#ff6ad8', '#9a8aff', '#d8ff6a'][Math.floor(R() * 4)]).multiplyScalar(1.7) }))
    const mushM = new THREE.MeshBasicMaterial({ vertexColors: true })
    const mushMesh = w.instance(P.mushroom({ stem: '#8a8aa8', cap: '#ffffff' }), mushM, mush, { shadow: false })
    const big = GIANTS.flatMap(([x, z]) => [0, 1, 2].map(k => ({ x: x + Math.cos(k * 2.1) * 6, z: z + Math.sin(k * 2.1) * 6, s: 2 + R() * 1.5, c: new THREE.Color('#5affd8').multiplyScalar(1.6) })))
    w.instance(P.mushroom({ stem: '#8a8aa8', cap: '#ffffff' }), mushM, big, { shadow: false, collider: 0.25 })
    const ferns = w.scatter(900, { radius: 88, filter: (x, z, h) => h > 0.5 }).map(p => ({ ...p, s: 0.8 + R() * 1.2, c: ['#2f8a7a', '#4a6aaa', '#3a9a6a'][Math.floor(R() * 3)] }))
    w.instance(P.tuft({ h: 1.3 }), w.mats.wind(0.18), ferns, { shadow: false })
    // the heart tree glow
    const heart = w.glowPoint(GIANTS[0][0], w.groundAt(GIANTS[0][0], GIANTS[0][1]) + 46, GIANTS[0][1], '#7affc8', 30, 0.15)
    return { giantM, mushM, heart, mushMesh }
  },
  mission (w) {
    return new CollectMission(w, {
      kind: 'wisp', color: '#d8ff8a', colors: ['#d8ff8a', '#8affe0', '#ff9ae8', '#ffd88a', '#a8a0ff'], flee: true, radius: 1.9,
      items: [{ x: 30, z: -18 }, { x: -56, z: -22 }, { x: -8, z: 60 }, { x: 62, z: 40 }, { x: 12, z: -66 }],
      home: new THREE.Vector3(GIANTS[0][0], w.groundAt(GIANTS[0][0], GIANTS[0][1]) + 34, GIANTS[0][1])
    })
  },
  onComplete (w, api) {
    w.fadeTo(() => api.giantM.emissiveIntensity, v => { api.giantM.emissiveIntensity = v }, 0.35, 0.8)
    w.fadeTo(() => api.heart.material.opacity, v => { api.heart.material.opacity = v }, 0.7, 0.8)
  }
}

// ======================================================================= 4 ASHKARA - the red sands
const ashkara = {
  id: 'ashkara',
  seed: 71,
  music: 'ashkara',
  ambience: 'desert',
  ground: 'sand',
  start: { x: 0, z: 30, yaw: 0 },
  npcs: [{ id: 'tamsin', x: 3, z: 25.5 }],
  fauna: {
    birds: { spots: [[-20, 40], [30, 10]], color: '#7a3a2a', belly: '#f0c8a0' }
  },
  bounds: 77,
  portal: { x: 60, z: -40, yaw: -0.5 },
  lore: [{ x: -70, z: -8 }, { x: 12, z: -70 }],
  warden: { x: 74, z: 52 },
  palette: {
    sky: { top: '#5a3a9a', horizon: '#ffa860', bottom: '#d86a4a', sunDir: [0.75, 0.12, -0.4], sunColor: '#ffb070', sunSize: 4 },
    fog: '#f0a070', fogDensity: 0.0085,
    hemi: ['#ffc8a8', '#8a3a4a', 1.2],
    sunLight: ['#ffc090', 2.8],
    portal: ['#ffd06a', '#4ae8ff', '#8a5a4a'],
    lore: '#fff0d8',
    dust: '#ffb487'
  },
  water: { level: -3.5, shallow: '#4ae8d8', deep: '#1a6a9a', visible: false },
  height (x, z, N) {
    const r = Math.hypot(x, z)
    const wx = x + 12 * N.fbm(x * 0.01, z * 0.01)
    let h = 1.2 + 4 * Math.pow(N.ridged(wx * 0.016, z * 0.009), 2) - 1.4 + 0.8 * N.fbm(x * 0.05, z * 0.05)
    const d = Math.hypot(x, z)
    h = lerp(h, 0.8, smoothstep(22, 14, d))
    h = lerp(h, -1.9, smoothstep(11, 5, d))
    h += smoothstep(80, 100, r) * (26 + 8 * N.fbm(x * 0.04, z * 0.04))
    return h
  },
  color (x, z, h, slope, N) {
    if (h < -0.8) return mix('#a8644a', '#8a4a3a', 0.4)
    if (h > 7) { const band = Math.floor(h / 2.2) % 3; return mix(['#c8503a', '#e8884a', '#a84030'][band], '#ffb070', 0.1) }
    if (slope > 0.9) return mix('#c8603a', '#b04a30', 0.5)
    const n = N.n2(x * 0.05, z * 0.05) * 0.5 + 0.5
    return mix('#f0a060', '#e07a4a', n).lerp(tmpB.set('#ffc080'), Math.max(0, (h - 3) * 0.12))
  },
  particles: [{ count: 420, area: 120, height: [0.2, 8], color: '#ffd0a0', color2: '#ff9a6a', size: 1.6, drift: [5, 0.1, 1.5], sway: 0.4, twinkle: 0.3, additive: false }],
  build (w) {
    const R = w.rand
    // arches
    const arches = [[-30, -55, 0.4], [55, -15, 1.4], [25, 62, -0.3], [-70, 12, 1]]
    arches.forEach(([x, z, ry]) => {
      w.mesh(P.arch({ stone: '#d8704a', r: 7, t: 1.6 }), w.mats.std, x, z, { ry, y: w.groundAt(x, z) - 0.6 })
      w.addCollider(x + Math.cos(ry) * 7, z - Math.sin(ry) * 7, 1.8)
      w.addCollider(x - Math.cos(ry) * 7, z + Math.sin(ry) * 7, 1.8)
    })
    const hood = w.scatter(36, { radius: 84, minR: 26 }).map(p => ({ ...p, s: 0.8 + R() * 1.5 }))
    w.instance(P.hoodoo({}, R), w.mats.std, hood, { collider: 1.3 })
    const rocks = w.scatter(60, { radius: 86, minR: 18 })
    w.instance(P.rock({ color: '#c8704a' }, R), w.mats.std, rocks.map(p => ({ ...p, s: 0.5 + R() * 1.5, dy: -0.2 })), { collider: 0.7 })
    // floating ancient rings
    const ringM = new THREE.MeshStandardMaterial({ color: '#a86a5a', flatShading: true, emissive: '#ffb060', emissiveIntensity: 0.1 })
    const rings = [[-20, 30, -40, 14], [40, 38, 20, 10], [-50, 26, 40, 9]].map(([x, y, z, r]) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.9, 5, 24), ringM); m.position.set(x, y, z); m.castShadow = true; w.root.add(m); return m
    })
    w.onUpdate((dt, t) => rings.forEach((r, i) => { r.rotation.x = t * 0.1 + i; r.rotation.y = t * 0.07 }))
    // the dry oasis: dead trees that bloom later
    const dead = []; const palms = []
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2
      const x = Math.cos(a) * 12; const z = Math.sin(a) * 12
      dead.push(w.mesh(P.treeDead(), w.mats.std, x, z, { ry: R() * 6, collider: 0.4 }))
      const p = w.mesh(P.treePalm({ leaf: '#4ad88a' }, R), w.mats.std, x, z, { ry: R() * 6, s: 1.2 })
      p.userData.targetScale = 1.2; p.visible = false; palms.push(p)
    }
    const bloom = new THREE.Group(); w.root.add(bloom)
    const fl = []
    for (let i = 0; i < 160; i++) {
      const a = R() * Math.PI * 2; const r = 6 + R() * 16
      const x = Math.cos(a) * r; const z = Math.sin(a) * r
      fl.push({ x, z, y: w.terrain.heightAt(x, z), s: 0.8 + R() * 0.8, c: ['#ff6ad8', '#ffd06a', '#6affc8', '#ffffff'][Math.floor(R() * 4)] })
    }
    const flowers = w.instance(P.flower({ stem: '#ffffff', petal: '#ffffff' }), w.mats.wind(0.4), fl, { shadow: false })
    flowers.visible = false
    // dust devils
    const devils = [[40, 10, 26, 0.35], [-35, -20, 30, -0.3], [-10, 50, 22, 0.42]].map(([cx, cz, r, sp], i) => {
      const g = new THREE.Group()
      const pts = makeParticles({ count: 200, area: 3.6, height: [0, 12], color: '#ffd0a0', color2: '#c86a4a', size: 3.2, drift: [0, 3, 0], sway: 0.5, twinkle: 0.2, additive: false })
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(3, 0.6, 12, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffc090', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }))
      cone.position.y = 6
      g.add(pts, cone); w.root.add(g)
      return { g, cx, cz, r, sp, ph: i * 2, pos: g.position, cone, radius: 3.2 }
    })
    w.onUpdate((dt, t) => devils.forEach(d => {
      const a = t * d.sp + d.ph
      d.pos.set(d.cx + Math.cos(a) * d.r + Math.sin(t * 0.7 + d.ph) * 6, 0, d.cz + Math.sin(a) * d.r)
      d.pos.y = w.groundAt(d.pos.x, d.pos.z)
      d.g.rotation.y = t * 4
      d.cone.rotation.y = -t * 6
    }))
    w.flock({ cx: 10, cz: 0, y: 30, r: 30, color: '#3a1a2a', count: 5, speed: 0.2 })
    return { dead, palms, flowers, devils }
  },
  mission (w, api) {
    return new DeliverMission(w, {
      color: '#5ae8ff',
      items: [{ x: 60, z: -30 }, { x: -62, z: -36 }, { x: -40, z: 58 }, { x: 48, z: 55 }],
      drop: { x: 0, z: 0, r: 5 },
      hazards: api.devils.map(d => ({ get pos () { return d.pos }, r: d.radius })),
      onDeliver: (n) => {
        // the oasis fills a little with each seed
        w.water.visible = true
        const target = -3.5 + n * 0.75
        w.fadeTo(() => w.water.material.uniforms.level.value, v => { w.water.material.uniforms.level.value = v }, target, 0.8)
      }
    })
  },
  onComplete (w, api) {
    w.waterLevel = -0.5
    api.dead.forEach(d => { d.visible = false })
    api.palms.forEach((p, i) => w.growIn(p, 0.3 + i * 0.12, 1.4))
    w.growIn(api.flowers, 0.6, 2)
  }
}

// ======================================================================= 5 CANDORA - the pale citadel
const WALL_R = 44
const candora = {
  id: 'candora',
  seed: 89,
  music: 'candora',
  ambience: 'snow',
  ground: 'snow',
  night: true,
  start: { x: 0, z: 74, yaw: 0 },
  npcs: [{ id: 'lira', x: -4, z: 68, leaveAfterIntro: true }],
  fauna: {
    birds: { spots: [[-25, 70], [30, 65]], color: '#e8eef8', belly: '#ffffff' }
  },
  bounds: 79,
  portal: { x: 8, z: -72, yaw: 0 },
  lore: [{ x: -68, z: -28 }, { x: 54, z: -50 }],
  warden: { x: -40, z: -64 },
  palette: {
    sky: { top: '#070c2a', horizon: '#33407a', bottom: '#0a0f22', sunDir: [-0.3, 0.45, -0.8], sunColor: '#dfe8ff', sunSize: 6 },
    fog: '#1c2650', fogDensity: 0.0115, stars: 1,
    hemi: ['#8aa0ff', '#2a2a4a', 1.4],
    sunLight: ['#c8d8ff', 1.3],
    portal: ['#9ad8ff', '#ffd27a', '#5a6488'],
    lore: '#e8f4ff',
    dust: '#ffffff'
  },
  height (x, z, N) {
    const r = Math.hypot(x, z)
    let h = 2 + 3 * N.fbm(x * 0.012, z * 0.012) + 0.5 * N.fbm(x * 0.06, z * 0.06)
    h = lerp(h, 3, smoothstep(56, 40, r))
    h += smoothstep(84, 115, r) * (30 + 14 * N.ridged(x * 0.03, z * 0.03))
    return h
  },
  color (x, z, h, slope, N) {
    if (slope > 1.1) return mix('#6a78a8', '#4a5888', 0.5)
    const r = Math.hypot(x, z)
    if (r < 42) return mix('#c8d0e8', '#b8c2e0', (Math.floor(x / 4) + Math.floor(z / 4)) % 2 ? 0.2 : 0.8)
    return mix('#f2f6ff', '#d8e2fa', N.n2(x * 0.07, z * 0.07) * 0.5 + 0.5)
  },
  particles: [{ count: 700, area: 110, height: [0, 30], color: '#ffffff', color2: '#cfe0ff', size: 2.2, drift: [0.8, -2.2, 0.3], sway: 0.8, twinkle: 0.2 }],
  build (w) {
    const R = w.rand
    // walls with four gates
    const segGeo = P.wallSeg({ len: 10, h: 6 })
    const segs = []
    const n = 28
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const gate = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.13)
      if (gate) continue
      const x = Math.cos(a) * WALL_R; const z = Math.sin(a) * WALL_R
      segs.push({ x, z, ry: -a + Math.PI / 2, s: 1 })
      const h = Math.PI / n + 0.01
      w.addWall(Math.cos(a - h) * WALL_R, Math.sin(a - h) * WALL_R, Math.cos(a + h) * WALL_R, Math.sin(a + h) * WALL_R, 1.1)
    }
    w.instance(segGeo, w.mats.std, segs)
    // gate towers
    ;[0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(g => {
      for (const s of [-1, 1]) {
        const a = g + s * 0.17
        w.mesh(P.spire({ h: 14 }), w.mats.std, Math.cos(a) * WALL_R, Math.sin(a) * WALL_R, { collider: 2.4 })
      }
    })
    // cathedral
    const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fd8ff').multiplyScalar(1.6) })
    const cathedral = w.mesh(P.spire({ h: 40, wall: '#f0f4ff', roof: '#c8d4f0' }), w.mats.std, 0, -6, { collider: 3.2, s: 1.6 })
    void cathedral
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2, 16), winM); rose.position.set(0, 26, -6 + 3.3); w.root.add(rose)
    ;[[18, 16], [-18, 16], [18, -24], [-18, -24]].forEach(([x, z]) => w.mesh(P.spire({ h: 20 }), w.mats.std, x, z, { collider: 2.4 }))
    // pillars in the courtyard
    const pill = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; pill.push({ x: Math.cos(a) * 26, z: Math.sin(a) * 26 + 2, ry: 0 }) }
    w.instance(new THREE.CylinderGeometry(0.7, 0.9, 7, 8).translate(0, 3.5, 0), new THREE.MeshStandardMaterial({ color: '#e0e6f6', flatShading: true }), pill, { collider: 0.9 })
    // snowy pines & ice crystals outside
    const pines = w.scatter(130, { radius: 86, minR: 52 }).map(p => ({ ...p, s: 0.9 + R() * 0.8 }))
    w.instance(P.treePine({ trunk: '#3a3050', leaf: '#e8f0ff' }, R), w.mats.std, pines.filter((_, i) => i % 2), { collider: 0.5 })
    w.instance(P.treePine({ trunk: '#3a3050', leaf: '#4a6a8a' }, R), w.mats.std, pines.filter((_, i) => !(i % 2)), { collider: 0.5 })
    const ice = w.scatter(40, { radius: 86, minR: 50 }).map(p => ({ ...p, s: 1 + R() * 2, c: new THREE.Color('#7ac0ff').multiplyScalar(0.95) }))
    w.instance(P.crystalGeo(), new THREE.MeshBasicMaterial({ color: '#ffffff' }), ice, { shadow: false, yOff: 0.5 })
    // aurora
    const aur = makeAurora('#5affc8', '#b06cff')
    aur.position.set(0, 120, -260)
    w.root.add(aur)
    const aur2 = makeAurora('#6ab0ff', '#ff6ad8'); aur2.position.set(-160, 110, -120); aur2.rotation.y = 1.2; w.root.add(aur2)
    // seekers
    const ring = (r, k, off = 0) => Array.from({ length: k }, (_, i) => [Math.cos(i / k * Math.PI * 2 + off) * r, Math.sin(i / k * Math.PI * 2 + off) * r])
    const seekers = [
      new Seeker(w.root, ring(56, 12), { speed: 7.5, radius: 6 }),
      new Seeker(w.root, ring(32, 10).reverse(), { speed: 5.5, radius: 5.5, phase: 0.5 }),
      new Seeker(w.root, [[-28, 2], [28, 2]], { speed: 6, radius: 5, sweep: 4 }),
      new Seeker(w.root, ring(13, 8, 0.3).map(([x, z]) => [x, z - 6]), { speed: 4.5, radius: 5 }),
      new Seeker(w.root, [[-22, -30], [0, -36], [22, -30], [0, -22]], { speed: 4.5, radius: 5.5, sweep: 3, phase: 0.3 })
    ]
    return { seekers, aur, aur2, winM }
  },
  mission (w, api) {
    return new StealthMission(w, {
      kind: 'sigil', color: '#ffd27a', start: candora.start, seekers: api.seekers,
      items: [{ x: 30, z: 24 }, { x: -33, z: 12 }, { x: -14, z: -38 }]
    })
  },
  onComplete (w, api) {
    w.mission.powerDown()
    api.aur.material.uniforms.c1.value.set('#ffd27a'); api.aur.material.uniforms.c2.value.set('#ff7ab8')
    api.aur.material.uniforms.power.value = 1.4
    api.winM.color.set('#ffc46a').multiplyScalar(2)
  }
}

// ======================================================================= 6 THE WEAVE - where every road meets
const ISLES = [
  [0, 0, 15, 0], [34, -22, 8.5, 2.5], [58, 8, 8.5, 5], [44, 44, 8.5, 7.5], [8, 62, 8.5, 10], [-30, 50, 8.5, 12.5], [-56, 16, 8.5, 15], [-42, -28, 9.5, 17.5],
  [54, 56, 4.5, 8.4], [-68, 6, 4.5, 15.8]
]
const ECHO_COLORS = ['#ffd27a', '#5affe0', '#ff9ad5', '#9aff8a', '#ff9a5a', '#9ad8ff', '#ffffff']
const weave = {
  id: 'weave',
  seed: 97,
  music: 'weave',
  ambience: 'weave',
  ground: 'crystal',
  night: true,
  start: { x: 0, z: 6, yaw: Math.PI * 0.75 },
  npcs: [{ id: 'lira', x: -45, z: -26, hidden: true, glowing: true }],
  fauna: {
    butterflies: { count: 10, glow: true, colors: ['#ffffff', '#ff9ad5', '#9ad8ff'], area: 70, minH: 1.4 }
  },
  center: [0, 18],
  seg: 200,
  bounds: 95,
  killY: -30,
  portal: { x: -6, z: -7, yaw: 0.6 },
  lore: [{ x: 54, z: 56 }, { x: -68, z: 6 }],
  palette: {
    sky: { top: '#0c0624', horizon: '#3a1a6a', bottom: '#05020f', sunDir: [0.2, 0.3, -1], sunColor: '#ffd0ff', sunSize: 2, nebula: 1, nebA: '#8a3cff', nebB: '#2cd6ff' },
    fog: '#1a1040', fogDensity: 0.005, stars: 1.3,
    hemi: ['#b08aff', '#2a1a4a', 1.5],
    sunLight: ['#e8d0ff', 1.6],
    portal: ['#ffffff', '#ff9ad5', '#6a5a9a'],
    lore: '#ffffff',
    dust: '#d8b0ff'
  },
  height (x, z, N) {
    let best = null
    for (const [cx, cz, r, top] of ISLES) {
      const d = Math.hypot(x - cx, z - cz)
      const a = Math.atan2(z - cz, x - cx)
      const rr = r * (1 + 0.12 * N.n2(Math.cos(a) + cx * 0.1, Math.sin(a) + cz * 0.1))
      if (d < rr) {
        const h = top + 0.5 * N.fbm(x * 0.1, z * 0.1) + (1 - d / rr) * 0.6
        if (best === null || h > best) best = h
      }
    }
    return best
  },
  color (x, z, h, slope, N) {
    const n = N.n2(x * 0.08, z * 0.08) * 0.5 + 0.5
    return mix('#6a5ab8', '#9a7ad8', n).lerp(tmpB.set('#d8b0ff'), Math.max(0, (h % 2.5) / 2.5 - 0.7))
  },
  particles: [
    { count: 500, area: 140, height: [-20, 40], color: '#ffffff', color2: '#b08aff', size: 2, drift: [0.2, 0.5, 0.1], sway: 1, twinkle: 1 }
  ],
  build (w) {
    const R = w.rand
    const rockM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 })
    ISLES.forEach(([x, z, r, top]) => {
      const g = P.rock({ color: '#4a3a7a', r: 1 }, R)
      const m = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 1.6, 7, 2).toNonIndexed(), rockM)
      P.paint(m.geometry, '#4a3a7a', 0.2, R)
      m.geometry = P.jitterGeo(m.geometry, r * 0.15, R)
      m.geometry.computeVertexNormals()
      m.rotation.x = Math.PI
      m.position.set(x, top - r * 0.8 - 0.2, z)
      w.root.add(m)
      void g
      // crystals
      for (let k = 0; k < Math.round(r / 2); k++) {
        const a = R() * 6.28; const rr = r * (0.4 + R() * 0.45)
        const cx = x + Math.cos(a) * rr; const cz = z + Math.sin(a) * rr
        const h = w.terrain.heightAt(cx, cz)
        if (!Number.isFinite(h) || !w.isFree(cx, cz)) continue
        const c = new THREE.Mesh(P.crystalGeo(), new THREE.MeshBasicMaterial({ color: new THREE.Color(['#b08aff', '#7ae0ff', '#ff9ad5'][k % 3]).multiplyScalar(1.4) }))
        c.position.set(cx, h + 0.6, cz); c.scale.setScalar(0.8 + R()); c.rotation.set(R() * 0.4, R() * 6, R() * 0.4)
        w.root.add(c)
        w.addCollider(cx, cz, 0.5)
      }
    })
    // floating debris
    const debris = []
    for (let i = 0; i < 40; i++) {
      const a = R() * 6.28; const r = 30 + R() * 110
      debris.push({ x: Math.cos(a) * r, z: Math.sin(a) * r + 18, y: -20 + R() * 60, s: 0.6 + R() * 2.4, ry: R() * 6 })
    }
    const deb = w.instance(P.rock({ color: '#5a4a8a' }, R), w.mats.std, debris, { shadow: false })
    w.onUpdate((dt, t) => { deb.position.y = Math.sin(t * 0.3) * 1.5; deb.rotation.y = t * 0.01 })
    // great distant rings
    const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#b08aff').multiplyScalar(1.2), transparent: true, opacity: 0.5, fog: false })
    const big = [[0, 40, -230, 80], [-200, 10, 60, 60], [210, 60, 90, 50]].map(([x, y, z, r]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.8, 4, 80), ringM); m.position.set(x, y, z); m.lookAt(0, 0, 0); w.root.add(m); return m })
    w.onUpdate((dt, t) => big.forEach((b, i) => { b.rotation.z = t * 0.05 * (i + 1) }))
    // bridges between isles (only the first is active)
    const bridgeM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8b0ff').multiplyScalar(1.3), transparent: true, opacity: 0.85 })
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 0]
    const bridges = []
    for (let k = 0; k < order.length - 1; k++) {
      const A = ISLES[order[k]]; const B = ISLES[order[k + 1]]
      const dx = B[0] - A[0]; const dz = B[1] - A[1]; const L = Math.hypot(dx, dz)
      const ux = dx / L; const uz = dz / L
      const ax = A[0] + ux * A[2] * 0.7; const az = A[1] + uz * A[2] * 0.7
      const bx = B[0] - ux * B[2] * 0.7; const bz = B[1] - uz * B[2] * 0.7
      const b = w.addBridge({ ax, az, bx, bz, ay: w.terrain.heightAt(ax, az), by: w.terrain.heightAt(bx, bz), w: 2.6, rails: false, material: bridgeM, arc: 0.8 })
      b.active = k === 0
      b.group.visible = k === 0
      bridges.push(b)
    }
    return { bridges }
  },
  mission (w, api) {
    return new PathMission(w, {
      kind: 'echo', colors: ECHO_COLORS, color: '#ffffff', radius: 2,
      items: ISLES.slice(1, 8).map(([x, z]) => ({ x, z, y: 1.6 })),
      onEcho: (k) => {
        w.game.sfx('echo', k)
        w.game.emit('echo', { index: k })
        const b = api.bridges[k + 1]
        if (b) {
          b.active = true; b.group.visible = true
          b.group.children.forEach((p, i) => { p.userData.targetScale = 1; w.growIn(p, i * 0.04, 0.4) })
        }
      }
    })
  },
  onComplete (w) {
    const lira = w.npcs.lira
    lira.appear()
    w.addCollider(lira.home.x, lira.home.z, 0.55)
    w.game.bursts.spawn(lira.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ffffff', { count: 120, speed: 8 })
  }
}

export const WORLDS = [maktos, lunara, windhollow, sylvaris, ashkara, candora, weave]
export { WORLD_COLORS } from './colors.js'
