<template>
  <div class="menu" @pointerdown="wake">
    <canvas ref="canvas" class="bg" />
    <div class="vignette" />

    <!-- обратно към Game Book Hub – горе вляво (вдясно са бутоните на играта) -->
    <gbh-hub-link floating corner="tl" to="games" @pointerdown.stop></gbh-hub-link>
    <div class="top">
      <button class="icon-btn" :aria-label="t('controls.title')" @click.stop="open('controls')"><q-icon name="sports_esports" /></button>
      <button class="icon-btn" :aria-label="t(muted ? 'hud.unmute' : 'hud.mute')" :title="t(muted ? 'hud.unmute' : 'hud.mute')" @click.stop="wake(); toggleMute()"><q-icon :name="muted ? 'volume_off' : 'volume_up'" /></button>
      <button class="icon-btn" :aria-label="t('menu.settings')" :title="t('menu.settings')" @click.stop="open('settings')"><q-icon name="tune" /></button>
      <LangSwitch />
    </div>

    <div class="center">
      <div class="eyebrow">{{ locale === 'bg' ? 'The Gateway' : 'Порталът' }}</div>
      <h1 class="serif shimmer-text">{{ t('title') }}</h1>
      <p class="tagline serif">{{ t('tagline') }}</p>

      <div class="buttons">
        <button v-if="store.hasSave" class="g-btn primary big" @click="cont" @mouseenter="hover">
          <q-icon name="play_arrow" /> {{ t('menu.continue') }}
          <span class="where">· {{ currentName }}</span>
        </button>
        <button class="g-btn" :class="{ 'primary big': !store.hasSave }" @click="newGame" @mouseenter="hover"><q-icon name="auto_awesome" /> {{ t('menu.newGame') }}</button>
        <div class="row-btns">
          <button class="g-btn" @click="open('worlds')" @mouseenter="hover"><q-icon name="public" /> {{ t('menu.worlds') }}</button>
          <button class="g-btn" @click="open('codex')" @mouseenter="hover"><q-icon name="auto_stories" /> {{ t('menu.codex') }}</button>
        </div>
      </div>
    </div>

    <button class="credit" @click.stop="open('info')"><q-icon name="info" size="14px" /> {{ t('menu.about') }}</button>

    <SettingsDialog v-model="dlg.settings" />
    <CodexDialog v-model="dlg.codex" />
    <WorldsDialog v-model="dlg.worlds" @pick="play" />
    <InfoDialog v-model="dlg.info" />
    <ControlsDialog v-model="dlg.controls" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useGameStore } from '@/stores/game'
import { MenuScene } from '@/game/MenuScene'
import { audio } from '@/game/audio/AudioEngine'
import LangSwitch from '@/components/LangSwitch.vue'
import { useMute } from '@/composables/useMute'
import SettingsDialog from '@/components/SettingsDialog.vue'
import CodexDialog from '@/components/CodexDialog.vue'
import WorldsDialog from '@/components/WorldsDialog.vue'
import InfoDialog from '@/components/InfoDialog.vue'
import ControlsDialog from '@/components/ControlsDialog.vue'

const { t, tm, rt, locale } = useI18n()
const $q = useQuasar()
const router = useRouter()
const store = useGameStore()
const canvas = ref(null)
const dlg = reactive({ settings: false, codex: false, worlds: false, info: false, controls: false })
const { muted, toggle: toggleMute } = useMute()
let scene = null

const currentName = computed(() => rt(tm('worlds')[store.progress.current].name))

function wake () {
  audio.init()
  audio.setVolumes(store.settings)
  audio.playTheme('menu')
  audio.setAmbience('weave')
}
function hover () { audio.sfx('hover') }
function open (k) { wake(); audio.sfx('click'); dlg[k] = true }
function play (i) { wake(); audio.sfx('click'); router.push({ name: 'play', params: { world: i } }) }
function cont () { play(store.progress.current) }
function newGame () {
  wake(); audio.sfx('click')
  if (!store.hasSave) { store.startNew(); play(0); return }
  $q.dialog({ message: t('menu.confirmNew'), cancel: t('menu.cancel'), ok: { label: t('menu.confirm'), color: 'primary', flat: true }, dark: true })
    .onOk(() => { store.startNew(); play(0) })
}

onMounted(() => {
  const light = store.settings.quality === 'low'
  scene = new MenuScene(canvas.value, { light })
  if (audio.ctx) wake()
})
onBeforeUnmount(() => { scene?.dispose(); scene = null })
</script>

<style scoped lang="scss">
.menu { position: fixed; inset: 0; overflow: hidden; background: #0d0820; }
.bg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 45%, transparent 35%, rgba(8, 4, 24, .75) 100%), linear-gradient(to bottom, transparent 55%, rgba(8, 4, 24, .7)); }
.top { position: absolute; top: calc(16px + env(safe-area-inset-top)); right: 16px; display: flex; gap: 10px; align-items: center; z-index: 5; }
.center { position: absolute; left: 0; right: 0; bottom: max(7vh, 40px); display: flex; flex-direction: column; align-items: center; text-align: center; padding: 0 16px; z-index: 4; }
.eyebrow { font-weight: 800; letter-spacing: .42em; text-transform: uppercase; font-size: 12px; color: var(--gold); opacity: .85; }
h1 { font-size: clamp(56px, 11vw, 132px); line-height: .95; margin: 6px 0 6px; font-weight: 700; filter: drop-shadow(0 6px 40px rgba(255, 143, 200, .35)); }
.tagline { font-size: clamp(17px, 2.2vw, 23px); font-style: italic; max-width: 620px; margin: 0 0 26px; color: var(--ink); text-shadow: 0 2px 16px rgba(0,0,0,.6); }
.buttons { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.big { font-size: 17px; padding: 15px 34px; }
.where { opacity: .75; font-weight: 600; }
.row-btns { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.credit { position: absolute; bottom: calc(10px + env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 5px; font: 700 12px var(--sans); color: var(--ink-dim); background: none; border: 0; cursor: pointer; z-index: 4; padding: 6px 12px; border-radius: 999px; transition: color .2s, background .2s;
  &:hover { color: var(--ink); background: rgba(255, 255, 255, .08); } }
@media (max-height: 560px) { .tagline { display: none; } h1 { font-size: 54px; } .center { bottom: 26px; } }
</style>
