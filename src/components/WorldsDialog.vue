<template>
  <q-dialog v-model="open" transition-show="scale" transition-hide="fade">
    <div class="panel glass dlg">
      <div class="head dlg-head">
        <h2 class="serif">{{ t('menu.worlds') }}</h2>
        <button class="icon-btn" :aria-label="t('dialog.close')" @click="open = false"><q-icon name="close" /></button>
      </div>
      <div class="dlg-body">
      <div class="grid">
        <button v-for="(w, i) in worlds" :key="i" class="card" :class="{ locked: i > store.progress.unlocked }"
          :style="{ background: grads[i] }" :disabled="i > store.progress.unlocked" @click="go(i)" @mouseenter="hover">
          <div class="num serif">{{ roman[i] }}</div>
          <div class="info">
            <div class="name serif">{{ i > store.progress.unlocked ? '· · ·' : w.name }}</div>
            <div class="sub">{{ i > store.progress.unlocked ? t('menu.locked') : w.subtitle }}</div>
          </div>
          <div class="badge">
            <q-icon v-if="i > store.progress.unlocked" name="lock" />
            <template v-else-if="store.progress.completed.includes(i)"><q-icon name="auto_awesome" /> {{ t('menu.completed') }}</template>
            <template v-else-if="store.progress.current === i"><q-icon name="place" /> {{ t('menu.current') }}</template>
          </div>
        </button>
      </div>
      </div>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGameStore } from '@/stores/game'
import { WORLD_GRADIENTS } from '@/game/worlds/colors'
import { audio } from '@/game/audio/AudioEngine'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue', 'pick'])
const open = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
const { t, tm, rt } = useI18n()
const store = useGameStore()
const grads = WORLD_GRADIENTS
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const worlds = computed(() => tm('worlds').map(w => ({ name: rt(w.name), subtitle: rt(w.subtitle) })))
function go (i) { audio.sfx('click'); emit('pick', i) }
function hover () { audio.sfx('hover') }
</script>

<style scoped lang="scss">
.panel { width: min(760px, 95vw); }
.dlg-body { padding-bottom: 22px; }
.head { display: flex; justify-content: space-between; align-items: center; h2 { margin: 0; font-size: 34px; font-weight: 700; } }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.card {
  position: relative; border: 1px solid rgba(255,255,255,.25); border-radius: 18px; min-height: 130px; padding: 14px; text-align: left; cursor: pointer;
  color: #fff; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; transition: transform .2s, box-shadow .2s, filter .2s;
  box-shadow: inset 0 -60px 60px -20px rgba(10, 5, 30, .65);
  &:hover:not(.locked) { transform: translateY(-3px) scale(1.02); box-shadow: inset 0 -60px 60px -20px rgba(10,5,30,.55), 0 14px 30px rgba(0,0,0,.35); }
  &.locked { filter: grayscale(.85) brightness(.45); cursor: default; }
  .num { font-size: 30px; font-weight: 700; opacity: .85; text-shadow: 0 2px 10px rgba(0,0,0,.35); }
  .name { font-size: 22px; font-weight: 700; line-height: 1.05; text-shadow: 0 2px 10px rgba(0,0,0,.5); }
  .sub { font-size: 12.5px; opacity: .9; margin-top: 2px; }
  .badge { position: absolute; top: 12px; right: 12px; font-size: 11.5px; font-weight: 800; background: rgba(10,5,30,.45); padding: 4px 9px; border-radius: 999px; display: flex; gap: 4px; align-items: center; &:empty { display: none; } }
}
</style>
