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

      <div class="group">
        <div class="row-item">
          <div>
            <div class="gt"><q-icon name="record_voice_over" /> {{ t('settings.voices') }}</div>
            <div class="hint">{{ voiceHint }}</div>
          </div>
          <q-toggle :model-value="store.settings.voiceOn" color="accent" @update:model-value="setVoiceOn" />
        </div>
        <template v-if="store.settings.voiceOn">
          <div class="row-item col">
            <span>{{ t('settings.voiceType') }}</span>
            <div class="seg">
              <button v-for="m in ['speech', 'babble']" :key="m" :class="{ on: store.settings.voiceMode === m }" @click="setVoiceMode(m)">
                <q-icon :name="m === 'speech' ? 'graphic_eq' : 'auto_awesome'" /> {{ t('settings.voice_' + m) }}
              </button>
            </div>
          </div>
          <div class="row-item col">
            <span>{{ t('settings.voiceVol') }}</span>
            <q-slider :model-value="store.settings.voiceVol" :min="0" :max="1" :step="0.05" color="accent" @update:model-value="v => store.setSetting('voiceVol', v)" />
          </div>
          <div class="row-item col">
            <span>{{ t('settings.voiceRate') }} <small class="val">× {{ store.settings.voiceRate.toFixed(2) }}</small></span>
            <q-slider :model-value="store.settings.voiceRate" :min="0.6" :max="1.5" :step="0.05" color="accent" @update:model-value="v => store.setSetting('voiceRate', v)" />
          </div>
          <div class="row-item col">
            <span>{{ t('settings.voiceCast') }}</span>
            <div class="cast">
              <div v-for="c in cast" :key="c.id" class="actor" :style="{ '--ac': c.color }">
                <span class="dot"><q-icon :name="c.icon" /></span>
                <span class="an">{{ c.name }}</span>
                <q-select v-if="useSpeech && voiceOpts.length" class="vsel" dense dark options-dense borderless emit-value map-options
                  :options="[{ label: t('settings.voiceAuto'), value: '' }, ...voiceOpts]"
                  :model-value="store.settings.voiceMap[c.id] || ''" @update:model-value="v => setActorVoice(c.id, v)" />
                <button class="play" :aria-label="t('settings.voiceTry')" @click="tryVoice(c.id)"><q-icon name="play_arrow" /></button>
              </div>
            </div>
          </div>
        </template>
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
import { computed, ref, watch } from 'vue'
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
const CAST = [
  { id: 'narrator', icon: 'auto_stories', color: '#ffe7b0' },
  { id: 'lira', icon: 'auto_awesome', color: '#ff9ad5' },
  { id: 'amaro', icon: 'history_edu', color: '#ffcf6a' },
  { id: 'ondo', icon: 'flare', color: '#7ff3dc' },
  { id: 'kai', icon: 'notifications_active', color: '#ffb0c8' },
  { id: 'ysel', icon: 'park', color: '#7affc8' },
  { id: 'tamsin', icon: 'water_drop', color: '#7ad0ff' }
]
void PROFILES
const cast = computed(() => CAST.map(c => ({ ...c, name: t('speakersShort.' + c.id) })))
const voiceOpts = ref([])
const refreshVoices = () => { voiceOpts.value = voice.options(locale.value) }
watch([open, locale], () => { if (open.value) refreshVoices() }, { immediate: true })
if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
const useSpeech = computed(() => store.settings.voiceMode === 'speech' && voice.canSpeak(locale.value))
const voiceHint = computed(() => {
  if (!store.settings.voiceOn) return t('settings.voiceHintOff')
  if (store.settings.voiceMode === 'babble') return t('settings.voiceHintBabble')
  return useSpeech.value ? t('settings.voiceHintSpeech') : t('settings.voiceHintNoSpeech')
})
function setVoiceOn (on) {
  audio.sfx('click')
  store.setSetting('voiceOn', on)
  voice.configure(store.settings)
  if (on) tryVoice('lira')
}
function setVoiceMode (m) {
  audio.sfx('click')
  store.setSetting('voiceMode', m)
  voice.configure(store.settings)
  tryVoice('lira')
}
function setActorVoice (id, v) {
  store.setSetting('voiceMap', { ...store.settings.voiceMap, [id]: v || undefined })
  voice.configure(store.settings)
  tryVoice(id)
}
function tryVoice (id) {
  voice.configure(store.settings)
  voice.preview(id, t('settings.voiceSample'), locale.value)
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
.group { margin: 6px 0; padding: 0 12px; border-radius: 16px; background: rgba(122, 255, 200, .05); border: 1px solid rgba(122, 255, 200, .14);
  .row-item:last-child { border-bottom: 0; } }
.gt { display: flex; align-items: center; gap: 8px; .q-icon { color: var(--teal); font-size: 20px; } }
.val { color: var(--ink-dim); font-weight: 700; margin-left: 6px; }
.seg button .q-icon { font-size: 16px; margin-right: 2px; }
.cast { display: grid; gap: 6px; margin-top: 6px; }
.actor { display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 8px; border-radius: 12px; background: rgba(255, 255, 255, .04);
  .dot { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; flex: none; color: #1a0c30; font-size: 16px;
    background: radial-gradient(circle at 35% 30%, #fff, var(--ac) 65%); }
  .an { font-weight: 700; font-size: 14px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vsel { flex: 1.4; min-width: 0; font-size: 12.5px; :deep(.q-field__native) { color: var(--ink-dim); } }
  .play { width: 36px; height: 36px; border-radius: 50%; border: 0; cursor: pointer; flex: none; display: grid; place-items: center; font-size: 20px; color: #2a1440;
    background: linear-gradient(135deg, #7affc8, #9ad8ff); transition: transform .15s; &:hover { transform: scale(1.08); } } }
.hint { font-size: 12px; color: var(--ink-dim); font-weight: 400; margin-top: 2px; }
.seg { display: flex; gap: 6px; margin-top: 6px;
  button { flex: 1; border: 1px solid var(--edge); background: transparent; color: var(--ink-dim); border-radius: 12px; padding: 9px 6px; font: 700 13px var(--sans); cursor: pointer; transition: all .2s;
    &.on { background: linear-gradient(135deg, rgba(255,207,106,.35), rgba(255,143,200,.3)); color: var(--ink); border-color: rgba(255,220,160,.7); } } }
.foot { display: flex; justify-content: space-between; }
.danger { color: #ff9aa8; border-color: rgba(255, 120, 140, .35); }
</style>
