import { useI18n } from 'vue-i18n'
import { useGameStore } from '@/stores/game'

export function useLocale () {
  const { locale } = useI18n({ useScope: 'global' })
  const store = useGameStore()
  const set = (l) => {
    locale.value = l
    store.setLocale(l)
    document.documentElement.lang = l === 'bg' ? 'bg' : 'en'
  }
  return { locale, set }
}
