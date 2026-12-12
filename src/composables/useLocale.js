import { useI18n } from 'vue-i18n'
import { useGameStore } from '@/stores/game'
import { applyDocumentLocale } from '@/boot/i18n'

export function useLocale () {
  const { locale } = useI18n({ useScope: 'global' })
  const store = useGameStore()
  const set = (l) => {
    locale.value = l
    store.setLocale(l)
    applyDocumentLocale(l)
  }
  return { locale, set }
}
