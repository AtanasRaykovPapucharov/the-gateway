// Unified input: keyboard, mouse / touch camera drag, on-screen joystick, gamepad
export class Input {
  constructor (el) {
    this.el = el
    this.keys = new Set()
    this.joy = { x: 0, y: 0 }
    this.look = { dx: 0, dy: 0, zoom: 0 }
    this.jumpQueued = false
    this.sensitivity = 1
    this.enabled = true
    this.pointers = new Map()
    this.pinch = 0

    this._kd = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      const k = e.code
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault()
      if (k === 'Space' && !this.keys.has('Space')) this.jumpQueued = true
      this.keys.add(k)
    }
    this._ku = (e) => this.keys.delete(e.code)
    this._blur = () => this.keys.clear()
    this._pd = (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      el.setPointerCapture?.(e.pointerId)
    }
    this._pm = (e) => {
      const p = this.pointers.get(e.pointerId)
      if (!p) return
      if (this.pointers.size === 2) {
        const arr = [...this.pointers.values()]
        const before = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y)
        p.x = e.clientX; p.y = e.clientY
        const arr2 = [...this.pointers.values()]
        const after = Math.hypot(arr2[0].x - arr2[1].x, arr2[0].y - arr2[1].y)
        this.look.zoom += (before - after) * 0.04
        return
      }
      const s = e.pointerType === 'touch' ? 0.006 : 0.0045
      this.look.dx += (e.clientX - p.x) * s * this.sensitivity
      this.look.dy += (e.clientY - p.y) * s * this.sensitivity
      p.x = e.clientX; p.y = e.clientY
    }
    this._pu = (e) => { this.pointers.delete(e.pointerId) }
    this._wheel = (e) => { e.preventDefault(); this.look.zoom += Math.sign(e.deltaY) * 1.2 }
    this._ctx = (e) => e.preventDefault()

    window.addEventListener('keydown', this._kd)
    window.addEventListener('keyup', this._ku)
    window.addEventListener('blur', this._blur)
    el.addEventListener('pointerdown', this._pd)
    el.addEventListener('pointermove', this._pm)
    el.addEventListener('pointerup', this._pu)
    el.addEventListener('pointercancel', this._pu)
    el.addEventListener('wheel', this._wheel, { passive: false })
    el.addEventListener('contextmenu', this._ctx)
  }

  setJoystick (x, y) { this.joy.x = x; this.joy.y = y }
  pressJump () { this.jumpQueued = true }

  /** returns {x, y, run, jump} with y = forward */
  read () {
    let x = 0; let y = 0
    const k = this.keys
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1
    let run = k.has('ShiftLeft') || k.has('ShiftRight')
    const jl = Math.hypot(this.joy.x, this.joy.y)
    if (jl > 0.08) { x += this.joy.x; y += this.joy.y; if (jl > 0.92) run = true }
    // gamepad
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null
    if (gp) {
      const ax = gp.axes[0] || 0; const ay = gp.axes[1] || 0
      if (Math.hypot(ax, ay) > 0.15) { x += ax; y -= ay }
      const rx = gp.axes[2] || 0; const ry = gp.axes[3] || 0
      if (Math.abs(rx) > 0.15) this.look.dx += rx * 0.04 * this.sensitivity
      if (Math.abs(ry) > 0.15) this.look.dy += ry * 0.03 * this.sensitivity
      if (gp.buttons[0]?.pressed && !this._gpJump) this.jumpQueued = true
      this._gpJump = gp.buttons[0]?.pressed
      if (gp.buttons[10]?.pressed || gp.buttons[5]?.pressed) run = true
    }
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    const jump = this.jumpQueued
    this.jumpQueued = false
    if (!this.enabled) return { x: 0, y: 0, run: false, jump: false }
    return { x, y, run, jump }
  }

  consumeLook () {
    const l = { ...this.look }
    this.look.dx = 0; this.look.dy = 0; this.look.zoom = 0
    return l
  }

  dispose () {
    window.removeEventListener('keydown', this._kd)
    window.removeEventListener('keyup', this._ku)
    window.removeEventListener('blur', this._blur)
    const el = this.el
    el.removeEventListener('pointerdown', this._pd)
    el.removeEventListener('pointermove', this._pm)
    el.removeEventListener('pointerup', this._pu)
    el.removeEventListener('pointercancel', this._pu)
    el.removeEventListener('wheel', this._wheel)
    el.removeEventListener('contextmenu', this._ctx)
  }
}
