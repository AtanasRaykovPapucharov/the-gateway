import { defineRouter } from '#q-app'
import { createRouter, createMemoryHistory, createWebHistory, createWebHashHistory } from 'vue-router'
import routes from './routes'

// Inside an embedded/sandboxed frame the URL hash can't be relied upon, so the
// router keeps its location in memory there; on a normal site (e.g. Vercel) it uses the hash.
function embedded () {
  try { return window.self !== window.top } catch (e) { return true }
}

export default defineRouter(function () {
  const createHistory = import.meta.env.QUASAR_SERVER || embedded()
    ? createMemoryHistory
    : (import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history' ? createWebHistory : createWebHashHistory)

  return createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE)
  })
})
