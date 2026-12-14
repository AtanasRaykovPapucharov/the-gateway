// =====================================================================
// Game Book Hub – прогрес и резултати в профила на читателя (хъб → Профил → Прогрес).
// Слуша хранилищата на книгата и праща към хъба: „докъде си стигнал“ (gbh.status),
// откритите краища (gbh.ending), стигнатите глави и задачите, завършването (gbh.complete).
// Кодът на книгата не зависи от това: без хъба (директно отваряне) нищо не се праща.
// Вика се от src/boot/gbh.js, след като книгата е тръгнала.
// =====================================================================
import { watch } from 'vue'
import { useGameStore, WORLD_COUNT } from './stores/game'
import messages from './i18n'

// ---- общо за всички книги: безопасно извикване (книгата никога не спира заради хъба) ----
export const safe = (fn) => {
  try {
    const r = fn()
    if (r && typeof r.catch === 'function') r.catch(() => {})
  } catch {
    /* книгата продължава */
  }
}

/** краят се праща към хъба само веднъж (SDK-то помни откритите краища на устройството) */
export const endingOnce = (gbh, id) => {
  if (!id) return
  const seen = gbh.localEndings?.() ?? []
  if (seen.includes(String(id))) return
  safe(() => gbh.ending(String(id)))
}

/** „Докъде си стигнал“ – само ако се е променило (иначе нищо не се праща) */
let lastStatus = ''
export const statusIfChanged = (gbh, s) => {
  const key = JSON.stringify(s)
  if (key === lastStatus) return
  lastStatus = key
  safe(() => gbh.status(s))
}

const world = (lang, i) => {
  const w = (messages[lang === 'en' ? 'en-US' : 'bg'] ?? messages[lang])?.worlds?.[i]
  return w ? `${w.name} – ${w.subtitle}` : ''
}

export function connectHub ({ store, gbh }) {
  const game = useGameStore(store)

  // светът, в който си, и колко от седемте са минати
  const sendStatus = () => {
    const p = game.progress
    if (!p?.started) return
    const done = (p.completed || []).length
    if (p.finished) {
      return statusIfChanged(gbh, { label: 'Всички седем свята', label_en: 'All seven worlds', percent: 100 })
    }
    const i = p.current ?? 0
    statusIfChanged(gbh, {
      label: `Свят ${i + 1} от ${WORLD_COUNT}: ${world('bg', i)}`,
      label_en: `World ${i + 1} of ${WORLD_COUNT}: ${world('en', i)}`,
      percent: Math.round((done / WORLD_COUNT) * 100)
    })
  }
  sendStatus()
  watch(() => [game.progress?.current, (game.progress?.completed || []).length, game.progress?.finished, game.progress?.started], sendStatus)

  // всеки преминат свят е „постижение“ (world-1 … world-7); последният – краят на играта
  watch(
    () => (game.progress?.completed || []).join(','),
    () => {
      for (const i of game.progress?.completed || []) endingOnce(gbh, `world-${i + 1}`)
      if (game.progress?.finished) safe(() => gbh.complete())
    },
    { immediate: true }
  )
}
