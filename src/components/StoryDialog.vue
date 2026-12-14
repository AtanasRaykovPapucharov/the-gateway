<template>
  <Transition name="fade">
    <div v-if="lines && lines.length" class="story" @pointerdown.self="advance">
      <div class="veil" @pointerdown="advance" />
      <Transition name="rise" mode="out-in">
        <div :key="idx" class="card glass" :class="{ narrator: isNarrator }" :style="{ '--sc': color }" @pointerdown="advance">
          <div v-if="!isNarrator" class="who">
            <div class="avatar"><q-icon :name="icon" /></div>
            <div class="name serif">{{ speakerName }}</div>
          </div>
          <p class="text" :class="{ serif: isNarrator }">{{ shown }}<span v-if="typing" class="caret">▍</span></p>
          <div class="foot">
            <div class="dots"><span v-for="(l, i) in lines" :key="i" :class="{ on: i === idx, past: i < idx }" /></div>
            <div class="btns">
              <button class="voice-btn" :class="{ on: store.settings.voiceOn }" :aria-pressed="store.settings.voiceOn" :title="store.settings.voiceOn ? t('dialog.voiceOff') : t('dialog.voiceOn')" @pointerdown.stop @click.stop="toggleVoice">
                <q-icon :name="store.settings.voiceOn ? 'record_voice_over' : 'voice_over_off'" />
                <span>{{ store.settings.voiceOn ? t('dialog.voiceOnLabel') : t('dialog.voiceOffLabel') }}</span>
              </button>
              <button class="g-btn ghost small" @pointerdown.stop @click.stop="finish">{{ t('dialog.skip') }}</button>
              <button class="g-btn primary small" @pointerdown.stop @click.stop="advance">{{ idx < lines.length - 1 || typing ? t('dialog.next') : t('dialog.close') }} <q-icon name="arrow_forward" /></button>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { audio } from '@/game/audio/AudioEngine'
import { voice } from '@/game/audio/Voice'
import { useGameStore } from '@/stores/game'

const props = defineProps({ lines: { type: Array, default: null }, frozen: Boolean })
const emit = defineEmits(['done', 'line'])
const { t, locale } = useI18n()
const store = useGameStore()

const SPEAKERS = {
  narrator: { icon: 'auto_stories', color: '#ffe7b0' },
  amaro: { icon: 'history_edu', color: '#ffcf6a' },
  lira: { icon: 'auto_awesome', color: '#ff9ad5' },
  ondo: { icon: 'flare', color: '#7ff3dc' },
  kai: { icon: 'notifications_active', color: '#ffb0c8' },
  ysel: { icon: 'park', color: '#7affc8' },
  tamsin: { icon: 'water_drop', color: '#7ad0ff' }
}

const idx = ref(0)
const chars = ref(0)
let timer = null
const cur = computed(() => props.lines?.[idx.value] || { s: 'narrator', t: '' })
const isNarrator = computed(() => cur.value.s === 'narrator')
const speakerName = computed(() => t('speakers.' + cur.value.s))
const icon = computed(() => SPEAKERS[cur.value.s]?.icon || 'person')
const color = computed(() => SPEAKERS[cur.value.s]?.color || '#fff')
const shown = computed(() => cur.value.t.slice(0, chars.value))
const typing = computed(() => chars.value < cur.value.t.length)

let letters = 0
let spoken = false
let babble = false
/** a new line starts: reset the typewriter and (if on) speak it */
function startTyping () {
  clearInterval(timer)
  chars.value = 0
  letters = 0
  spoken = voice.speak(cur.value.t, cur.value.s, locale.value)
  babble = !spoken && voice.babbling(locale.value)
  if (props.frozen) voice.pause()
  else runTyping()
}
/** (re)start the typewriter from where it is — also used after a pause */
function runTyping () {
  clearInterval(timer)
  if (chars.value >= cur.value.t.length) return
  const speaker = cur.value.s
  timer = setInterval(() => {
    const from = chars.value
    chars.value = Math.min(cur.value.t.length, chars.value + 2)
    for (let i = from; i < chars.value; i++) {
      const ch = cur.value.t[i]
      if (babble && '.!?…'.includes(ch) && cur.value.t[i - 1] && !'.!?…'.includes(cur.value.t[i - 1])) { voice.cadence(speaker, ch === '…' ? '.' : ch); letters = 0; continue }
      if (!/[\p{L}]/u.test(ch)) continue
      letters++
      if (babble && letters % 4 === 1) voice.blip(speaker, ch)
    }
    if (chars.value >= cur.value.t.length) clearInterval(timer)
  }, 28 / Math.max(0.5, voice.rate))
}

// everything stops while the game is paused (or a settings / codex window is open)
watch(() => props.frozen, (f) => {
  if (!props.lines) return
  if (f) { clearInterval(timer); voice.pause() } else { voice.resume(); runTyping() }
})

function toggleVoice () {
  const on = !store.settings.voiceOn
  store.setSetting('voiceOn', on)
  voice.configure(store.settings)
  audio.sfx('click')
  if (on) {
    // read the current line aloud right away
    spoken = voice.speak(cur.value.t, cur.value.s, locale.value)
    babble = !spoken && voice.babbling(locale.value)
  } else { spoken = false; babble = false }
}

function advance () {
  if (!props.lines || props.frozen) return
  if (typing.value) { chars.value = cur.value.t.length; clearInterval(timer); return }
  audio.sfx('click')
  if (idx.value < props.lines.length - 1) { idx.value++; startTyping() } else finish()
}
function finish () { if (props.frozen) return; clearInterval(timer); voice.stop(); emit('done') }

watch(() => props.lines, (l) => { if (l && l.length) { idx.value = 0; audio.sfx('open'); startTyping() } }, { immediate: true })
watch(() => props.lines && cur.value.s, (s) => { if (s) emit('line', s) }, { immediate: true })

function onKey (e) {
  if (!props.lines || props.frozen) return
  if (['Space', 'Enter', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); advance() }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => { window.removeEventListener('keydown', onKey, true); clearInterval(timer); voice.stop() })
</script>

<style scoped lang="scss">
.story { position: fixed; inset: 0; z-index: 3000; display: flex; align-items: flex-end; justify-content: center; padding: 0 12px calc(26px + env(safe-area-inset-bottom)); }
.veil { position: absolute; inset: 0; background: linear-gradient(to top, rgba(8, 4, 24, .78) 0%, rgba(8, 4, 24, .25) 50%, rgba(8, 4, 24, .1) 100%); }
.card { position: relative; width: min(780px, 100%); padding: 20px 24px 16px; border-color: color-mix(in srgb, var(--sc) 45%, transparent); cursor: pointer;
  box-shadow: 0 0 60px color-mix(in srgb, var(--sc) 18%, transparent), 0 20px 60px rgba(5,2,20,.5); }
.card.narrator { text-align: center; background: rgba(16, 9, 40, .55);
  .text { font-size: clamp(20px, 2.6vw, 25px); font-style: italic; font-weight: 500; line-height: 1.5; } }
.who { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.avatar { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; font-size: 22px; color: #1a0c30;
  background: radial-gradient(circle at 35% 30%, #fff, var(--sc) 60%, color-mix(in srgb, var(--sc) 60%, #000) 100%);
  box-shadow: 0 0 22px color-mix(in srgb, var(--sc) 60%, transparent); }
.name { font-size: 22px; font-weight: 700; color: var(--sc); }
.text { margin: 0; font-size: clamp(15.5px, 1.9vw, 18px); line-height: 1.6; min-height: 3.2em; }
.caret { color: var(--sc); animation: blink .8s steps(2) infinite; margin-left: 1px; }
@keyframes blink { 50% { opacity: 0; } }
.foot { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; gap: 10px; flex-wrap: wrap; }
.dots { display: flex; gap: 6px; span { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,.22); transition: all .3s;
  &.past { background: rgba(255,255,255,.5); } &.on { background: var(--sc); width: 20px; border-radius: 4px; } } }
.btns { display: flex; gap: 8px; margin-left: auto; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.voice-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 6px 12px; border-radius: 999px; cursor: pointer;
  font: 700 12.5px var(--sans); color: var(--ink-dim); background: rgba(255, 255, 255, .06); border: 1px dashed rgba(255, 255, 255, .25); transition: all .2s;
  .q-icon { font-size: 18px; }
  &:hover { color: var(--ink); border-color: rgba(255, 220, 160, .6); }
  &.on { color: #2a1440; border: 1px solid transparent; background: linear-gradient(135deg, #7affc8, #9ad8ff); box-shadow: 0 0 16px rgba(122, 255, 200, .35); } }
@media (max-width: 520px) { .voice-btn span { display: none; } .voice-btn { padding: 6px 10px; } }
</style>
