import * as THREE from 'three'
import { createNoise2D } from 'simplex-noise'

export function mulberry32 (seed) {
  let a = seed >>> 0
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeNoise (seed = 1) {
  const rand = mulberry32(seed)
  const n2 = createNoise2D(rand)
  const fbm = (x, z, oct = 4) => {
    let a = 1; let f = 1; let s = 0; let n = 0
    for (let i = 0; i < oct; i++) { s += a * n2(x * f, z * f); n += a; a *= 0.5; f *= 2.03 }
    return s / n
  }
  const ridged = (x, z, oct = 4) => {
    let a = 1; let f = 1; let s = 0; let n = 0
    for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(n2(x * f, z * f))); n += a; a *= 0.5; f *= 2.1 }
    return s / n
  }
  return { n2, fbm, ridged, rand }
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz)
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt))
export function dampAngle (a, b, lambda, dt) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * (1 - Math.exp(-lambda * dt))
}

let glowTex = null
export function glowTexture () {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.2, 'rgba(255,255,255,0.75)')
  grd.addColorStop(0.5, 'rgba(255,255,255,0.18)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  glowTex = new THREE.CanvasTexture(c)
  glowTex.colorSpace = THREE.SRGBColorSpace
  return glowTex
}

export function glowSprite (color, size = 4, opacity = 1) {
  const m = new THREE.SpriteMaterial({
    map: glowTexture(), color: new THREE.Color(color), transparent: true,
    opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  })
  const s = new THREE.Sprite(m)
  s.scale.setScalar(size)
  return s
}

/** Simple event emitter */
export class Emitter {
  constructor () { this.map = new Map() }
  on (e, fn) { if (!this.map.has(e)) this.map.set(e, new Set()); this.map.get(e).add(fn); return () => this.off(e, fn) }
  off (e, fn) { this.map.get(e)?.delete(fn) }
  emit (e, ...a) { this.map.get(e)?.forEach(fn => fn(...a)) }
  clear () { this.map.clear() }
}

export const C = (hex) => new THREE.Color(hex)

/** Minimal frame clock */
export class Ticker {
  constructor () { this.last = performance.now() }
  getDelta () { const n = performance.now(); const d = (n - this.last) / 1000; this.last = n; return d }
}
