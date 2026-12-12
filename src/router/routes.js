const routes = [
  { path: '/', name: 'menu', component: () => import('@/pages/MenuPage.vue') },
  { path: '/play/:world?', name: 'play', component: () => import('@/pages/PlayPage.vue') },
  { path: '/:catchAll(.*)*', redirect: '/' }
]
export default routes
