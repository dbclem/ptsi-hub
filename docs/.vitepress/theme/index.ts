import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import ChapterList from './components/ChapterList.vue'
import AdminPanel from './components/AdminPanel.vue'
import AnkiExport from './components/AnkiExport.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('ChapterList', ChapterList)
    app.component('AdminPanel', AdminPanel)
    app.component('AnkiExport', AnkiExport)
  }
} satisfies Theme
