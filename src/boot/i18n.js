import { defineBoot } from '#q-app'
import { createI18n } from 'vue-i18n'
import messages from '@/i18n'

function initialLocale () {
  try {
    const saved = JSON.parse(localStorage.getItem('gateway-save-v1') || '{}')
    if (saved.locale) return saved.locale
  } catch (e) { /* ignore */ }
  return 'bg' // Bulgarian by default; English is one tap away
}

export const i18n = createI18n({
  locale: initialLocale(),
  fallbackLocale: 'bg',
  legacy: false,
  globalInjection: true,
  messages
})

/** Keep the page language and the browser tab title in step with the chosen language */
export function applyDocumentLocale (l) {
  document.documentElement.lang = l === 'bg' ? 'bg' : 'en'
  document.title = messages[l]?.title || messages.bg.title
}

export default defineBoot(({ app }) => {
  app.use(i18n)
  applyDocumentLocale(i18n.global.locale.value)
})
