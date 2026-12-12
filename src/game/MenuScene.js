// Animated 3D backdrop for the main menu: a living portal among drifting islands
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeSky, makeStars, makeParticles, shared } from './fx/materials.js'
import { Portal } from './Portal.js'
import { rock, treeBlossom, treeRound } from './props.js'
import { mulberry32, Ticker } from './util.js'

export class MenuScene {
  constructor (canvas, { light = false } = {}) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, light ? 1 : 1.5))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2('#1a1040', 0.012)
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900)
    this.mouse = new THREE.Vector2()
    const R = mulberry32(5)

    this.sky = makeSky({ top: '#0c0624', horizon: '#4a2a7a', bottom: '#07031a', sunDir: [0, 0.1, -1], sunColor: '#8a3a80', sunSize: 3, nebula: 1, nebA: '#8a3cff', nebB: '#ff6ad8' })
    this.scene.add(this.sky, makeStars(1400, 1.2))
    this.scene.add(new THREE.HemisphereLight('#c8b0ff', '#2a1a4a', 1.6))
    const sun = new THREE.DirectionalLight('#ffd8f0', 1.8); sun.position.set(-5, 10, 8); this.scene.add(sun)

    // central island with portal
    const islandM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true })
    const island = new THREE.Group()
    const top = new THREE.Mesh(new THREE.CylinderGeometry(7, 6, 1.4, 9), new THREE.MeshStandardMaterial({ color: '#7ad08a', flatShading: true }))
    const under = new THREE.Mesh(new THREE.ConeGeometry(6, 10, 9), new THREE.MeshStandardMaterial({ color: '#5a4a8a', flatShading: true }))
    under.rotation.x = Math.PI; under.position.y = -5.6
    island.add(top, under)
    const t1 = new THREE.Mesh(treeBlossom({}, R), islandM); t1.position.set(-4.5, 0.7, -1); t1.scale.setScalar(1.1)
    const t2 = new THREE.Mesh(treeRound({ leaf: '#ffb34a', leaf2: '#ff8a5a' }, R), islandM); t2.position.set(4.8, 0.7, -0.5); t2.scale.setScalar(0.9)
    island.add(t1, t2)
    this.portal = new Portal({ c1: '#ffb347', c2: '#ff6fd8', stone: '#6b5a8e' })
    this.portal.place(0, 0.7, 0, 0)
    this.portal.doReveal(); this.portal.reveal = 0.7
    this.portal.glowScale = 0.3
    island.add(this.portal.group)
    this.scene.add(island)
    this.island = island

    // drifting islands & rocks
    this.floaters = []
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Mesh(rock({ color: ['#6a5ab8', '#8a6ad8', '#4a6ab8'][i % 3], r: 1 }, R), islandM)
      const a = R() * Math.PI * 2; const r = 14 + R() * 30
      g.position.set(Math.cos(a) * r, -6 + R() * 18, Math.sin(a) * r - 10)
      g.scale.setScalar(0.6 + R() * 2.4)
      g.userData = { a, r, y: g.position.y, s: 0.02 + R() * 0.05, ph: R() * 6 }
      this.scene.add(g); this.floaters.push(g)
    }
    this.dust = makeParticles({ count: light ? 200 : 450, area: 80, height: [-15, 25], color: '#ffd0f0', color2: '#9ad8ff', size: 2.2, drift: [0.3, 0.6, 0], sway: 1, twinkle: 1 })
    this.scene.add(this.dust)

    this.composer = null
    if (!light) {
      this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 }))
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.86))
      this.composer.addPass(new OutputPass())
    }
    this._mm = (e) => { this.mouse.set(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5) }
    window.addEventListener('pointermove', this._mm)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas.parentElement)
    this.resize()
    this.clock = new Ticker()
    this.t = 0
    this.renderer.setAnimationLoop(() => this.tick())
  }

  resize () {
    const el = this.canvas.parentElement
    const w = el.clientWidth; const h = el.clientHeight
    this.renderer.setSize(w, h, false)
    this.composer?.setPixelRatio(this.renderer.getPixelRatio())
    this.composer?.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.fov = w / h < 0.8 ? 68 : 50
    this.camera.updateProjectionMatrix()
  }

  tick () {
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.t += dt
    shared.time.value = this.t
    const t = this.t
    this.portal.update(dt, t)
    this.island.position.y = Math.sin(t * 0.6) * 0.4
    this.island.rotation.y = Math.sin(t * 0.1) * 0.25
    this.floaters.forEach(f => {
      const u = f.userData
      u.a += u.s * dt
      f.position.x = Math.cos(u.a) * u.r; f.position.z = Math.sin(u.a) * u.r - 10
      f.position.y = u.y + Math.sin(t * 0.5 + u.ph) * 0.8
      f.rotation.y += dt * 0.1
    })
    const portrait = this.camera.aspect < 0.8
    const tx = Math.sin(t * 0.07) * 4 + this.mouse.x * 3
    this.camera.position.lerp(new THREE.Vector3(tx, 3 - this.mouse.y * 2, portrait ? 36 : 26), 0.05)
    this.camera.lookAt(0, portrait ? -1 : -1.2, 0)
    this.sky.position.copy(this.camera.position)
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera)
  }

  dispose () {
    this.renderer.setAnimationLoop(null)
    window.removeEventListener('pointermove', this._mm)
    this.ro.disconnect()
    this.scene.traverse(o => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()) })
    this.composer?.dispose?.()
    this.renderer.dispose()
  }
}
