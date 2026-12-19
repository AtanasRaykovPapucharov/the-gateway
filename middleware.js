// =====================================================================
// Game Book Hub – защита на книга-игра (Vercel Routing Middleware)
//
// Сложи този файл в КОРЕНА на всеки проект с книга (до package.json)
// и добави в него зависимостите:  npm i jose @vercel/functions
//
// Env променливи във Vercel проекта на книгата:
//   BOOK_SLUG          – slug-ът от таблицата books (напр. scischool)
//   HUB_URL            – адресът на хъба, напр. https://gamebookhub.com
//   BOOK_TOKEN_SECRET  – същата стойност като в Supabase secrets
//   GBH_GUARD_DISABLED – (по желание) "true" за Preview deployments
//   BOOK_PUBLIC_URL    – (когато книгата се отваря като път на хъба) публичният ѝ адрес,
//                        напр. https://gamebookhub.com/theledger – тогава пренасочванията
//                        и бисквитката са под този път, а не на служебния домейн на книгата
//   SUPABASE_URL       – (по желание) адресът на Supabase проекта, напр. https://xxxx.supabase.co
//   SUPABASE_ANON_KEY  – (по желание) публичният anon ключ (същият като QCLI_SUPABASE_ANON_KEY на хъба)
//                        С тези две пазачът пита хъба дали книгата е „без вход“ (Админ → Настройки →
//                        „Достъп до книгите“) и тогава я пуска свободно. Без тях – винаги иска вход.
//   GBH_CANONICAL_REDIRECT – (по желание) "false" изключва пренасочването от служебния адрес (виж 0. по-долу)
//
// Как работи:
//   0. С BOOK_PUBLIC_URL: който отвори книгата направо на служебния адрес (напр. https://vanda-wild.vercel.app/…),
//      се пренасочва към публичния (https://gamebookhub.com/vandawild/…) – и при книгите „без вход“.
//      Отворена през хъба, книгата получава x-forwarded-host: gamebookhub.com и не се пренасочва.
//   1. Хъбът праща потребителя към  https://книга/?gbh_token=<JWT, 2 мин>
//   2. Тук проверяваме подписа и поставяме HttpOnly бисквитка gbh_session
//      (валидна докато е валиден абонаментът/пробният период, макс. 12 ч.)
//   3. Всяка следваща заявка се пуска само с валидна бисквитка.
//   4. Без бисквитка → пренасочване към хъба (/play/<slug>), който проверява
//      абонамента и връща потребителя обратно с нов токен.
//   5. ?gbh_api=… (токенът за облачния прогрес) никога не остава в адресната лента:
//      махаме го от адреса и го слагаме в бисквитка gbh_api (под пътя на книгата),
//      откъдето SDK-то на книгата го чете (book-sdk/gbh.js).
// =====================================================================

import { jwtVerify, SignJWT } from 'jose'
import { next } from '@vercel/functions'

export const config = {
  // Пускаме иконите/манифеста свободно (нужни за "Add to Home Screen")
  matcher: '/((?!favicon\\.ico|favicon\\.svg|robots\\.txt|icons/|manifest\\.json|manifest\\.webmanifest|sw\\.js).*)'
}

const COOKIE = 'gbh_session'
const ISSUER = 'game-book-hub'

function getCookie(request, name) {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return null
}

function isPageRequest(request) {
  if (request.method !== 'GET') return false
  const h = request.headers
  // навигация на браузъра – по Accept или по Sec-Fetch-* (някои проксита/браузъри не пращат text/html)
  return (h.get('accept') || '').includes('text/html') || h.get('sec-fetch-dest') === 'document' || h.get('sec-fetch-mode') === 'navigate'
}

/** адрес от env: без https:// → добавяме го; без / накрая; невалиден → '' (и ред в Logs) */
function envUrl(name) {
  let v = String(process.env[name] || '').trim().replace(/\/+$/, '')
  if (!v) return ''
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`
  try {
    return new URL(v).toString().replace(/\/+$/, '')
  } catch {
    console.warn(`[book-guard] ${name} is not a valid URL: "${process.env[name]}"`)
    return ''
  }
}

// Ниво на достъп от хъба: 'open' (без вход) | 'login' | 'paid'. Кеш 60 с в паметта.
const GATE_TTL = 60_000
let gateCache = { at: 0, value: '' }
async function bookGate(slug) {
  const base = envUrl('SUPABASE_URL')
  const key = String(process.env.SUPABASE_ANON_KEY || '').trim()
  if (!base || !key) return 'login'
  if (gateCache.value && Date.now() - gateCache.at < GATE_TTL) return gateCache.value
  try {
    const r = await fetch(`${base}/rest/v1/rpc/book_gate`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: slug }),
      signal: AbortSignal.timeout(2500)
    })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const v = await r.json()
    gateCache = { at: Date.now(), value: ['open', 'login', 'paid'].includes(v) ? v : 'login' }
    return gateCache.value
  } catch (e) {
    // при проблем – последното известно, иначе „с вход“ (по-сигурното)
    console.warn(`[book-guard] book_gate check failed: ${e?.message || e}`)
    return gateCache.value || 'login'
  }
}

export default async function middleware(request) {
  try {
    return await guard(request)
  } catch (e) {
    // никога безлично 500 (MIDDLEWARE_INVOCATION_FAILED) – причината е във Vercel → Logs, търси „[book-guard]“
    console.error('[book-guard] crash:', e)
    return new Response(`Book guard error: ${e?.message || e}`, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}

// 0) служебен адрес (*.vercel.app) → публичният адрес на книгата в хъба
const LOOP_MARK = 'gbh_c'
function canonicalRedirect(request) {
  const pub = envUrl('BOOK_PUBLIC_URL')
  if (!pub || process.env.GBH_CANONICAL_REDIRECT === 'false' || process.env.VERCEL_ENV === 'preview') return null
  if (!isPageRequest(request)) return null // файловете (JS, CSS, картинки) се отдават и така
  const url = new URL(request.url)
  const h = request.headers
  // при rewrite от хъба Vercel праща оригиналния адрес в x-forwarded-host
  const seen = String(h.get('x-forwarded-host') || h.get('host') || url.host).split(',')[0].trim().toLowerCase()
  const pubHost = new URL(pub).host.toLowerCase()
  if (seen === pubHost || !seen.endsWith('.vercel.app')) return null
  // защита от цикъл: ако вече сме пренасочили веднъж и пак сме тук, хъбът не праща x-forwarded-host
  if (url.searchParams.has(LOOP_MARK)) {
    console.warn(`[book-guard] canonical redirect skipped – request via ${seen} came back (x-forwarded-host missing?). Set GBH_CANONICAL_REDIRECT=false.`)
    return null
  }
  url.searchParams.set(LOOP_MARK, '1')
  return new Response(null, { status: 302, headers: { Location: `${pub}${url.pathname}${url.search}`, 'Cache-Control': 'no-store' } })
}

/** махаме маркера gbh_c от адреса (идва само от горното пренасочване) */
function stripLoopMark(request) {
  const url = new URL(request.url)
  if (!isPageRequest(request) || !url.searchParams.has(LOOP_MARK)) return null
  const h = request.headers
  const seen = String(h.get('x-forwarded-host') || h.get('host') || url.host).split(',')[0].trim().toLowerCase()
  if (seen.endsWith('.vercel.app')) return null // пак сме на служебния адрес – оставяме, за да не се завърти цикъл
  url.searchParams.delete(LOOP_MARK)
  const pub = envUrl('BOOK_PUBLIC_URL')
  return new Response(null, { status: 302, headers: { Location: pub ? `${pub}${url.pathname}${url.search}` : url.toString(), 'Cache-Control': 'no-store' } })
}

async function guard(request) {
  const canon = canonicalRedirect(request) || stripLoopMark(request)
  if (canon) return canon

  if (process.env.GBH_GUARD_DISABLED === 'true') {
    // пазачът е изключен (Preview) – но пропускът от хъба пак не остава в адреса
    const u = new URL(request.url)
    if (isPageRequest(request) && (u.searchParams.has('gbh_token') || u.searchParams.has('gbh_api'))) {
      u.searchParams.delete('gbh_token')
      u.searchParams.delete('gbh_api')
      const pub = envUrl('BOOK_PUBLIC_URL')
      return new Response(null, { status: 302, headers: { Location: pub ? `${pub}${u.pathname}${u.search}` : u.toString(), 'Cache-Control': 'no-store' } })
    }
    return next()
  }

  const slug = String(process.env.BOOK_SLUG || '').trim()
  const hub = envUrl('HUB_URL')
  const rawSecret = process.env.BOOK_TOKEN_SECRET
  if (!slug || !hub || !rawSecret) {
    const missing = [!slug && 'BOOK_SLUG', !hub && 'HUB_URL', !rawSecret && 'BOOK_TOKEN_SECRET'].filter(Boolean).join(', ')
    console.error(`[book-guard] not configured – missing: ${missing}`)
    return new Response(`Book guard is not configured – missing: ${missing}`, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
  const secret = new TextEncoder().encode(rawSecret)
  const url = new URL(request.url)
  // книгата под път на хъба (rewrite): тук пристига вече без префикса (/theledger/x → /x)
  const pub = envUrl('BOOK_PUBLIC_URL')
  const cookiePath = pub ? new URL(pub).pathname || '/' : '/'
  const publicUrl = (u) => (pub ? `${pub}${u.pathname}${u.search}` : u.toString())

  // ?gbh_api=… → бисквитка gbh_api, а адресът – без него (за да не се вижда и споделя)
  const api = url.searchParams.get('gbh_api')
  url.searchParams.delete('gbh_api')
  const apiCookie = api
    ? `gbh_api=${encodeURIComponent(api)}; Path=${cookiePath}; Max-Age=${7 * 24 * 3600}; Secure; SameSite=Lax`
    : ''

  // 1) Идваме от хъба с краткотраен токен
  const handoff = url.searchParams.get('gbh_token')
  if (handoff) {
    url.searchParams.delete('gbh_token')
    try {
      const { payload } = await jwtVerify(handoff, secret, {
        issuer: ISSUER,
        audience: slug,
        algorithms: ['HS256']
      })
      if (payload.typ !== 'handoff') throw new Error('wrong token type')

      const now = Math.floor(Date.now() / 1000)
      const exp = Math.max(now + 60, Number(payload.sx) || now + 3600)

      const session = await new SignJWT({ typ: 'session' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(payload.sub))
        .setAudience(slug)
        .setIssuer(ISSUER)
        .setIssuedAt(now)
        .setExpirationTime(exp)
        .sign(secret)

      const headers = new Headers({ Location: publicUrl(url), 'Cache-Control': 'no-store' })
      // под пътя на книгата – иначе трите книги на един домейн си презаписват бисквитката
      headers.append('Set-Cookie', `${COOKIE}=${session}; Path=${cookiePath}; Max-Age=${exp - now}; HttpOnly; Secure; SameSite=Lax`)
      if (apiCookie) headers.append('Set-Cookie', apiCookie)
      return new Response(null, { status: 302, headers })
    } catch (e) {
      // Невалиден/изтекъл токен – обратно в библиотеката (без цикъл).
      // Причината се вижда във Vercel → проекта на книгата → Logs, търси „[book-guard]“.
      const code = e?.code || ''
      const why =
        code === 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED'
          ? 'secret mismatch – BOOK_TOKEN_SECRET differs from the one in Supabase secrets'
          : code === 'ERR_JWT_CLAIM_VALIDATION_FAILED' && e?.claim === 'aud'
            ? `wrong BOOK_SLUG – this book is "${slug}", the hub signed the token for another slug`
            : code === 'ERR_JWT_EXPIRED'
              ? 'token expired – more than 2 minutes between the hub and the book'
              : `${code || e?.name || 'error'}: ${e?.message || e}`
      console.warn(`[book-guard] gbh_token rejected (${slug}): ${why}`)
      return Response.redirect(`${hub}/library?error=book_access&book=${encodeURIComponent(slug)}`, 302)
    }
  }

  // ?gbh_api без токен (напр. запазен линк) – само чистим адреса
  if (api && isPageRequest(request)) {
    const headers = new Headers({ Location: publicUrl(url), 'Cache-Control': 'no-store' })
    headers.append('Set-Cookie', apiCookie)
    return new Response(null, { status: 302, headers })
  }

  // 2) Вече има сесия
  const cookie = getCookie(request, COOKIE)
  if (cookie) {
    try {
      const { payload } = await jwtVerify(cookie, secret, {
        issuer: ISSUER,
        audience: slug,
        algorithms: ['HS256']
      })
      if (payload.typ === 'session') return next()
    } catch {
      /* изтекла – продължаваме надолу */
    }
  }

  // 3) Книгата е „без вход“ (Админ → Настройки → „Достъп до книгите“) – пускаме свободно
  if ((await bookGate(slug)) === 'open') return next()

  // 4) Няма достъп
  if (isPageRequest(request)) {
    const back = url.pathname + url.search
    const target = new URL(`${hub}/play/${encodeURIComponent(slug)}`)
    if (back && back !== '/') target.searchParams.set('path', back)
    return Response.redirect(target.toString(), 302)
  }
  // файл/заявка без валидна сесия (не страница) – причината отива в Vercel → Logs
  const h = request.headers
  console.warn(
    `[book-guard] 401 ${url.pathname}${url.search ? ' (with query)' : ''} – ${cookie ? 'session cookie invalid/expired (BOOK_TOKEN_SECRET changed?)' : 'no session cookie'}` +
      ` | accept="${h.get('accept') || ''}" dest="${h.get('sec-fetch-dest') || ''}" mode="${h.get('sec-fetch-mode') || ''}"`
  )
  return new Response(`Unauthorized – open the book from ${hub}/play/${slug}`, {
    status: 401,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  })
}
