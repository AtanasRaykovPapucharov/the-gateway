// Game Book Hub: прогрес и резултати в профила на читателя.
// Когато книгата е отворена от хъба (gamebookhub.com) с вход, прогресът ѝ
// (ключовете gateway-* в localStorage) се пази и в облака и се връща на всяко устройство,
// а краищата, докъде си стигнал и резултатите се виждат в хъба → Профил → Прогрес.
// Без вход или при директно отваряне всичко работи както досега – само в браузъра.
// Този boot файл трябва да е ПЪРВИ в quasar.config.js, преди книгата да прочете прогреса си.
import { gbh } from '../gbh.js'
import { connectHub } from '../hub.js'

const GBH_API = 'https://cnuswftyjhnbghkxkqup.supabase.co/functions/v1/gbh-api'

export default async ({ router, store }) => {
  // рутерът (history режим) връща началния адрес след старта – махаме токена пак, за да не остане в адреса
  router?.isReady().then(() => {
    const q = { ...router.currentRoute.value.query }
    if ('gbh_api' in q || 'gbh_token' in q) {
      delete q.gbh_api
      delete q.gbh_token
      router.replace({ query: q })
    }
  })

  try {
    await gbh.init({ book: 'the-gateway', apiUrl: GBH_API })
    await gbh.syncStorage({ prefix: ['gateway-'], exclude: [] })
  } catch (e) {
    // мрежа/хъб недостъпни – книгата продължава локално
    console.warn('[gbh]', e)
  }

  // прогрес и резултати към профила в хъба – след като книгата е тръгнала
  router?.isReady().then(() => {
    try {
      connectHub({ store, gbh })
    } catch (e) {
      console.warn('[gbh]', e)
    }
  })
}
