<template>
  <q-dialog v-model="open" transition-show="scale" transition-hide="fade">
    <div class="panel glass dlg">
      <div class="head dlg-head">
        <h2 class="serif">{{ t('settings.title') }}</h2>
        <button class="icon-btn" :aria-label="t('settings.close')" @click="open = false"><q-icon name="close" /></button>
      </div>
      <div class="dlg-body">

      <div class="row-item">
        <span>{{ t('settings.language') }}</span>
        <LangSwitch />
      </div>

      <div v-for="k in ['master', 'music', 'sfx']" :key="k" class="row-item col">
        <span>{{ t('settings.' + k) }}</span>
        <q-slider :model-value="store.settings[k]" :min="0" :max="1" :step="0.05" color="primary" @update:model-value="v => setVol(k, v)" />
      </div>

      <div class="row-item col">
        <span>{{ t('settings.voices') }}</span>
        <div class="seg">
          <button v-for="v in ['off', 'babble', 'speech']" :key="v" :class="{ on: store.settings.voice === v }" @click="setVoice(v)">{{ t('settings.voice_' + v) }}</button>
        </div>
        <div class="hint">{{ voiceHint }}</div>
      </div>

      <div class="row-item col">
        <span>{{ t('settings.quality') }}</span>
        <div class="seg">
          <button v-for="q in ['low', 'medium', 'high']" :key="q" :class="{ on: store.settings.quality === q }" @click="setQ(q)">{{ t('settings.' + q) }}</button>
        </div>
      </div>

      <div class="row-item col">
        <span>{{ t('settings.sensitivity') }}</span>
        <q-slider :model-value="store.settings.sensitivity" :min="0.4" :max="2" :step="0.1" color="secondary" @update:model-value="v => store.setSetting('sensitivity', v)" />
      </div>

      <div class="row-item">
        <div>
          <div>{{ t('settings.guide') }}</div>
          <div class="hint">{{ t('settings.guideHint') }}</div>
        </div>
        <q-toggle :model-value="store.settings.guide" color="accent" @update:model-value="v => store.setSetting('guide', v)" />
      </div>

      </div>
      <div class="foot dlg-foot">
        <button v-if="!inGame" class="g-btn ghost small danger" @click="askReset">{{ t('settings.reset') }}</button>
        <span v-else />
        <button class="g-btn primary small" @click="open = false">{{ t('settings.close') }}</button>
      </div>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useGameStore } from '@/stores/game'
import { audio } from '@/game/audio/AudioEngine'
import LangSwitch from './LangSwitch.vue'
import { voice, PROFILES } from '@/game/audio/Voice'

const props = defineProps({ modelValue: Boolean, inGame: Boolean })
const emit = defineEmits(['update:modelValue'])
const open = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
const { t, locale } = useI18n()
const $q = useQuasar()
const store = useGameStore()

function setVol (k, v) {
  store.setSetting(k, v)
  audio.setVolumes({ [k]: v })
  if (k === 'sfx') audio.sfx('click')
}
const voiceHint = computed(() => {
  const v = store.settings.voice
  if (v === 'off') return t('settings.voiceHintOff')
  if (v === 'babble') return t('settings.voiceHintBabble')
  return voice.canSpeak(locale.value) ? t('settings.voiceHintSpeech') : t('settings.voiceHintNoSpeech')
})
function setVoice (v) {
  audio.sfx('click')
  store.setSetting('voice', v)
  voice.setMode(v)
  // a little sample so you can hear the choice
  if (v === 'speech' && voice.canSpeak(locale.value)) voice.speak(t('settings.voiceSample'), 'lira', locale.value)
  else if (v !== 'off') { const p = PROFILES.lira; [...'лирааа'].forEach((c, i) => setTimeout(() => audio.babble(p.babble, c), i * 90)) }
}
function setQ (q) { audio.sfx('click'); store.setSetting('quality', q) }
function askReset () {
  $q.dialog({ title: t('settings.reset'), message: t('settings.resetConfirm'), cancel: t('menu.cancel'), ok: { label: t('menu.confirm'), color: 'negative', flat: true }, dark: true })
    .onOk(() => { store.resetAll(); open.value = false })
}
</script>

<style scoped lang="scss">
.panel { width: min(480px, 94vw); }
.head { display: flex; justify-content: space-between; align-items: center;
  h2 { margin: 0; font-size: 34px; font-weight: 700; line-height: 1; } }
.row-item { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,.07); font-weight: 600;
  &.col { flex-direction: column; align-items: stretch; gap: 4px; } }
.hint { font-size: 12px; color: var(--ink-dim); font-weight: 400; margin-top: 2px; }
.seg { display: flex; gap: 6px; margin-top: 6px;
  button { flex: 1; border: 1px solid var(--edge); background: transparent; color: var(--ink-dim); border-radius: 12px; padding: 9px 6px; font: 700 13px var(--sans); cursor: pointer; transition: all .2s;
    &.on { background: linear-gradient(135deg, rgba(255,207,106,.35), rgba(255,143,200,.3)); color: var(--ink); border-color: rgba(255,220,160,.7); } } }
.foot { display: flex; justify-content: space-between; }
.danger { color: #ff9aa8; border-color: rgba(255, 120, 140, .35); }
</style>
