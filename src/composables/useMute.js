import { computed } from 'vue'
import { useGameStore } from '@/stores/game'
import { audio } from '@/game/audio/AudioEngine'
import { voice } from '@/game/audio/Voice'

/** One mute switch shared by the main menu and the in-game header */
export function useMute () {
  const store = useGameStore()
  const muted = computed(() => store.settings.master === 0)
  function toggle () {
    audio.init()
    if (muted.value) {
      store.setSetting('master', store.settings.lastMaster || 0.8)
    } else {
      store.setSetting('lastMaster', store.settings.master)
      store.setSetting('master', 0)
      voice.stop()
    }
    audio.setVolumes({ master: store.settings.master })
    if (!muted.value) audio.sfx('click')
  }
  return { muted, toggle }
}
