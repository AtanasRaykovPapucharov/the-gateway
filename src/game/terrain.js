// Low-poly heightfield terrain with exact ground sampling (matches rendered triangles)
import * as THREE from 'three'

export class Terrain {
  /**
   * @param {object} o
   * @param {number} o.size world size
   * @param {number} o.seg grid segments
   * @param {(x:number,z:number)=>number|null} o.height  null = void (no ground)
   * @param {(x:number,z:number,h:number,slope:number)=>THREE.Color} o.color
   */
  constructor ({ size, seg, height, color }) {
    this.size = size
    this.seg = seg
    this.cell = size / seg
    this.half = size / 2
    const n = seg + 1
    this.h = new Float32Array(n * n)
    this.voids = new Uint8Array(n * n)
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = -this.half + i * this.cell
        const z = -this.half + j * this.cell
        const v = height(x, z)
        if (v === null || v === undefined || Number.isNaN(v)) { this.voids[j * n + i] = 1; this.h[j * n + i] = -60 } else this.h[j * n + i] = v
      }
    }
    this.mesh = this.#build(color)
  }

  idx (i, j) { return j * (this.seg + 1) + i }

  #build (colorFn) {
    const n = this.seg + 1
    const pos = []; const col = []
    const tmp = new THREE.Color()
    const pushTri = (a, b, c) => {
      const cx = (a[0] + b[0] + c[0]) / 3; const cy = (a[1] + b[1] + c[1]) / 3; const cz = (a[2] + b[2] + c[2]) / 3
      const hs = [a[1], b[1], c[1]]
      const slope = (Math.max(...hs) - Math.min(...hs)) / this.cell
      tmp.copy(colorFn(cx, cz, cy, slope))
      pos.push(...a, ...b, ...c)
      for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b)
    }
    for (let j = 0; j < this.seg; j++) {
      for (let i = 0; i < this.seg; i++) {
        const ia = this.idx(i, j); const ib = this.idx(i, j + 1); const ic = this.idx(i + 1, j + 1); const id = this.idx(i + 1, j)
        const P = (ii, jj, k) => [-this.half + ii * this.cell, this.h[k], -this.half + jj * this.cell]
        const a = P(i, j, ia); const b = P(i, j + 1, ib); const c = P(i + 1, j + 1, ic); const d = P(i + 1, j, id)
        // tri 1: a,b,d   tri 2: b,c,d
        if (!this.voids[ia] && !this.voids[ib] && !this.voids[id]) pushTri(a, b, d)
        if (!this.voids[ib] && !this.voids[ic] && !this.voids[id]) pushTri(b, c, d)
      }
    }
    void n
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 })
    const mesh = new THREE.Mesh(g, m)
    mesh.receiveShadow = true
    return mesh
  }

  /** exact height of the rendered surface, or -Infinity for void */
  heightAt (x, z) {
    const fx = (x + this.half) / this.cell; const fz = (z + this.half) / this.cell
    const i = Math.floor(fx); const j = Math.floor(fz)
    if (i < 0 || j < 0 || i >= this.seg || j >= this.seg) return -Infinity
    const u = fx - i; const v = fz - j
    const ia = this.idx(i, j); const ib = this.idx(i, j + 1); const ic = this.idx(i + 1, j + 1); const id = this.idx(i + 1, j)
    // a=(0,0) b=(0,1) c=(1,1) d=(1,0); tri1 a,b,d when u+v<=1
    if (u + v <= 1) {
      if (this.voids[ia] || this.voids[ib] || this.voids[id]) return -Infinity
      return this.h[ia] + (this.h[id] - this.h[ia]) * u + (this.h[ib] - this.h[ia]) * v
    } else {
      if (this.voids[ib] || this.voids[ic] || this.voids[id]) return -Infinity
      return this.h[ic] + (this.h[ib] - this.h[ic]) * (1 - u) + (this.h[id] - this.h[ic]) * (1 - v)
    }
  }

  /** Height texture for water shading */
  heightTexture (res = 128) {
    const data = new Uint16Array(res * res)
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const x = -this.half + (i + 0.5) / res * this.size
        const z = -this.half + (j + 0.5) / res * this.size
        const h = this.heightAt(x, z)
        data[j * res + i] = THREE.DataUtils.toHalfFloat(Number.isFinite(h) ? h : -40)
      }
    }
    const t = new THREE.DataTexture(data, res, res, THREE.RedFormat, THREE.HalfFloatType)
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }
}
