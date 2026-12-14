<template>
  <q-dialog v-model="open" transition-show="scale" transition-hide="fade">
    <div class="panel glass dlg">
      <div class="head dlg-head">
        <div class="badge"><q-icon name="sports_esports" /></div>
        <div>
          <h2 class="serif">{{ t('controls.title') }}</h2>
          <div class="sub">{{ t('controls.subtitle') }}</div>
        </div>
        <button class="icon-btn close" :aria-label="t('dialog.close')" @click="open = false"><q-icon name="close" /></button>
      </div>

      <div class="tabs" role="tablist">
        <button v-for="tb in tabs" :key="tb.id" role="tab" :aria-selected="tab === tb.id" :class="{ on: tab === tb.id }" @click="pick(tb.id)">
          <q-icon :name="tb.icon" /> <span>{{ t('controls.' + tb.id) }}</span>
        </button>
      </div>
      <div class="dlg-body">

      <Transition name="tabfade" mode="out-in">
        <!-- keyboard & mouse -->
        <div v-if="tab === 'keyboard'" key="kb" class="grid">
          <div class="card">
            <div class="keys wasd">
              <span class="k" style="grid-area: w">W</span><span class="k" style="grid-area: a">A</span><span class="k" style="grid-area: s">S</span><span class="k" style="grid-area: d">D</span>
            </div>
            <div class="or">{{ t('controls.or') }}</div>
            <div class="keys wasd arrows">
              <span class="k" style="grid-area: w">↑</span><span class="k" style="grid-area: a">←</span><span class="k" style="grid-area: s">↓</span><span class="k" style="grid-area: d">→</span>
            </div>
            <div class="label">{{ t('controls.move') }}</div>
          </div>
          <div class="card">
            <div class="keys"><span class="k wide">Shift</span><span class="plus">+</span><span class="k">W</span></div>
            <div class="label">{{ t('controls.run') }}</div>
          </div>
          <div class="card">
            <div class="keys"><span class="k space">Space</span></div>
            <div class="label">{{ t('controls.jump') }}</div>
          </div>
          <div class="card">
            <div class="keys"><span class="k gold">E</span></div>
            <div class="label">{{ t('controls.talk') }}</div>
          </div>
          <div class="card">
            <div class="keys"><span class="k">Enter</span><span class="plus">/</span><span class="k space small">Space</span></div>
            <div class="label">{{ t('controls.next') }}</div>
          </div>
          <div class="card">
            <div class="keys"><span class="k">Esc</span><span class="plus">/</span><span class="k">P</span></div>
            <div class="label">{{ t('controls.pause') }}</div>
          </div>
          <div class="card">
            <div class="mouse"><div class="btn l on" /><div class="btn r" /><div class="wheel" /><q-icon name="open_with" class="drag" /></div>
            <div class="label">{{ t('controls.look') }}</div>
          </div>
          <div class="card">
            <div class="mouse"><div class="btn l" /><div class="btn r" /><div class="wheel on" /><q-icon name="unfold_more" class="drag" /></div>
            <div class="label">{{ t('controls.zoom') }}</div>
          </div>
        </div>

        <!-- touch -->
        <div v-else-if="tab === 'touch'" key="tc" class="grid">
          <div class="card">
            <div class="joy"><div class="knob" /></div>
            <div class="label">{{ t('controls.touchMove') }}</div>
          </div>
          <div class="card">
            <div class="joy"><div class="knob run" /></div>
            <div class="label">{{ t('controls.touchRun') }}</div>
          </div>
          <div class="card">
            <div class="jumpbtn">✦</div>
            <div class="label">{{ t('controls.jump') }}</div>
          </div>
          <div class="card">
            <q-icon name="swipe" class="big-ic" />
            <div class="label">{{ t('controls.touchLook') }}</div>
          </div>
          <div class="card">
            <q-icon name="pinch" class="big-ic" />
            <div class="label">{{ t('controls.zoom') }}</div>
          </div>
          <div class="card">
            <div class="pill"><q-icon name="forum" /> {{ t('controls.talkBtn') }}</div>
            <div class="label">{{ t('controls.talk') }}</div>
          </div>
        </div>

        <!-- gamepad -->
        <div v-else key="gp" class="grid">
          <div class="card">
            <div class="stick">L</div>
            <div class="label">{{ t('controls.move') }}</div>
          </div>
          <div class="card">
            <div class="stick">R</div>
            <div class="label">{{ t('controls.look') }}</div>
          </div>
          <div class="card">
            <div class="face">A</div>
            <div class="label">{{ t('controls.jump') }}</div>
          </div>
          <div class="card">
            <div class="keys"><span class="k bumper">RB</span><span class="plus">/</span><span class="k round">L3</span></div>
            <div class="label">{{ t('controls.run') }}</div>
          </div>
        </div>
      </Transition>

      <div class="tips">
        <div><q-icon name="navigation" class="tic gold" /> {{ t('controls.tipArrow') }}</div>
        <div><q-icon name="graphic_eq" class="tic pink" /> {{ t('controls.tipResonance') }}</div>
        <div><q-icon name="auto_awesome" class="tic teal" /> {{ t('controls.tipLore') }}</div>
      </div>
      </div>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { audio } from '@/game/audio/AudioEngine'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const open = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
const { t } = useI18n()
const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const tabs = touch
  ? [{ id: 'touch', icon: 'touch_app' }, { id: 'keyboard', icon: 'keyboard' }, { id: 'gamepad', icon: 'sports_esports' }]
  : [{ id: 'keyboard', icon: 'keyboard' }, { id: 'touch', icon: 'touch_app' }, { id: 'gamepad', icon: 'sports_esports' }]
const tab = ref(tabs[0].id)
watch(open, v => { if (v) tab.value = tabs[0].id })
function pick (id) { audio.sfx('click'); tab.value = id }
</script>

<style scoped lang="scss">
.panel { width: min(680px, 95vw); }
.tabs { margin: 12px 22px 4px; flex: none; }
.dlg-body { padding-top: 10px; }
.head { display: flex; align-items: center; gap: 14px;
  .badge { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; font-size: 30px; color: #2a1440; flex: none;
    background: linear-gradient(135deg, #ffcf6a, #ff8fc8 60%, #b48aff); box-shadow: 0 8px 26px rgba(255, 143, 200, .4); }
  h2 { margin: 0; font-size: 34px; font-weight: 700; line-height: 1; }
  .sub { color: var(--ink-dim); font-size: 13.5px; margin-top: 4px; }
  .close { margin-left: auto; flex: none; } }

.tabs { display: flex; gap: 6px; padding: 4px; border-radius: 16px; background: rgba(255, 255, 255, .05);
  button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; border: 0; background: transparent; color: var(--ink-dim);
    font: 800 13.5px var(--sans); padding: 10px 6px; border-radius: 12px; cursor: pointer; transition: all .2s; min-height: 44px;
    &.on { background: linear-gradient(135deg, rgba(255, 207, 106, .32), rgba(255, 143, 200, .28)); color: var(--ink); box-shadow: inset 0 0 0 1px rgba(255, 220, 160, .5); }
    &:hover:not(.on) { color: var(--ink); } } }
@media (max-width: 420px) { .tabs button span { display: none; } }

.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.tabfade-enter-active, .tabfade-leave-active { transition: opacity .16s ease, transform .16s ease; }
.tabfade-enter-from { opacity: 0; transform: translateY(6px); }
.tabfade-leave-to { opacity: 0; }
@media (max-width: 520px) {
  .tabs { margin: 10px 12px 4px; }
  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .card { min-height: 116px; padding: 12px 6px 10px; }
  .k.space { min-width: 96px; }
  .head h2 { font-size: 30px; }
}
.card { background: rgba(255, 255, 255, .045); border: 1px solid rgba(255, 255, 255, .08); border-radius: 16px; padding: 14px 10px 12px;
  display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 10px; min-height: 132px; text-align: center; }
.label { font-weight: 800; font-size: 13.5px; line-height: 1.3; }

.keys { display: flex; align-items: center; justify-content: center; gap: 6px; flex-wrap: wrap; }
.k { min-width: 38px; height: 38px; padding: 0 9px; border-radius: 9px; display: inline-grid; place-items: center; font: 800 14px var(--sans); color: #2a1440;
  background: linear-gradient(180deg, #fff8ec, #f2dfc4); box-shadow: 0 4px 0 #b89a7a, 0 6px 14px rgba(0, 0, 0, .35); transform: translateY(-2px);
  &.wide { min-width: 70px; } &.space { min-width: 120px; } &.space.small { min-width: 64px; font-size: 12px; }
  &.gold { background: linear-gradient(180deg, #ffe7a8, #ffcf6a); box-shadow: 0 4px 0 #c8902a, 0 6px 14px rgba(0, 0, 0, .35); }
  &.bumper { border-radius: 14px 14px 8px 8px; min-width: 52px; } &.round { border-radius: 50%; width: 42px; height: 42px; padding: 0; } }
.plus { font-weight: 800; color: var(--ink-dim); }
.wasd { display: grid; grid-template-areas: '. w .' 'a s d'; gap: 4px; .k { min-width: 30px; height: 30px; font-size: 13px; padding: 0; } }
.or { font-size: 11px; color: var(--ink-dim); font-weight: 700; margin: -4px 0; }

.mouse { position: relative; width: 50px; height: 72px; border-radius: 25px 25px 24px 24px; background: linear-gradient(180deg, #fff8ec, #e8d4b8); box-shadow: 0 6px 14px rgba(0, 0, 0, .35);
  .btn { position: absolute; top: 0; width: 50%; height: 30px; border-bottom: 2px solid #c8ac8a; &.l { left: 0; border-radius: 25px 0 0 0; border-right: 1px solid #c8ac8a; } &.r { right: 0; border-radius: 0 25px 0 0; }
    &.on { background: radial-gradient(circle, #ffcf6a, #ff8fc8); animation: press 1.4s ease-in-out infinite; } }
  .wheel { position: absolute; top: 8px; left: 50%; width: 8px; height: 14px; margin-left: -4px; border-radius: 4px; background: #b89a7a; &.on { background: #ff8fc8; animation: roll 1.1s ease-in-out infinite; } }
  .drag { position: absolute; right: -26px; bottom: -4px; font-size: 22px; color: var(--gold); } }
@keyframes press { 50% { filter: brightness(1.3); } }
@keyframes roll { 50% { transform: translateY(3px); } }

.joy { width: 76px; height: 76px; border-radius: 50%; border: 1.5px solid rgba(255, 220, 160, .45); background: radial-gradient(circle, rgba(255, 255, 255, .08), transparent); display: grid; place-items: center; }
.joy .knob { width: 34px; height: 34px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff8e8, #ffcf6a 60%, #ff8fc8); box-shadow: 0 0 14px rgba(255, 200, 120, .6); animation: nudge 2.4s ease-in-out infinite;
  &.run { background: radial-gradient(circle at 35% 30%, #fff, #ff8fc8 55%, #b48aff); animation: edge 2.4s ease-in-out infinite; } }
@keyframes nudge { 25% { transform: translate(10px, -8px); } 50% { transform: translate(0, -12px); } 75% { transform: translate(-10px, -6px); } }
@keyframes edge { 0%, 100% { transform: translate(0, 0); } 30%, 70% { transform: translate(0, -21px); } }
.jumpbtn { width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; font-size: 28px; font-weight: 800; color: #2a1440;
  background: radial-gradient(circle at 35% 30%, #fff8e8, #ffcf6a 55%, #ff8fc8); box-shadow: 0 0 22px rgba(255, 190, 150, .5); animation: tap 1.6s ease-in-out infinite; }
@keyframes tap { 40% { transform: scale(.9); } 55% { transform: scale(1.04); } }
.big-ic { font-size: 46px; color: var(--gold); }
.pill { background: linear-gradient(135deg, #ffcf6a, #ff8fc8 60%, #b48aff); color: #2a1440; border-radius: 999px; padding: 8px 14px; font-weight: 800; font-size: 13px; display: flex; gap: 6px; align-items: center; }
.stick { width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 20px; color: var(--ink);
  background: radial-gradient(circle at 40% 35%, #5a4a8a, #2a1f4a); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .35), 0 0 0 6px rgba(255, 255, 255, .06); }
.face { width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 22px; color: #fff;
  background: radial-gradient(circle at 35% 30%, #8affb0, #2fae5a); box-shadow: 0 4px 0 #1f7a3e, 0 8px 16px rgba(0, 0, 0, .35); }

.tips { margin-top: 14px; display: grid; gap: 8px; font-size: 13.5px; color: var(--ink); line-height: 1.45;
  div { display: flex; gap: 10px; align-items: flex-start; } .tic { font-size: 19px; flex: none; margin-top: 1px; }
  .gold { color: var(--gold); } .pink { color: var(--pink); } .teal { color: var(--teal); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
