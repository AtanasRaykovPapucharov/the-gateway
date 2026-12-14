<template>
  <router-view />
</template>

<script setup>
import { watch } from 'vue'
import { useGameStore } from '@/stores/game'
import { voice } from '@/game/audio/Voice'

defineOptions({ name: 'App' })
const store = useGameStore()
watch(() => [store.settings.voiceOn, store.settings.voiceMode, store.settings.voiceVol, store.settings.voiceRate, JSON.stringify(store.settings.voiceMap)],
  () => voice.configure(store.settings), { immediate: true })
</script>
