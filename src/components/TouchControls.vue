<template>
  <div class="touch">
    <div ref="zone" class="stick-zone" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @lostpointercapture="up">
      <div class="base" :style="baseStyle">
        <div class="knob" :class="{ run: running }" :style="knobStyle" />
      </div>
    </div>
    <button class="jump" aria-label="jump" @pointerdown.prevent="$emit('jump')"><span>✦</span></button>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const emit = defineEmits(['stick', 'jump'])
const zone = ref(null)
const R = 56
const origin = ref({ x: 90, y: null })
const knob = ref({ x: 0, y: 0 })
const active = ref(null)
const running = computed(() => Math.hypot(knob.value.x, knob.value.y) > R * 0.92)

const baseStyle = computed(() => origin.value.y === null
  ? { left: '34px', bottom: '34px' }
  : { left: origin.value.x - 66 + 'px', top: origin.value.y - 66 + 'px' })
const knobStyle = computed(() => ({ transform: `translate(${knob.value.x}px, ${knob.value.y}px)` }))

function down (e) {
  if (active.value !== null) return
  active.value = e.pointerId
  zone.value.setPointerCapture(e.pointerId)
  const r = zone.value.getBoundingClientRect()
  origin.value = { x: e.clientX - r.left, y: e.clientY - r.top }
  knob.value = { x: 0, y: 0 }
}
function move (e) {
  if (e.pointerId !== active.value) return
  const r = zone.value.getBoundingClientRect()
  let dx = e.clientX - r.left - origin.value.x; let dy = e.clientY - r.top - origin.value.y
  const d = Math.hypot(dx, dy)
  if (d > R) { dx = dx / d * R; dy = dy / d * R }
  knob.value = { x: dx, y: dy }
  emit('stick', dx / R, -dy / R)
}
function up (e) {
  if (e.pointerId !== active.value) return
  active.value = null
  knob.value = { x: 0, y: 0 }
  origin.value = { x: 90, y: null }
  emit('stick', 0, 0)
}
</script>

<style scoped lang="scss">
.touch { position: absolute; inset: 0; pointer-events: none; z-index: 12; }
.stick-zone { position: absolute; left: 0; bottom: 0; width: 46vw; height: 48vh; pointer-events: auto; touch-action: none; }
.base { position: absolute; width: 132px; height: 132px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.08), rgba(255,255,255,.02));
  border: 1.5px solid rgba(255, 220, 160, .35); display: grid; place-items: center; backdrop-filter: blur(4px); }
.knob { width: 58px; height: 58px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff8e8, #ffcf6a 60%, #ff8fc8);
  box-shadow: 0 0 20px rgba(255, 200, 120, .6); transition: background .2s;
  &.run { background: radial-gradient(circle at 35% 30%, #fff, #ff8fc8 55%, #b48aff); box-shadow: 0 0 28px rgba(255, 143, 200, .8); } }
.jump { position: absolute; right: calc(26px + env(safe-area-inset-right)); bottom: calc(40px + env(safe-area-inset-bottom)); width: 84px; height: 84px; border-radius: 50%;
  pointer-events: auto; touch-action: none; border: 1.5px solid rgba(255, 220, 160, .5); color: #2a1440; font-size: 34px; font-weight: 800;
  background: radial-gradient(circle at 35% 30%, #fff8e8, #ffcf6a 55%, #ff8fc8); box-shadow: 0 0 26px rgba(255, 190, 150, .5);
  &:active { transform: scale(.93); } }
</style>
