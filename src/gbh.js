// =====================================================================
// Game Book Hub SDK – един файл, без зависимости. Копирай го в src/ на всяка книга.
//
//   import { gbh } from 'src/gbh'
//   await gbh.init({ book: 'scischool', apiUrl: 'https://<project>.supabase.co/functions/v1/gbh-api' })
//
//   gbh.save(state)              – пази прогреса (винаги в браузъра; при абонамент – и в облака)
//   const state = await gbh.load()
//   gbh.ending('stargazer')      – открит край (колекция „7 от 12 края“)
//   gbh.chapter('ch-3')          – стигнат раздел (отчет за родителя)
//   gbh.task('q-12', true)       – решена задача, вярно/грешно (отчет за родителя)
//   gbh.complete(92)             – книгата е завършена (резултат 0–100; сертификат за абонатите)
//   gbh.status('Глава 4: Пристанището', 40)   – „докъде си стигнал“ – показва се в профила в хъба
//   gbh.isSubscriber / gbh.cloud / gbh.stats / gbh.profile / gbh.founder
//   await gbh.syncStorage({ prefix: 'atlas.' }) – синхронизира всички ключове на книгата в localStorage
//                                 (за книги, които вече пазят прогреса си сами – без промени в кода им)
//   gbh.on('change', fn)         – при промяна на абонамента или когато е изтеглен по-нов запис
//
// Прогресът и резултатите (краища, глави, задачи, минути, завършване, status) се пазят в профила
// на всеки влязъл читател (gbh.stats). Когато книгата е отворена директно (не от хъба), всичко работи
// само локално – книгата не трябва да проверява нищо специално. Краищата, открити преди влизане,
// се качват сами при следващото отваряне от хъба.
// SDK v2 (декември 2026): stats за всички + status(); съвместимо с книгите, ползващи v1.
// =====================================================================

const TOKEN_PARAM = 'gbh_api'
const FLUSH_MS = 60_000
const SAVE_DEBOUNCE_MS = 1500

function storage() {
  try {
    const k = '__gbh_test'
    localStorage.setItem(k, '1')
    localStorage.removeItem(k)
    return localStorage
  } catch {
    const mem = new Map()
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k)
    }
  }
}

function readJson(store, key) {
  try {
    return JSON.parse(store.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** Взима токена от адреса (?gbh_api=… или #gbh=…) и го маха от адресната лента; иначе – от бисквитката gbh_api. */
function takeTokenFromUrl() {
  if (typeof window === 'undefined') return null
  const url = new URL(window.location.href)
  let token = url.searchParams.get(TOKEN_PARAM)
  if (token) url.searchParams.delete(TOKEN_PARAM)
  const m = url.hash.match(/(?:^#|&)gbh=([^&]+)/)
  if (!token && m) {
    token = decodeURIComponent(m[1])
    url.hash = url.hash.replace(/(^#|&)gbh=[^&]+/, '$1').replace(/^#&/, '#').replace(/^#$/, '')
  }
  if (token) window.history.replaceState(window.history.state, '', url.toString())
  // пазачът на книгата (book-guard) маха ?gbh_api от адреса и го оставя в бисквитката gbh_api
  if (!token) token = readCookie('gbh_api')
  // ред в index.html / hub-link.js, който е махнал токена от адреса преди SDK-то, го оставя тук
  if (!token) {
    try {
      token = window.sessionStorage.getItem('gbh_api')
    } catch {
      /* няма достъп */
    }
  }
  return token
}

function readCookie(name) {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
  return m ? decodeURIComponent(m[1]) : null
}

function tokenExp(token) {
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return (p.exp ?? 0) * 1000
  } catch {
    return 0
  }
}

// Прихващането на localStorage е едно за страницата; сочи към последния syncStorage()
let storageWriteHandler = null
// оригиналните методи – взети веднъж, преди да ги прихванем
const rawSet = typeof Storage !== 'undefined' ? Storage.prototype.setItem : null
const rawRemove = typeof Storage !== 'undefined' ? Storage.prototype.removeItem : null

export function createGbh() {
  const store = storage()
  const listeners = new Set()
  let cfg = { book: '', apiUrl: '', hubUrl: '' }
  let token = null
  let queue = []
  let timer = null
  const saveTimers = new Map()

  const state = {
    ready: false,
    connected: false, // книгата е отворена от хъба с валиден токен
    isSubscriber: false,
    cloud: false, // прогресът се пази и в облака (абонат или временно за всички с профил)
    stats: false, // краищата, главите, минутите, завършването и status() се пазят в профила
    founder: false,
    plan: null,
    profile: null, // { id, name, avatar, color }
    hasCertificate: false
  }

  const emit = (type, detail) => listeners.forEach((fn) => fn({ type, ...detail }))
  const profileKey = () => state.profile?.id ?? 'local'
  const saveKey = (slot) => `gbh.save.${cfg.book}.${profileKey()}.${slot}`

  async function call(action, payload = {}, { keepalive = false, timeoutMs = 0 } = {}) {
    if (!cfg.apiUrl) throw Object.assign(new Error('not_configured'), { code: 'not_configured' })
    const body = JSON.stringify({ action, ...payload })
    const ctrl = timeoutMs && typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null
    let res
    try {
      res = await fetch(cfg.apiUrl, {
        method: 'POST',
        // keepalive позволява най-много ~64 KB тяло
        keepalive: keepalive && body.length < 60_000,
        signal: ctrl?.signal,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body
      })
    } finally {
      if (timer) clearTimeout(timer)
    }
    const out = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = Object.assign(new Error(out.message || out.error || res.statusText), { code: out.error, status: res.status })
      if (res.status === 401) disconnect()
      if (out.error === 'subscription_required' && (state.isSubscriber || state.cloud || state.stats)) {
        if (action.startsWith('progress.')) state.cloud = false
        else if (['ending', 'complete', 'track', 'status'].includes(action)) state.stats = false
        else state.isSubscriber = false
        emit('change', { reason: 'subscription' })
      }
      throw err
    }
    return out
  }

  function disconnect() {
    token = null
    store.removeItem(`gbh.api.${cfg.book}`)
    const was = state.connected
    Object.assign(state, { connected: false, isSubscriber: false, cloud: false, stats: false, founder: false, plan: null })
    if (was) emit('change', { reason: 'disconnected' })
  }

  // краищата, открити без връзка с хъба (гост, офлайн, преди SDK v2) – качват се при следващото отваряне
  let statusTimer = null
  const sentKey = () => `gbh.endings.sent.${cfg.book}.${profileKey()}`
  function markEndingSent(id) {
    const sent = new Set(readJson(store, sentKey()) ?? [])
    sent.add(id)
    store.setItem(sentKey(), JSON.stringify([...sent]))
  }
  async function uploadLocalEndings() {
    const sent = new Set(readJson(store, sentKey()) ?? [])
    const all = new Set([...(readJson(store, `gbh.endings.${cfg.book}.${profileKey()}`) ?? []), ...(readJson(store, `gbh.endings.${cfg.book}.local`) ?? [])])
    for (const id of all) {
      if (sent.has(id)) continue
      try {
        await call('ending', { id })
        markEndingSent(id)
      } catch (e) {
        if (e.code === 'unknown_ending') markEndingSent(id) // не е в каталога – не опитваме пак
        else break
      }
    }
  }

  function enqueue(ev) {
    if (!state.stats) return
    queue.push(ev)
    if (queue.length >= 40) flush()
  }

  async function flush(keepalive = false) {
    if (!state.stats || !queue.length) return
    const events = queue.splice(0, 50)
    try {
      await call('track', { events }, { keepalive })
    } catch (e) {
      if (e.status >= 500 || e.status === undefined) queue.unshift(...events.filter((x) => x.kind !== 'heartbeat'))
    }
  }

  function startClock() {
    if (timer || typeof document === 'undefined') return
    timer = setInterval(() => {
      // 1 минута игра се брои само когато книгата е на екрана
      if (state.stats && document.visibilityState === 'visible') queue.push({ kind: 'heartbeat' })
      flush()
    }, FLUSH_MS)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flush(true)
        for (const [slot, t] of saveTimers) {
          clearTimeout(t)
          saveTimers.delete(slot)
          pushSave(slot, true)
        }
      }
    })
  }

  async function pushSave(slot, keepalive = false) {
    const local = readJson(store, saveKey(slot))
    if (!local || !state.cloud) return
    try {
      const r = await call('progress.put', { slot, data: local.data, client_updated_at: local.at }, { keepalive })
      if (r.saved === false && r.server) {
        // На друго устройство има по-нов запис – той печели
        store.setItem(saveKey(slot), JSON.stringify({ data: r.server.data, at: r.server.client_updated_at }))
        emit('change', { reason: 'remote-newer', slot, data: r.server.data })
      }
    } catch (e) {
      emit('error', { error: e })
    }
  }


  // ------------------------------------------------------------------
  // Синхронизация на localStorage: книгата си пише както досега, а SDK-то
  // качва всички нейни ключове (по prefix) като един запис в облака и ги
  // връща при отваряне от друго устройство. По-новото печели.
  // ------------------------------------------------------------------
  const sync = { on: false, match: () => false, slot: 'storage', timer: null, applying: false, debounceMs: 4000 }
  const metaKey = () => `gbh.sync.${cfg.book}`
  const stashKey = (pid) => `gbh.stash.${cfg.book}.${pid}`
  function lsKeys() {
    const out = []
    try {
      for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i))
    } catch {
      /* няма достъп */
    }
    return out.filter((k) => k && sync.match(k))
  }
  const snapshot = () => Object.fromEntries(lsKeys().map((k) => [k, localStorage.getItem(k)]))
  const readMeta = () => readJson(store, metaKey()) ?? {}
  const writeMeta = (m) => {
    try {
      rawSet.call(localStorage, metaKey(), JSON.stringify(m))
    } catch {
      /* препълнено */
    }
  }

  function replaceAll(keys) {
    sync.applying = true
    try {
      for (const k of lsKeys()) rawRemove.call(localStorage, k)
      for (const [k, v] of Object.entries(keys || {})) {
        if (sync.match(k) && typeof v === 'string') rawSet.call(localStorage, k, v)
      }
    } finally {
      sync.applying = false
    }
  }

  async function pack(keys) {
    const json = JSON.stringify(keys)
    if (typeof CompressionStream === 'undefined' || json.length < 2048) return { v: 1, keys }
    const gz = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
    let bin = ''
    const bytes = new Uint8Array(gz)
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return { v: 1, z: 'gzip', b: btoa(bin) }
  }

  async function unpack(data) {
    if (!data || data.v !== 1) return null
    if (data.keys) return data.keys
    if (data.z === 'gzip' && typeof DecompressionStream !== 'undefined') {
      const bytes = Uint8Array.from(atob(data.b), (c) => c.charCodeAt(0))
      const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
      return JSON.parse(text)
    }
    return null
  }

  function markDirty() {
    const meta = readMeta()
    meta.at = new Date().toISOString()
    if (state.profile?.id) meta.owner = state.profile.id
    writeMeta(meta)
    if (!state.cloud) return
    clearTimeout(sync.timer)
    sync.timer = setTimeout(() => uploadStorage(), sync.debounceMs)
  }

  async function uploadStorage(keepalive = false) {
    clearTimeout(sync.timer)
    sync.timer = null
    if (!sync.on || !state.cloud) return
    const meta = readMeta()
    if (!meta.at) return
    try {
      const data = await pack(snapshot())
      const r = await call('progress.put', { slot: sync.slot, data, client_updated_at: meta.at }, { keepalive })
      if (r.saved === false) emit('change', { reason: 'remote-newer', slot: sync.slot })
      else emit('change', { reason: 'synced', slot: sync.slot })
    } catch (e) {
      emit('error', { error: e })
    }
  }

  function onWrite(target, k) {
    if (target === window.localStorage && sync.on && !sync.applying && sync.match(k)) markDirty()
  }

  function hookStorage() {
    storageWriteHandler = onWrite
    if (!rawSet || Storage.prototype.setItem.__gbh) return
    const set = function (k, v) {
      rawSet.call(this, k, v)
      storageWriteHandler?.(this, k)
    }
    const remove = function (k) {
      rawRemove.call(this, k)
      storageWriteHandler?.(this, k)
    }
    set.__gbh = true
    Storage.prototype.setItem = set
    Storage.prototype.removeItem = remove
    const flushAll = () => storageWriteHandler === onWrite && sync.timer && uploadStorage(true)
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushAll())
    window.addEventListener('pagehide', flushAll)
  }

  const api = {
    get ready() {
      return state.ready
    },
    get connected() {
      return state.connected
    },
    get isSubscriber() {
      return state.isSubscriber
    },
    /** true, когато gbh.save() пази и в облака */
    get cloud() {
      return state.cloud
    },
    /** true, когато краищата, главите, минутите и status() отиват в профила в хъба */
    get stats() {
      return state.stats
    },
    get founder() {
      return state.founder
    },
    get plan() {
      return state.plan
    },
    get profile() {
      return state.profile
    },
    get hasCertificate() {
      return state.hasCertificate
    },

    /**
     * @param {{ book: string, apiUrl: string, hubUrl?: string }} options
     */
    async init(options) {
      cfg = { hubUrl: '', ...options }
      cfg.hubUrl = (cfg.hubUrl || '').replace(/\/+$/, '')
      const fresh = takeTokenFromUrl()
      if (fresh) store.setItem(`gbh.api.${cfg.book}`, fresh)
      token = fresh || store.getItem(`gbh.api.${cfg.book}`)
      if (token && tokenExp(token) < Date.now()) {
        store.removeItem(`gbh.api.${cfg.book}`)
        token = null
      }

      if (token) {
        try {
          const me = await call('me', {}, { timeoutMs: 5000 })
          Object.assign(state, {
            connected: true,
            isSubscriber: !!me.subscriber,
            cloud: !!(me.cloud ?? me.subscriber),
            // по-стар сървър без „stats“ – както досега: само абонатите
            stats: !!(me.stats ?? me.subscriber),
            founder: !!me.founder,
            plan: me.plan ?? null,
            profile: me.profile ?? null,
            hasCertificate: !!me.book?.has_certificate
          })
          if (!cfg.hubUrl && me.hub_url) cfg.hubUrl = me.hub_url
          if (state.isSubscriber || state.cloud || state.stats) startClock()
          if (state.stats) uploadLocalEndings()
        } catch {
          /* офлайн или изтекъл токен – работим локално */
        }
      }
      state.ready = true
      emit('change', { reason: 'init' })
      return api
    },

    /**
     * Синхронизира всички ключове на книгата в localStorage с облака (за книги,
     * които пазят прогреса в много ключове). Извиква се в boot файла след init()
     * и преди книгата да прочете прогреса си:
     *   await gbh.syncStorage({ prefix: 'atlas.', exclude: ['atlas.locale'] })
     * prefix може да е и масив. Няколко профила на едно устройство се пазят поотделно.
     */
    async syncStorage({ prefix, exclude = [], slot = 'storage', debounceMs = 4000 } = {}) {
      if (typeof window === 'undefined' || !rawSet) return api
      const prefixes = [].concat(prefix || []).filter(Boolean)
      if (!prefixes.length) throw new Error('gbh.syncStorage: prefix is required')
      const skip = new Set(exclude)
      sync.match = (k) => !k.startsWith('gbh.') && !skip.has(k) && prefixes.some((p) => k.startsWith(p))
      Object.assign(sync, { slot, debounceMs })

      // друг читател на същото устройство: прибираме неговите данни настрани и вадим тези на текущия
      const pid = state.profile?.id
      let meta = readMeta()
      if (pid && meta.owner && meta.owner !== pid) {
        try {
          rawSet.call(localStorage, stashKey(meta.owner), JSON.stringify({ at: meta.at ?? null, keys: snapshot() }))
        } catch {
          /* няма място – данните остават в облака */
        }
        const mine = readJson(store, stashKey(pid))
        replaceAll(mine?.keys ?? {})
        rawRemove.call(localStorage, stashKey(pid))
        meta = { owner: pid, at: mine?.at ?? null }
        writeMeta(meta)
      } else if (pid && !meta.owner) {
        meta = { ...meta, owner: pid }
        writeMeta(meta)
      }

      if (state.cloud) {
        try {
          const { saves } = await call('progress.get', { slot }, { timeoutMs: 6000 })
          const remote = saves?.[0]
          const localAt = meta.at ? new Date(meta.at).getTime() : 0
          const remoteAt = remote ? new Date(remote.client_updated_at).getTime() : 0
          if (remote && remoteAt > localAt) {
            const keys = await unpack(remote.data)
            if (keys) {
              replaceAll(keys)
              writeMeta({ owner: pid ?? meta.owner, at: remote.client_updated_at })
              emit('change', { reason: 'restored', slot })
            }
          } else if (lsKeys().length && (!remote || localAt > remoteAt)) {
            if (!meta.at) writeMeta({ ...readMeta(), at: new Date().toISOString() })
            sync.on = true
            uploadStorage()
          }
        } catch (e) {
          emit('error', { error: e })
        }
      }
      sync.on = true
      hookStorage()
      return api
    },

    /** Качва веднага промените (напр. преди бутон „Към хъба“). */
    async flush() {
      await uploadStorage()
      await flush()
    },

    /** Пази прогреса. data трябва да е JSON (до 256 KB). */
    save(data, slot = 'main') {
      const entry = { data, at: new Date().toISOString() }
      store.setItem(saveKey(slot), JSON.stringify(entry))
      if (!state.cloud) return
      clearTimeout(saveTimers.get(slot))
      saveTimers.set(
        slot,
        setTimeout(() => {
          saveTimers.delete(slot)
          pushSave(slot)
        }, SAVE_DEBOUNCE_MS)
      )
    },

    /** Връща последния запис – по-новия от браузъра и облака. */
    async load(slot = 'main') {
      let local = readJson(store, saveKey(slot))
      if (!local && state.connected && state.profile?.is_owner) {
        // прогрес отпреди свързването с хъба (гост режим) – прехвърля се към основния профил
        const guest = readJson(store, `gbh.save.${cfg.book}.local.${slot}`)
        if (guest) {
          local = guest
          store.setItem(saveKey(slot), JSON.stringify(guest))
        }
      }
      if (!state.cloud) return local?.data ?? null
      try {
        const { saves } = await call('progress.get', { slot })
        const remote = saves?.[0]
        if (remote && (!local || new Date(remote.client_updated_at) > new Date(local.at))) {
          store.setItem(saveKey(slot), JSON.stringify({ data: remote.data, at: remote.client_updated_at }))
          return remote.data
        }
        if (local && (!remote || new Date(local.at) > new Date(remote.client_updated_at))) pushSave(slot)
      } catch (e) {
        emit('error', { error: e })
      }
      return local?.data ?? null
    },

    /** Изтрива прогреса (бутон „Започни отначало“). */
    async reset(slot = 'main') {
      store.removeItem(saveKey(slot))
      if (state.cloud) {
        await call('progress.put', { slot, data: {}, client_updated_at: new Date().toISOString(), force: true }).catch(() => {})
      }
    },

    /** Открит край. Връща { found, total, new } или null, когато книгата не е свързана с хъба. */
    async ending(id) {
      const k = `gbh.endings.${cfg.book}.${profileKey()}`
      const local = new Set(readJson(store, k) ?? [])
      local.add(id)
      store.setItem(k, JSON.stringify([...local]))
      if (!state.stats) return null
      try {
        const r = await call('ending', { id })
        markEndingSent(id)
        return r
      } catch (e) {
        emit('error', { error: e })
        return null
      }
    },

    /**
     * „Докъде си стигнал“ – показва се в профила в хъба до книгата.
     *   gbh.status('Глава 4: Пристанището', 40)
     *   gbh.status({ label: 'Глава 4', label_en: 'Chapter 4', percent: 40 })
     * Праща се най-много веднъж на 3 секунди (последното печели).
     */
    status(label, percent) {
      const s = typeof label === 'object' && label !== null ? label : { label, percent }
      const body = {}
      if (s.label != null) body.label = String(s.label).slice(0, 120)
      if (s.label_en != null) body.label_en = String(s.label_en).slice(0, 120)
      if (s.percent != null && Number.isFinite(Number(s.percent))) body.percent = Math.max(0, Math.min(100, Math.round(Number(s.percent))))
      if (!('label' in body) && !('percent' in body)) return
      try {
        store.setItem(`gbh.status.${cfg.book}.${profileKey()}`, JSON.stringify(body))
      } catch {
        /* няма място */
      }
      if (!state.stats) return
      clearTimeout(statusTimer)
      statusTimer = setTimeout(() => call('status', body, { keepalive: true }).catch((e) => emit('error', { error: e })), 3000)
    },

    /** Откритите краища на това устройство (работи и без абонамент). */
    localEndings() {
      return readJson(store, `gbh.endings.${cfg.book}.${profileKey()}`) ?? []
    },

    chapter(ref) {
      enqueue({ kind: 'chapter', ref: String(ref) })
    },

    task(ref, correct) {
      enqueue({ kind: 'task', ref: String(ref), correct: !!correct })
    },

    /** Книгата е завършена. score 0–100 по желание. Връща { id, certificate_url } или null.
     *  certificate_url има само при абонамент (и само за книгите със сертификат). */
    async complete(score) {
      if (!state.stats) return null
      await flush()
      try {
        return await call('complete', score === undefined ? {} : { score })
      } catch (e) {
        emit('error', { error: e })
        return null
      }
    },

    /** Имената за страницата „Благодарим на“ (абонати, които са се съгласили). */
    async credits() {
      try {
        return (await call('credits')).credits ?? []
      } catch {
        return []
      }
    },

    /** Линк към хъба, напр. gbh.hubUrl('/pricing') за бутон „Запази в облака“. */
    hubUrl(path = '/') {
      return cfg.hubUrl ? cfg.hubUrl + (path.startsWith('/') ? path : '/' + path) : null
    },

    /** gbh.on('change' | 'error' | '*', fn) → функция за отписване */
    on(event, fn) {
      const wrapped = (e) => (event === '*' || e.type === event) && fn(e)
      listeners.add(wrapped)
      return () => listeners.delete(wrapped)
    }
  }

  return api
}

export const gbh = createGbh()
export default gbh
