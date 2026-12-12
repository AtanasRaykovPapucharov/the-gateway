import { defineBoot } from '#q-app'
import { createI18n } from 'vue-i18n'
import messages from '@/i18n'

function initialLocale () {
  try {
    const saved = JSON.parse(localStorage.getItem('gateway-save-v1') || '{}')
    if (saved.locale) return saved.locale
  } catch (e) { /* ignore */ }
  const nav = (navigator.language || 'en').toLowerCase()
  return nav.startsWith('bg') ? 'bg' : 'en-US'
}

export const i18n = createI18n({
  locale: initialLocale(),
  fallbackLocale: 'en-US',
  legacy: false,
  globalInjection: true,
  messages
})

export default defineBoot(({ app }) => {
  app.use(i18n)
  document.documentElement.lang = i18n.global.locale.value === 'bg' ? 'bg' : 'en'
})
