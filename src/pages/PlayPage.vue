<template>
  <div class="play" :class="{ touch }">
    <canvas ref="canvas" class="view" tabindex="0" />

    <HudOverlay v-if="ready" :touch="touch" :paused-now="paused" @pause="togglePause" @codex="openCodex" @controls="openControls" @settings="openSettings" />
    <TouchControls v-if="touch && ready" @stick="(x, y) => game?.input.setJoystick(x, y)" @jump="game?.input.pressJump()" />

    <!-- world title card -->
    <Transition name="title">
      <div v-if="title" class="title-card">
        <div class="roman serif">{{ title.roman }}</div>
        <h1 class="serif shimmer-text">{{ title.name }}</h1>
        <div class="sub serif">{{ title.subtitle }}</div>
      </div>
    </Transition>

    <!-- toasts -->
    <div class="toasts">
      <TransitionGroup name="toast">
        <div v-for="tst in toasts" :key="tst.id" class="toast glass">{{ tst.text }}</div>
      </TransitionGroup>
    </div>

    <!-- caught flash & portal warp -->
    <div class="flash" :class="{ on: flash }" />
    <div class="warp" :class="{ on: warp }" :style="warpStyle"><div class="spin" /></div>

    <!-- lore card -->
    <Transition name="rise">
      <div v-if="lore" class="lore-wrap" @click.self="closeLore">
        <div class="lore glass">
          <div class="lk"><q-icon name="auto_awesome" /> {{ t('dialog.memory') }}</div>
          <h3 class="serif">{{ lore.title }}</h3>
          <p>{{ lore.text }}</p>
          <button class="g-btn primary small" @click="closeLore">{{ t('dialog.close') }}</button>
        </div>
      </div>
    </Transition>

    <!-- pause -->
    <Transition name="fade">
      <div v-if="paused" class="pause-wrap" @click.self="closePause">
        <div class="pause glass">
          <h2 class="serif">{{ t('pause.title') }}</h2>
          <button class="g-btn primary" @click="closePause"><q-icon name="play_arrow" /> {{ t('pause.resume') }}</button>
          <button class="g-btn" @click="unstuck"><q-icon name="my_location" /> {{ t('pause.unstuck') }}</button>
          <button class="g-btn" @click="restartWorld"><q-icon name="restart_alt" /> {{ t('pause.restart') }}</button>
          <button class="g-btn ghost" @click="toMenu"><q-icon name="home" /> {{ t('pause.menu') }}</button>
        </div>
      </div>
    </Transition>

    <StoryDialog :lines="story" :frozen="storyFrozen" @done="storyDone" @line="onLine" />

    <!-- talk prompt -->
    <Transition name="rise">
      <button v-if="nearNpc && !story && !paused" class="talk g-btn primary" @click="talk"><q-icon name="forum" /> {{ t('hud.talk', { name: t('speakersShort.' + nearNpc) }) }} <kbd v-if="!touch">E</kbd></button>
    </Transition>

    <!-- rewards flying into the HUD -->
    <div v-for="f in flyers" :key="f.id" class="flyer" :class="f.kind" :style="{ '--fc': f.color }"><q-icon name="auto_awesome" /></div>
    <SettingsDialog v-model="settingsOpen" in-game />
    <CodexDialog v-model="codexOpen" />
    <ControlsDialog v-model="controlsOpen" />
    <WorldsDialog v-model="worldsOpen" @pick="pickWorld" />
    <EndingScreen v-if="ending" @again="worldsOpen = true" @menu="toMenu" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, markRaw } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useGameStore, WORLD_COUNT } from '@/stores/game'
import { Game } from '@/game/Game'
import { WORLDS } from '@/game/worlds/index'
import { audio } from '@/game/audio/AudioEngine'
import { voice } from '@/game/audio/Voice'
import { WORLD_COLORS } from '@/game/worlds/colors'
import HudOverlay from '@/components/HudOverlay.vue'
import TouchControls from '@/components/TouchControls.vue'
import StoryDialog from '@/components/StoryDialog.vue'
import SettingsDialog from '@/components/SettingsDialog.vue'
import CodexDialog from '@/components/CodexDialog.vue'
import WorldsDialog from '@/components/WorldsDialog.vue'
import EndingScreen from '@/components/EndingScreen.vue'
import ControlsDialog from '@/components/ControlsDialog.vue'

const { t, tm, rt, locale } = useI18n()
const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const store = useGameStore()
const canvas = ref(null)
let game = null
const gameRef = ref(null)
const ready = ref(false)
const touch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window)
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

const story = ref(null)
let storyResolve = null
const title = ref(null)
const toasts = ref([])
const flash = ref(false)
const warp = ref(false)
const lore = ref(null)
const paused = ref(false)
const settingsOpen = ref(false)
const codexOpen = ref(false)
const controlsOpen = ref(false)
const worldsOpen = ref(false)
const ending = ref(false)
const blockers = reactive(new Set())
// a story dialogue freezes whenever anything else is on top of it (pause, settings, codex…)
const storyFrozen = computed(() => [...blockers].some(k => k !== 'story'))
const nearNpc = ref(null)
const flyers = ref([])
let speaker = 'narrator'
let flyId = 0
const sleep = async (ms) => {
  // game time: the countdown only runs while the game isn't paused
  let left = ms
  while (left > 0) {
    await new Promise(r => setTimeout(r, Math.min(100, left)))
    if (!paused.value) left -= 100
  }
}
let alive = true

const warpStyle = computed(() => {
  const c = WORLDS[store.hud.world]?.palette.portal || ['#fff', '#fff']
  return { '--w1': c[0], '--w2': c[1] }
})

// ---------------------------------------------------------- blocking / pause
function block (k) { blockers.add(k); sync() }
function unblock (k) { blockers.delete(k); sync() }
function sync () {
  if (!game) return
  const hard = [...blockers].some(k => k !== 'story')
  if (hard) game.pause()
  else {
    game.resume()
    game.setCinematic(blockers.has('story') ? speaker : false)
  }
  store.paused = blockers.size > 0
  audio.duck(blockers.has('story') || blockers.has('lore') || blockers.has('pause'))
}
watch(settingsOpen, v => v ? block('settings') : unblock('settings'))
const overlayOpen = computed(() => ['pause', 'settings', 'codex', 'controls', 'worlds'].some(k => blockers.has(k)))
watch(overlayOpen, f => { if (!story.value && lore.value) { if (f) voice.pause(); else voice.resume() } })
watch(codexOpen, v => v ? block('codex') : unblock('codex'))
watch(controlsOpen, v => v ? block('controls') : unblock('controls'))
watch(worldsOpen, v => v ? block('worlds') : unblock('worlds'))

// ---------------------------------------------------------- story helpers
const lines = (arr) => arr.map(l => ({ s: rt(l.s), t: rt(l.t) }))
const worldLines = (i, key) => lines(tm('worlds')[i][key])
function playStory (ls) {
  return new Promise(resolve => {
    block('story')
    storyResolve = resolve
    story.value = ls
  })
}
function onLine (s) { speaker = s; if (blockers.has('story')) sync() }
function fly (kind) {
  const id = ++flyId
  flyers.value.push({ id, kind, color: WORLD_COLORS[store.hud.world] })
  setTimeout(() => { flyers.value = flyers.value.filter(f => f.id !== id) }, 1000)
}
function talk () {
  const id = nearNpc.value
  if (!id || story.value) return
  audio.sfx('greet')
  const idx = store.hud.world
  const key = idx === WORLD_COUNT - 1 && id === 'lira' ? 'complete' : 'intro'
  playStory(worldLines(idx, key))
}
function storyDone () {
  story.value = null
  unblock('story')
  const r = storyResolve; storyResolve = null
  r?.()
}

let toastId = 0
function toast (text, ms = 4200) {
  const id = ++toastId
  toasts.value.push({ id, text })
  if (toasts.value.length > 3) toasts.value.shift()
  setTimeout(() => { toasts.value = toasts.value.filter(x => x.id !== id) }, ms)
}

// ---------------------------------------------------------- world flow
async function beginWorld (index) {
  const hud = store.hud
  hud.world = index; hud.phase = 'mission'; hud.resonanceActive = false; hud.resonance = 0
  if (index === 0 && !store.progress.prologueSeen) {
    await playStory(lines(tm('prologue')))
    store.progress.prologueSeen = true; store.save()
  }
  if (!alive) return
  const w = tm('worlds')[index]
  title.value = { roman: roman[index], name: rt(w.name), subtitle: rt(w.subtitle) }
  await sleep(3300)
  title.value = null
  if (!alive) return
  if (!store.progress.introSeen.includes(index)) {
    await playStory(worldLines(index, 'intro'))
    store.markIntro(index)
    ;(WORLDS[index].npcs || []).filter(n => n.leaveAfterIntro).forEach(n => game?.npcLeave(n.id))
  }
}

function startWorld (index) {
  store.enterWorld(index)
  game.loadWorld(index, { loreTaken: store.progress.lore[index] || [], introSeen: store.progress.introSeen.includes(index) })
  if (String(route.params.world) !== String(index)) router.replace({ name: 'play', params: { world: index } })
  sync()
  beginWorld(index)
}

function wire () {
  game.on('progress', ({ count, total }) => {
    const prev = store.hud.count
    store.hud.count = count; store.hud.total = total
    if (count > prev) fly('goal')
  })
  game.on('npcNear', ({ id }) => { nearNpc.value = id })
  game.on('missionComplete', async ({ index }) => {
    store.hud.phase = 'seek'
    title.value = { roman: '✦', name: t('hud.mended'), subtitle: rt(tm('worlds')[index].name) }
    await sleep(2300)
    title.value = null
    await sleep(500)
    if (!alive) return
    await playStory(worldLines(index, 'complete'))
    toast(t('toast.portalAwake'))
    store.hud.resonanceActive = true
  })
  game.on('resonance', ({ value, active }) => {
    store.hud.resonance = value
    if (store.hud.phase === 'seek') store.hud.resonanceActive = active
  })
  game.on('portalRevealed', () => {
    store.hud.phase = 'revealed'; store.hud.resonanceActive = false
    toast(t('toast.portalFound'))
  })
  game.on('portalEntering', () => { store.hud.phase = 'entering'; warp.value = true })
  game.on('portalEnter', async ({ index }) => {
    store.completeWorld(index)
    if (index === WORLD_COUNT - 1) {
      await sleep(900)
      warp.value = false
      audio.playTheme('ending')
      await playStory(lines(tm('ending')))
      ending.value = true
      block('ending')
      return
    }
    await sleep(500)
    startWorld(index + 1)
    await sleep(700)
    warp.value = false
  })
  game.on('lore', ({ world, index }) => {
    store.addLore(world, index)
    fly('lore')
    const l = tm('worlds')[world].lore[index]
    lore.value = { title: rt(l.title), text: rt(l.text) }
    block('lore')
    voice.speak(lore.value.title + '. ' + lore.value.text, 'narrator', locale.value)
  })
  game.on('toast', ({ key }) => toast(t(key)))
  game.on('caught', () => {
    flash.value = true; setTimeout(() => { flash.value = false }, 450)
    toast(t('toast.caught'), 2600)
  })
  game.on('echo', ({ index }) => toast(rt(tm('echoes')[index]), 5200))
}

function closeLore () { voice.stop(); lore.value = null; unblock('lore') }
function openPause () {
  if (ending.value || paused.value) return
  audio.sfx('click')
  paused.value = true
  block('pause')
  voice.pause()
  setTimeout(() => { if (paused.value) audio.suspendAll() }, 120) // let the click finish, then silence everything
}
function closePause () {
  if (!paused.value) return
  audio.resumeAll()
  paused.value = false
  unblock('pause')
  if (!storyFrozen.value) voice.resume()
  audio.sfx('click')
}
function togglePause () { if (paused.value) closePause(); else openPause() }
function openSettings () { audio.sfx('click'); settingsOpen.value = true }
function openCodex () { audio.sfx('click'); codexOpen.value = true }
function openControls () { audio.sfx('click'); controlsOpen.value = true }
function unstuck () { game.returnToSafety(); closePause() }
function restartWorld () {
  $q.dialog({ message: t('pause.restartConfirm'), cancel: t('menu.cancel'), ok: { label: t('pause.restart'), color: 'primary', flat: true }, dark: true })
    .onOk(() => { closePause(); startWorld(store.hud.world) })
}
function pickWorld (i) {
  worldsOpen.value = false
  ending.value = false
  unblock('ending')
  startWorld(i)
}
function toMenu () { audio.sfx('click'); router.push('/') }

function onKey (e) {
  if (e.code === 'KeyE' && nearNpc.value && !story.value && !blockers.size) { talk(); return }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (lore.value && !paused.value) { closeLore(); return }
    if (settingsOpen.value || codexOpen.value || controlsOpen.value) return
    if (paused.value) closePause(); else openPause()
  }
}

// settings → engine
watch(() => store.settings.quality, q => game?.setQuality(q))
watch(() => store.settings.guide, g => game?.setGuide(g))
watch(() => store.settings.sensitivity, s => game?.setSensitivity(s))

let timeTimer = null
const unlockAudio = () => { audio.init(); audio.setVolumes(store.settings) }

onMounted(() => {
  alive = true
  unlockAudio()
  window.addEventListener('pointerdown', unlockAudio, { once: true })
  window.addEventListener('keydown', onKey)
  game = markRaw(new Game(canvas.value, { audio, quality: store.settings.quality, guide: store.settings.guide, sensitivity: store.settings.sensitivity }))
  gameRef.value = game
  wire()
  ready.value = true
  const want = Number(route.params.world)
  const index = Number.isInteger(want) && want >= 0 && want <= store.progress.unlocked ? want : store.progress.current
  startWorld(Math.min(index, WORLD_COUNT - 1))
  timeTimer = setInterval(() => { if (game && !game.paused) store.tick(1) }, 1000)
  canvas.value.focus()
})

onBeforeUnmount(() => {
  alive = false
  clearInterval(timeTimer)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', unlockAudio)
  voice.stop()
  game?.dispose()
  game = null
  store.save()
})
</script>

<style scoped lang="scss">
.play { position: fixed; inset: 0; background: #0d0820; overflow: hidden; }
.view { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; touch-action: none; cursor: grab; }
.view:active { cursor: grabbing; }

.title-card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; z-index: 20; text-align: center; padding: 0 16px;
  background: radial-gradient(ellipse at center, rgba(10, 5, 30, .35), transparent 65%);
  .roman { font-size: 22px; letter-spacing: .5em; color: var(--gold); font-weight: 600; }
  h1 { font-size: clamp(44px, 8vw, 92px); font-weight: 700; margin: 4px 0 0; line-height: 1; filter: drop-shadow(0 4px 30px rgba(0,0,0,.5)); }
  .sub { font-size: clamp(20px, 3vw, 30px); font-style: italic; color: var(--ink); text-shadow: 0 2px 20px rgba(0,0,0,.7); margin-top: 8px; } }
.title-enter-active { transition: opacity 1.2s ease, transform 1.6s cubic-bezier(.2,.8,.2,1), filter 1.4s; }
.title-leave-active { transition: opacity 1s ease, transform 1s ease, filter 1s; }
.title-enter-from { opacity: 0; transform: scale(1.08); filter: blur(8px); }
.title-leave-to { opacity: 0; transform: scale(.97); filter: blur(6px); }

.toasts { position: absolute; top: 96px; left: 50%; transform: translateX(-50%); z-index: 30; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; width: min(560px, 92vw); }
.toast { padding: 10px 18px; font-weight: 700; font-size: 14.5px; text-align: center; border-radius: 999px; }
@media (max-width: 700px) { .toasts { top: auto; bottom: 240px; } .toast { border-radius: 16px; font-size: 13.5px; } }
.toast-enter-active, .toast-leave-active { transition: all .45s cubic-bezier(.2,.9,.3,1.3); }
.toast-enter-from { opacity: 0; transform: translateY(-12px) scale(.95); }
.toast-leave-to { opacity: 0; transform: scale(.95); }

.flash { position: absolute; inset: 0; pointer-events: none; z-index: 40; opacity: 0; transition: opacity .4s; background: radial-gradient(ellipse at center, transparent 30%, rgba(255, 60, 90, .55)); &.on { opacity: 1; transition: opacity .05s; } }
.warp { position: absolute; inset: 0; pointer-events: none; z-index: 45; opacity: 0; transition: opacity 1.3s ease;
  background: radial-gradient(circle at center, #fff 0%, var(--w2) 35%, var(--w1) 65%, #140c2e 100%); overflow: hidden;
  &.on { opacity: 1; pointer-events: auto; }
  .spin { position: absolute; inset: -50%; background: repeating-conic-gradient(from 0deg, rgba(255,255,255,.18) 0deg 6deg, transparent 6deg 18deg); animation: spin 3s linear infinite; mix-blend-mode: overlay; } }
@keyframes spin { to { transform: rotate(360deg); } }

.talk { position: absolute; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 25; white-space: nowrap;
  kbd { font: 800 11px var(--sans); background: rgba(42, 20, 64, .25); border-radius: 6px; padding: 2px 7px; margin-left: 4px; } }
@media (pointer: coarse) { .talk { bottom: 150px; } }
.flyer { position: absolute; left: 50%; top: 56%; z-index: 35; pointer-events: none; font-size: 30px; color: var(--fc);
  filter: drop-shadow(0 0 10px var(--fc)) drop-shadow(0 0 22px var(--fc)); animation: fly-goal .95s cubic-bezier(.5, 0, .3, 1) forwards;
  &.lore { color: #fff; animation-name: fly-lore; } }
@keyframes fly-goal {
  0% { transform: translate(-50%, -50%) scale(.3); opacity: 0; }
  20% { transform: translate(-50%, -110%) scale(1.5); opacity: 1; }
  100% { transform: translate(calc(-50vw + 40px), calc(-56vh + 92px)) scale(.45); opacity: .9; } }
@keyframes fly-lore {
  0% { transform: translate(-50%, -50%) scale(.3); opacity: 0; }
  20% { transform: translate(-50%, -110%) scale(1.5); opacity: 1; }
  100% { transform: translate(calc(50vw - 100px), calc(-56vh + 36px)) scale(.45); opacity: .9; } }

.pause-wrap { z-index: 3050 !important; }
.lore-wrap, .pause-wrap { position: absolute; inset: 0; z-index: 2000; display: grid; place-items: center; background: rgba(8, 4, 24, .5); backdrop-filter: blur(4px); padding: 16px; }
.lore { width: min(520px, 94vw); padding: 24px 26px 20px; text-align: center; border-color: rgba(255, 230, 190, .45);
  background: linear-gradient(160deg, rgba(60, 36, 110, .8), rgba(24, 14, 54, .9));
  .lk { color: var(--gold); font-weight: 800; font-size: 12px; text-transform: uppercase; letter-spacing: .16em; }
  h3 { margin: 8px 0 10px; font-size: 32px; font-weight: 700; line-height: 1.1; }
  p { font-size: 16.5px; line-height: 1.65; margin-bottom: 18px; } }
.pause { width: min(360px, 92vw); padding: 24px; display: flex; flex-direction: column; gap: 10px;
  h2 { margin: 0 0 8px; text-align: center; font-size: 38px; font-weight: 700; }
  .g-btn { justify-content: flex-start; } }
</style>
