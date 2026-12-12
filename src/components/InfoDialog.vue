<template>
  <q-dialog v-model="open" transition-show="scale" transition-hide="fade">
    <div class="panel glass">
      <div class="head">
        <div class="mark">
          <svg viewBox="0 0 64 64"><defs><radialGradient id="ig" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6d8" /><stop offset=".45" stop-color="#ff9ad5" /><stop offset=".85" stop-color="#6b4bff" /><stop offset="1" stop-color="#6b4bff" stop-opacity="0" /></radialGradient></defs>
            <ellipse cx="32" cy="36" rx="15" ry="20" fill="url(#ig)" /><path d="M14 58V32a18 18 0 0 1 36 0v26" fill="none" stroke="#ffd27a" stroke-width="4" stroke-linecap="round" /></svg>
        </div>
        <div>
          <h2 class="serif shimmer-text">{{ t('title') }}</h2>
          <div class="sub">{{ t('info.title') }}</div>
        </div>
        <button class="icon-btn close" :aria-label="t('info.close')" @click="open = false"><q-icon name="close" /></button>
      </div>

      <section class="inspired">
        <h3 class="serif"><q-icon name="menu_book" /> {{ t('info.inspiredTitle') }}</h3>
        <p>{{ t('info.inspired') }}</p>
        <p class="note">{{ t('info.original') }}</p>
      </section>
      <section>
        <h3 class="serif"><q-icon name="explore" /> {{ t('info.howTitle') }}</h3>
        <p>{{ t('info.how') }}</p>
        <p class="keys">{{ touch ? t('hud.controlsTouch') : t('hud.controlsDesktop') }}</p>
      </section>
      <section>
        <h3 class="serif"><q-icon name="auto_awesome" /> {{ t('info.techTitle') }}</h3>
        <p>{{ t('info.tech') }}</p>
      </section>

      <div class="foot"><button class="g-btn primary small" @click="open = false">{{ t('info.close') }}</button></div>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const open = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
const { t } = useI18n()
const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
</script>

<style scoped lang="scss">
.panel { width: min(560px, 94vw); max-height: 90vh; overflow: auto; padding: 22px 26px 20px; }
.head { display: flex; align-items: center; gap: 14px; margin-bottom: 6px;
  .mark svg { width: 56px; height: 56px; filter: drop-shadow(0 0 12px rgba(255, 154, 213, .6)); }
  h2 { margin: 0; font-size: 36px; font-weight: 700; line-height: 1; }
  .sub { color: var(--ink-dim); font-size: 13px; font-weight: 700; letter-spacing: .04em; margin-top: 4px; }
  .close { margin-left: auto; flex: none; } }
section { padding: 12px 0; border-top: 1px solid rgba(255, 255, 255, .08);
  h3 { margin: 0 0 6px; font-size: 21px; font-weight: 700; display: flex; align-items: center; gap: 8px; color: var(--gold); line-height: 1.2; }
  p { margin: 0 0 6px; font-size: 15px; line-height: 1.6; } }
.inspired { border-top: 0; background: linear-gradient(135deg, rgba(255, 207, 106, .1), rgba(255, 143, 200, .08)); border-radius: 14px; padding: 14px 16px; margin: 10px 0 6px; }
.note { color: var(--ink-dim); font-size: 13.5px !important; font-style: italic; }
.keys { color: var(--ink-dim); font-size: 13px !important; }
.foot { display: flex; justify-content: flex-end; margin-top: 8px; }
</style>
