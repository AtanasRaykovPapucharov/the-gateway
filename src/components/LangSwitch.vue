<template>
  <div class="lang glass" role="group" :aria-label="t('settings.language')">
    <button v-for="l in langs" :key="l.code" :class="{ on: locale === l.code }" @click="pick(l.code)">{{ l.label }}</button>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { useLocale } from '@/composables/useLocale'
import { audio } from '@/game/audio/AudioEngine'

const { t } = useI18n()
const { locale, set } = useLocale()
const langs = [{ code: 'en-US', label: 'EN' }, { code: 'bg', label: 'БГ' }]
function pick (c) { audio.sfx('click'); set(c) }
</script>

<style scoped lang="scss">
.lang {
  display: inline-flex; padding: 4px; border-radius: 999px; gap: 2px;
  button {
    border: 0; background: transparent; color: var(--ink-dim); font: 800 13px var(--sans);
    padding: 7px 14px; border-radius: 999px; cursor: pointer; letter-spacing: .06em; transition: all .2s;
    &.on { background: linear-gradient(135deg, #ffcf6a, #ff8fc8); color: #2a1440; }
    &:hover:not(.on) { color: var(--ink); }
  }
}
</style>
