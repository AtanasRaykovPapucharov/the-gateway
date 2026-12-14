<template>
  <div class="hud">
    <!-- objective -->
    <div class="objective glass" :class="{ bump }" :style="{ '--wc': color }">
      <div class="wname serif">{{ worldName }}</div>
      <div class="obj">
        <q-icon :name="phaseIcon" class="oi" />
        <span>{{ objective }}</span>
      </div>
      <div v-if="hud.phase === 'mission'" class="pips">
        <span v-for="i in hud.total" :key="i" :class="{ on: i <= hud.count }" />
      </div>
    </div>

    <!-- top-right buttons -->
    <div class="tr">
      <LangSwitch class="hud-lang" />
      <button class="icon-btn" :aria-label="t(muted ? 'hud.unmute' : 'hud.mute')" @click="toggleMute"><q-icon :name="muted ? 'volume_off' : 'volume_up'" /></button>
      <button class="icon-btn" :aria-label="t('controls.title')" @click="$emit('controls')"><q-icon name="sports_esports" /></button>
      <button class="icon-btn" :aria-label="t('hud.lore')" @click="$emit('codex')">
        <q-icon name="auto_stories" />
        <span class="lore-count" :class="{ bump: loreBump }">{{ loreHere }}/2</span>
      </button>
      <button class="icon-btn" :aria-label="t('pause.title')" @click="$emit('pause')"><q-icon name="pause" /></button>
    </div>

    <!-- resonance -->
    <Transition name="rise">
      <div v-if="hud.resonanceActive" class="resonance">
        <div class="gem" :style="gemStyle">
          <div class="ring r1" :style="{ animationDuration: pulse + 's' }" />
          <div class="ring r2" :style="{ animationDuration: pulse + 's', animationDelay: pulse / 2 + 's' }" />
          <div class="core" />
        </div>
        <div class="rlabel">
          <div class="rt">{{ t('hud.resonance') }}</div>
          <div class="rv serif">{{ resLabel }}</div>
          <div class="bar"><div class="fill" :style="{ width: Math.round(hud.resonance * 100) + '%', background: gemColor }" /></div>
        </div>
      </div>
    </Transition>

    <!-- controls hint -->
    <Transition name="fade">
      <div v-if="showControls" class="controls glass">{{ touch ? t('hud.controlsTouch') : t('hud.controlsDesktop') }}</div>
    </Transition>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGameStore } from '@/stores/game'
import { WORLD_COLORS } from '@/game/worlds/colors'
import LangSwitch from './LangSwitch.vue'
import { useMute } from '@/composables/useMute'

const props = defineProps({ showControls: Boolean, touch: Boolean })
defineEmits(['pause', 'codex', 'controls'])
void props
const { t, tm, rt } = useI18n()
const store = useGameStore()
const { muted, toggle: toggleMute } = useMute()
const hud = computed(() => store.hud)
const color = computed(() => WORLD_COLORS[hud.value.world])
const worldName = computed(() => rt(tm('worlds')[hud.value.world].name))
const loreHere = computed(() => (store.progress.lore[hud.value.world] || []).length)
const bump = ref(false)
const loreBump = ref(false)
const pulse_ = (r) => { r.value = false; requestAnimationFrame(() => { r.value = true; setTimeout(() => { r.value = false }, 650) }) }
watch(() => hud.value.count, (n, o) => { if (n > o) setTimeout(() => pulse_(bump), 800) })
watch(loreHere, (n, o) => { if (n > o) setTimeout(() => pulse_(loreBump), 800) })
watch(() => hud.value.phase, (n, o) => { if (n !== o) pulse_(bump) })
const objective = computed(() => {
  const ph = hud.value.phase
  if (ph === 'seek') return hud.value.world === 6 ? t('hud.seekVoid') : t('hud.seek')
  if (ph === 'revealed' || ph === 'entering') return t('hud.enter')
  return rt(tm('worlds')[hud.value.world].objective, { n: hud.value.count, total: hud.value.total })
})
const phaseIcon = computed(() => hud.value.phase === 'mission' ? 'flag' : hud.value.phase === 'seek' ? 'graphic_eq' : 'blur_circular')

const mixHex = (a, b, k) => {
  const pa = a.match(/\w\w/g).map(x => parseInt(x, 16)); const pb = b.match(/\w\w/g).map(x => parseInt(x, 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
const gemColor = computed(() => {
  const r = hud.value.resonance
  return r < 0.5 ? mixHex('#6ad8ff', '#ffcf6a', r * 2) : mixHex('#ffcf6a', '#ff5ab8', (r - 0.5) * 2)
})
const gemStyle = computed(() => ({ '--gc': gemColor.value, transform: `scale(${0.85 + hud.value.resonance * 0.35})` }))
const pulse = computed(() => (1.9 - hud.value.resonance * 1.6).toFixed(2))
const resLabel = computed(() => {
  const r = hud.value.resonance
  return r < 0.2 ? t('hud.cold') : r < 0.5 ? t('hud.cool') : r < 0.8 ? t('hud.warm') : t('hud.hot')
})
</script>

<style scoped lang="scss">
.hud { position: absolute; inset: 0; pointer-events: none; z-index: 10; font-family: var(--sans); }
.objective { position: absolute; top: calc(14px + env(safe-area-inset-top)); left: 14px; padding: 10px 16px 12px; max-width: min(420px, 62vw); border-radius: 16px;
  border-color: color-mix(in srgb, var(--wc) 40%, transparent);
  .wname { font-size: 20px; font-weight: 700; color: var(--wc); line-height: 1.1; }
  .obj { display: flex; gap: 8px; align-items: flex-start; font-weight: 700; font-size: 14.5px; margin-top: 4px; line-height: 1.35; }
  .oi { color: var(--wc); margin-top: 2px; flex: none; }
  .pips { display: flex; gap: 6px; margin-top: 8px;
    span { width: 12px; height: 12px; transform: rotate(45deg); border: 1.5px solid var(--wc); border-radius: 3px; transition: all .4s cubic-bezier(.2,.9,.3,1.4);
      &.on { background: var(--wc); box-shadow: 0 0 12px var(--wc); transform: rotate(45deg) scale(1.15); } } } }
.objective { transition: box-shadow .3s; }
.objective.bump { animation: hudbump .6s cubic-bezier(.3, 1.6, .5, 1); box-shadow: 0 0 34px color-mix(in srgb, var(--wc) 55%, transparent); }
@keyframes hudbump { 30% { transform: scale(1.07); } 100% { transform: scale(1); } }
.lore-count.bump { animation: hudbump .6s cubic-bezier(.3, 1.6, .5, 1); }
.objective .obj span { display: inline-block; }
.tr { position: absolute; top: calc(14px + env(safe-area-inset-top)); right: 14px; display: flex; gap: 8px; pointer-events: auto; }
.tr .icon-btn { position: relative; }
.tr { align-items: center; }
/* phones: smaller buttons in one row, objective panel drops below them */
@media (max-width: 640px) {
  .tr { gap: 6px; right: 10px; }
  .tr .icon-btn { width: 40px; height: 40px; }
  .hud-lang :deep(button) { padding: 6px 10px; font-size: 12px; }
  .objective { top: calc(64px + env(safe-area-inset-top)); left: 10px; max-width: calc(100vw - 20px); }
}
@media (max-width: 360px) { .tr .icon-btn { width: 36px; height: 36px; } }
.lore-count { position: absolute; bottom: -6px; right: -6px; font-size: 10px; font-weight: 800; background: var(--gold); color: #2a1440; border-radius: 999px; padding: 1px 5px; }
.resonance { position: absolute; top: calc(16px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 12px;
  background: rgba(16, 9, 40, .55); border: 1px solid var(--edge); border-radius: 999px; padding: 8px 18px 8px 10px; backdrop-filter: blur(10px); }
@media (max-width: 700px) { .resonance { top: auto; bottom: 170px; } }
.gem { position: relative; width: 44px; height: 44px; transition: transform .3s; }
.gem .core { position: absolute; inset: 11px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, var(--gc) 55%, transparent 100%); box-shadow: 0 0 18px var(--gc), 0 0 40px var(--gc); }
.gem .ring { position: absolute; inset: 6px; border-radius: 50%; border: 2px solid var(--gc); animation: ping 1.5s ease-out infinite; }
@keyframes ping { from { transform: scale(.6); opacity: 1; } to { transform: scale(1.8); opacity: 0; } }
.rlabel { .rt { font-size: 10.5px; text-transform: uppercase; letter-spacing: .14em; color: var(--ink-dim); font-weight: 800; }
  .rv { font-size: 19px; font-weight: 700; line-height: 1.1; }
  .bar { width: 120px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.12); margin-top: 5px; overflow: hidden; .fill { height: 100%; transition: width .3s; } } }
.controls { position: absolute; bottom: calc(22px + env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); padding: 10px 18px; font-size: 13px; font-weight: 600; color: var(--ink-dim); text-align: center; width: max-content; max-width: 92vw; border-radius: 999px; }
@media (pointer: coarse) { .controls { bottom: 190px; border-radius: 16px; } }
</style>
