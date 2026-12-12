// Low-poly prop library - every prop is a merged, vertex-coloured geometry so it can be instanced.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function paint (geo, color, jitter = 0, rand = Math.random) {
  geo = geo.index ? geo.toNonIndexed() : geo
  const c = new THREE.Color(color)
  const n = geo.attributes.position.count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i += 3) {
    const k = jitter ? 1 + (rand() - 0.5) * jitter : 1
    for (let j = 0; j < 3 && i + j < n; j++) {
      arr[(i + j) * 3] = c.r * k; arr[(i + j) * 3 + 1] = c.g * k; arr[(i + j) * 3 + 2] = c.b * k
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  if (geo.attributes.uv) geo.deleteAttribute('uv')
  return geo
}

export function merge (list) {
  const g = mergeGeometries(list.map(x => { const y = x.index ? x.toNonIndexed() : x; if (y.attributes.uv) y.deleteAttribute('uv'); return y }), false)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

const T = (g, x = 0, y = 0, z = 0) => { g.translate(x, y, z); return g }
const R = (g, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g }
const S = (g, x = 1, y = 1, z = 1) => { g.scale(x, y, z); return g }

export function jitterGeo (geo, amt, rand = Math.random) {
  const p = geo.attributes.position
  const key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`
  const off = new Map()
  for (let i = 0; i < p.count; i++) {
    const k = key(i)
    if (!off.has(k)) off.set(k, [(rand() - 0.5) * amt, (rand() - 0.5) * amt, (rand() - 0.5) * amt])
    const o = off.get(k)
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2])
  }
  return geo
}

// ---------- vegetation ----------
export function treeRound ({ trunk = '#7a4a2e', leaf = '#5aa04a', leaf2 = null, h = 3 } = {}, rand = Math.random) {
  const parts = [paint(T(new THREE.CylinderGeometry(0.22, 0.38, h, 6), 0, h / 2, 0), trunk)]
  const l2 = leaf2 || leaf
  parts.push(paint(jitterGeo(T(new THREE.IcosahedronGeometry(1.7, 0), 0, h + 1.1, 0), 0.4, rand), leaf, 0.12, rand))
  parts.push(paint(jitterGeo(T(new THREE.IcosahedronGeometry(1.1, 0), 0.9, h + 0.4, 0.4), 0.3, rand), l2, 0.12, rand))
  parts.push(paint(jitterGeo(T(new THREE.IcosahedronGeometry(1.0, 0), -0.8, h + 0.6, -0.5), 0.3, rand), l2, 0.12, rand))
  return merge(parts)
}

export function treePine ({ trunk = '#6b4428', leaf = '#2f7a5a', h = 1.4 } = {}, rand = Math.random) {
  const parts = [paint(T(new THREE.CylinderGeometry(0.2, 0.3, h * 2, 5), 0, h, 0), trunk)]
  for (let i = 0; i < 3; i++) {
    const r = 1.9 - i * 0.5
    parts.push(paint(T(new THREE.ConeGeometry(r, 2.2, 7), 0, h * 1.2 + i * 1.3 + 0.8, 0), leaf, 0.15, rand))
  }
  return merge(parts)
}

export function treeBlossom ({ trunk = '#5b3a3a', leaf = '#ffb3d1', leaf2 = '#ff8fbf' } = {}, rand = Math.random) {
  const parts = [
    paint(R(T(new THREE.CylinderGeometry(0.18, 0.32, 3, 5), 0, 1.5, 0), 0, 0, 0.12), trunk),
    paint(R(T(new THREE.CylinderGeometry(0.1, 0.16, 1.8, 4), 0, 0.9, 0), 0, 0, -0.9), trunk)
  ]
  parts[1].translate(-0.3, 2.4, 0)
  const spots = [[0, 3.6, 0, 1.4], [1.2, 3.2, 0.3, 1.0], [-1.1, 3.4, -0.4, 1.1], [0.2, 4.4, -0.6, 0.9], [-1.6, 2.9, 0.5, 0.8]]
  spots.forEach(([x, y, z, r], i) => parts.push(paint(jitterGeo(T(new THREE.IcosahedronGeometry(r, 0), x, y, z), 0.25, rand), i % 2 ? leaf2 : leaf, 0.1, rand)))
  return merge(parts)
}

export function treePalm ({ trunk = '#a0714a', leaf = '#3fae7c' } = {}, rand = Math.random) {
  const parts = []
  let x = 0; let y = 0
  for (let i = 0; i < 5; i++) {
    const seg = T(new THREE.CylinderGeometry(0.22 - i * 0.02, 0.28 - i * 0.02, 1.3, 6), x, y + 0.65, 0)
    parts.push(paint(seg, i % 2 ? trunk : '#8a5d3a'))
    y += 1.2; x += 0.18 * i
  }
  for (let i = 0; i < 7; i++) {
    const f = new THREE.ConeGeometry(0.5, 3.2, 4)
    S(f, 1, 1, 0.25)
    T(f, 0, 1.6, 0)
    R(f, 0, 0, -1.25 - rand() * 0.25)
    R(f, 0, (i / 7) * Math.PI * 2, 0)
    T(f, x, y, 0)
    parts.push(paint(f, leaf, 0.2, rand))
  }
  return merge(parts)
}

export function treeDead ({ trunk = '#6a4a3a' } = {}) {
  const parts = [paint(T(new THREE.CylinderGeometry(0.15, 0.35, 3.2, 5), 0, 1.6, 0), trunk)]
  const br = [[0.6, 2.5, 0, 0, 0, -0.8], [-0.5, 2.1, 0.2, 0, 0, 0.9], [0.1, 2.9, -0.5, 0.8, 0, 0]]
  br.forEach(([x, y, z, rx, ry, rz]) => parts.push(paint(T(R(new THREE.CylinderGeometry(0.06, 0.12, 1.6, 4), rx, ry, rz), x, y, z), trunk)))
  return merge(parts)
}

export function giantTree ({ trunk = '#4a3a5e', leaf = '#2e6f7a', leaf2 = '#3f9a8a', h = 42 } = {}, rand = Math.random) {
  const parts = [paint(T(new THREE.CylinderGeometry(2.6, 4.4, h, 10), 0, h / 2, 0), trunk, 0.15, rand)]
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.4
    const root = new THREE.ConeGeometry(1.4, 7, 5)
    R(root, 0, 0, 1.0)
    T(root, 3.4, 1.2, 0)
    R(root, 0, a, 0)
    parts.push(paint(root, trunk, 0.1, rand))
  }
  const blobs = [[0, h + 4, 0, 11], [8, h - 1, 3, 7.5], [-8, h, -2, 8], [2, h - 2, -8, 7], [-3, h + 1, 8, 7], [5, h + 8, -2, 6]]
  blobs.forEach(([x, y, z, r], i) => parts.push(paint(jitterGeo(T(new THREE.IcosahedronGeometry(r, 1), x, y, z), r * 0.18, rand), i % 2 ? leaf2 : leaf, 0.12, rand)))
  // branch arms
  for (let i = 0; i < 4; i++) {
    const b = new THREE.CylinderGeometry(0.5, 0.9, 10, 6)
    R(b, 0, 0, 1.1)
    T(b, 4.5, h - 6 - i * 3, 0)
    R(b, 0, i * 1.7, 0)
    parts.push(paint(b, trunk))
  }
  return merge(parts)
}

export function mushroom ({ stem = '#e8e0ff', cap = '#7be0ff' } = {}) {
  const parts = [
    paint(T(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6), 0, 0.45, 0), stem),
    paint(T(new THREE.SphereGeometry(0.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.85, 0), cap)
  ]
  return merge(parts)
}

export function rock ({ color = '#8a8f9a', r = 1 } = {}, rand = Math.random) {
  const g = jitterGeo(new THREE.DodecahedronGeometry(r, 0), r * 0.45, rand)
  g.scale(1, 0.7, 1)
  return merge([paint(g, color, 0.12, rand)])
}

export function blade ({ color = '#e6b84a', h = 1 } = {}) {
  const g = new THREE.ConeGeometry(0.07, h, 3)
  g.translate(0, h / 2, 0)
  return paint(g, color)
}

export function tuft ({ color = '#ffffff', h = 1 } = {}) {
  const parts = []
  for (let i = 0; i < 4; i++) {
    const g = new THREE.ConeGeometry(0.09, h * (0.75 + (i % 2) * 0.35), 3, 1, true)
    g.translate(0, h * 0.45, 0)
    g.rotateZ(0.28 + (i % 2) * 0.12)
    g.rotateY((i / 4) * Math.PI * 2 + 0.4)
    parts.push(paint(g, color))
  }
  return merge(parts)
}

export function flower ({ stem = '#4c8a3a', petal = '#9b7bff' } = {}) {
  return merge([
    paint(T(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 3), 0, 0.3, 0), stem),
    paint(T(new THREE.IcosahedronGeometry(0.13, 0), 0, 0.65, 0), petal)
  ])
}

// ---------- structures ----------
export function monolith ({ stone = '#3a4a6a', h = 10 } = {}) {
  const parts = [
    paint(T(new THREE.CylinderGeometry(1.0, 1.6, h, 6), 0, h / 2, 0), stone, 0.08),
    paint(T(new THREE.CylinderGeometry(1.9, 2.2, 0.8, 6), 0, 0.4, 0), '#565a6e')
  ]
  return merge(parts)
}

export function arch ({ stone = '#c96b4a', r = 6, t = 1.4 } = {}) {
  const g = new THREE.TorusGeometry(r, t, 4, 10, Math.PI)
  return merge([paint(g, stone, 0.12)])
}

export function stoneRing ({ stone = '#6c6a7a', r = 5, n = 9 } = {}) {
  const parts = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const h = 2.5 + (i % 3) * 0.7
    const b = T(new THREE.BoxGeometry(1, h, 0.7), Math.cos(a) * r, h / 2, Math.sin(a) * r)
    parts.push(paint(b, stone, 0.1))
  }
  return merge(parts)
}

export function pagoda ({ wall = '#f2e6d0', roof = '#c2364a', tiers = 3 } = {}) {
  const parts = []
  let y = 0; let w = 6
  for (let i = 0; i < tiers; i++) {
    parts.push(paint(T(new THREE.BoxGeometry(w, 3, w), 0, y + 1.5, 0), wall))
    const roofG = new THREE.CylinderGeometry(w * 0.25, w * 0.95, 1.4, 4, 1)
    R(roofG, 0, Math.PI / 4, 0)
    parts.push(paint(T(roofG, 0, y + 3.6, 0), roof))
    y += 4.2; w *= 0.75
  }
  parts.push(paint(T(new THREE.ConeGeometry(0.3, 3, 6), 0, y + 1.2, 0), '#ffd27a'))
  parts.push(paint(T(new THREE.BoxGeometry(9, 0.6, 9), 0, 0.3, 0), '#9a8f86'))
  return merge(parts)
}

export function torii ({ color = '#d8353f' } = {}) {
  return merge([
    paint(T(new THREE.CylinderGeometry(0.28, 0.32, 5, 6), -2.2, 2.5, 0), color),
    paint(T(new THREE.CylinderGeometry(0.28, 0.32, 5, 6), 2.2, 2.5, 0), color),
    paint(T(new THREE.BoxGeometry(6.4, 0.45, 0.6), 0, 5.1, 0), '#2a1f2a'),
    paint(T(new THREE.BoxGeometry(5.2, 0.32, 0.4), 0, 4.2, 0), color)
  ])
}

export function lantern ({ stone = '#9a958a' } = {}) {
  return merge([
    paint(T(new THREE.CylinderGeometry(0.25, 0.4, 1.2, 6), 0, 0.6, 0), stone),
    paint(T(new THREE.BoxGeometry(0.8, 0.6, 0.8), 0, 1.5, 0), '#ffe3a0'),
    paint(T(new THREE.ConeGeometry(0.8, 0.6, 4), 0, 2.1, 0), stone)
  ])
}

export function lighthouseBody ({ a = '#f5f0ea', b = '#e04a5a' } = {}) {
  const parts = []
  for (let i = 0; i < 5; i++) {
    const r1 = 1.8 - i * 0.22; const r2 = 1.8 - (i + 1) * 0.22
    parts.push(paint(T(new THREE.CylinderGeometry(r2, r1, 2.2, 10), 0, 1.1 + i * 2.2, 0), i % 2 ? b : a))
  }
  parts.push(paint(T(new THREE.CylinderGeometry(1.5, 1.5, 0.35, 10), 0, 11.2, 0), '#3a3050'))
  parts.push(paint(T(new THREE.ConeGeometry(1.1, 1.4, 10), 0, 13.6, 0), b))
  parts.push(paint(T(new THREE.CylinderGeometry(2.6, 3, 0.8, 10), 0, 0.2, 0), '#8a8078'))
  return merge(parts)
}

export function spire ({ wall = '#e9eef8', roof = '#b8c6e8', h = 18 } = {}) {
  return merge([
    paint(T(new THREE.BoxGeometry(4, h * 0.6, 4), 0, h * 0.3, 0), wall),
    paint(T(R(new THREE.ConeGeometry(3.1, h * 0.55, 4), 0, Math.PI / 4, 0), 0, h * 0.6 + h * 0.27, 0), roof),
    paint(T(new THREE.BoxGeometry(0.9, 2.2, 4.1), 0, h * 0.4, 0), '#8fd0ff'),
    paint(T(new THREE.BoxGeometry(4.1, 2.2, 0.9), 0, h * 0.4, 0), '#8fd0ff')
  ])
}

export function wallSeg ({ color = '#dfe6f2', len = 10, h = 6 } = {}) {
  const parts = [paint(T(new THREE.BoxGeometry(len, h, 2), 0, h / 2, 0), color, 0.04)]
  for (let i = 0; i < Math.floor(len / 2); i++) {
    parts.push(paint(T(new THREE.BoxGeometry(1, 1, 2.2), -len / 2 + 1 + i * 2, h + 0.5, 0), color))
  }
  return merge(parts)
}

export function hoodoo ({ a = '#c8643c', b = '#e8a060' } = {}, rand = Math.random) {
  const parts = []
  let y = 0
  for (let i = 0; i < 4; i++) {
    const r = 1.4 - i * 0.15 + rand() * 0.3
    const h = 1.6 + rand()
    parts.push(paint(jitterGeo(T(new THREE.CylinderGeometry(r * 0.85, r, h, 7), 0, y + h / 2, 0).toNonIndexed(), 0.25, rand), i % 2 ? a : b))
    y += h
  }
  parts.push(paint(T(new THREE.CylinderGeometry(1.8, 1.3, 0.9, 7), 0, y + 0.4, 0), '#8a4030'))
  return merge(parts)
}

export function cloudPuff (rand = Math.random) {
  const parts = []
  for (let i = 0; i < 5; i++) {
    const r = 2 + rand() * 2.2
    parts.push(paint(T(new THREE.IcosahedronGeometry(r, 1), (i - 2) * 2.4, rand() * 1.2, (rand() - 0.5) * 2), '#ffffff', 0.05, rand))
  }
  return merge(parts)
}

export function bellGeo () {
  const pts = []
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    pts.push(new THREE.Vector2(0.2 + Math.pow(t, 2.2) * 1.0 + (t > 0.9 ? 0.15 : 0), 1.6 - t * 1.6))
  }
  const g = new THREE.LatheGeometry(pts, 10)
  return g
}

export function crystalGeo () {
  const g = new THREE.OctahedronGeometry(0.6, 0)
  g.scale(0.7, 1.4, 0.7)
  return g
}

export function featherGeo () {
  const g = new THREE.ConeGeometry(0.25, 1.2, 4)
  g.scale(1, 1, 0.25)
  return g
}
