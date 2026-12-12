<template>
  <div class="ending">
    <div class="stars" />
    <div class="content">
      <div class="gate">
        <div class="glow" />
        <svg viewBox="0 0 200 240" class="arch"><defs><linearGradient id="eg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffe7a8" /><stop offset=".5" stop-color="#ff9ad5" /><stop offset="1" stop-color="#9ad8ff" /></linearGradient></defs>
          <path d="M30 230 V100 a70 70 0 0 1 140 0 V230" fill="none" stroke="url(#eg)" stroke-width="7" stroke-linecap="round" /></svg>
      </div>
      <h1 class="serif shimmer-text">{{ t('end.title') }}</h1>
      <p class="thanks serif">{{ t('end.thanks') }}</p>
      <p class="stats">{{ t('end.stats', { time: timeStr, lore: store.loreCount, total: store.loreTotal }) }}</p>
      <div class="btns">
        <button class="g-btn primary" @click="$emit('again')"><q-icon name="public" /> {{ t('end.again') }}</button>
        <button class="g-btn" @click="$emit('menu')"><q-icon name="home" /> {{ t('end.menu') }}</button>
      </div>
      <p class="credits">{{ t('end.credits') }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGameStore } from '@/stores/game'

defineEmits(['again', 'menu'])
const { t } = useI18n()
const store = useGameStore()
const timeStr = computed(() => {
  const s = Math.round(store.progress.playTime)
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const ss = s % 60
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0')
})
</script>

<style scoped lang="scss">
.ending { position: fixed; inset: 0; z-index: 2500; display: grid; place-items: center; text-align: center; padding: 20px;
  background: radial-gradient(ellipse at 50% 45%, rgba(255, 220, 240, .35), rgba(60, 30, 120, .75) 45%, rgba(8, 4, 24, .96) 100%);
  animation: in 2.5s ease both; }
@keyframes in { from { opacity: 0; } }
.stars { position: absolute; inset: 0; background-image: radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1.5px 1.5px at 80% 70%, #ffd, transparent), radial-gradient(1px 1px at 35% 80%, #fff, transparent), radial-gradient(2px 2px at 55% 55%, #ffe, transparent);
  background-size: 300px 300px; opacity: .7; animation: drift 60s linear infinite; }
@keyframes drift { to { background-position: 300px -300px; } }
.content { position: relative; max-width: 640px; }
.gate { position: relative; width: 150px; height: 180px; margin: 0 auto 10px; animation: float 6s ease-in-out infinite;
  .arch { width: 100%; height: 100%; filter: drop-shadow(0 0 14px #ff9ad5); }
  .glow { position: absolute; left: 22%; right: 22%; top: 18%; bottom: 4%; border-radius: 50% 50% 8px 8px; background: radial-gradient(circle at 50% 45%, #fff, #ffd0f0 35%, rgba(154, 216, 255, .5) 70%, transparent); filter: blur(4px); animation: pulse 3s ease-in-out infinite; } }
@keyframes float { 50% { transform: translateY(-10px); } }
@keyframes pulse { 50% { opacity: .7; transform: scale(.96); } }
h1 { font-size: clamp(42px, 7vw, 76px); font-weight: 700; margin: 0; line-height: 1.05; }
.thanks { font-size: 24px; font-style: italic; margin: 10px 0 4px; }
.stats { color: var(--ink-dim); font-weight: 700; }
.btns { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin: 22px 0; }
.credits { font-size: 13px; color: var(--ink-dim); max-width: 460px; margin: 0 auto; }
</style>
