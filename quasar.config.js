// Quasar config - The Gateway / Порталът
import { defineConfig } from '#q-app'

export default defineConfig(() => {
  return {
    boot: ['gbh', 'fonts', 'i18n'],
    css: ['app.scss'],
    extras: ['material-icons'],

    build: {
      // <gbh-hub-link> е custom element от gamebookhub.com/embed/hub-link.js
      viteVuePluginOptions: {
        template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('gbh-') } }
      },
      target: { browser: ['es2022', 'firefox115', 'chrome115', 'safari15'] },
      vueRouterMode: 'hash',
      publicPath: './',
      chunkSizeWarningLimit: 2000
    },

    devServer: { open: false },

    framework: {
      config: { dark: true },
      iconSet: 'material-icons',
      plugins: ['Notify', 'Dialog']
    },

    animations: []
  }
})
