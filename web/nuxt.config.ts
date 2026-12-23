// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/ui',
    '@vueuse/nuxt'
  ],

  devtools: {
    enabled: false
  },

  css: ['~/assets/css/main.css'],

  // 后端 NestJS 默认跑在 3000，前端 dev 用 3001 避免端口冲突
  devServer: {
    port: 3001
  },

  // 同源 /api/* 代理到 NestJS 后端
  routeRules: {
    '/api/**': {
      proxy: 'http://localhost:3000/api/**'
    }
  },

  compatibilityDate: '2025-01-01',

  ui: {
    fonts: false
  },

  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'Boss 岗位统计 - 管理后台',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Boss 直聘岗位数据可视化与分析平台' }
      ]
    }
  }
})
