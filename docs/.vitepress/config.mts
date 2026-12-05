import { defineConfig, type DefaultTheme } from 'vitepress'
import { discoverSubjects } from './subjects.mts'
import { localAdminSyncPlugin } from './local-admin-plugin.mts'

const base = process.env.VITEPRESS_BASE || '/'
const isTestMode = process.env.VITE_TEST_MODE === 'true'
const discoveredSubjects = discoverSubjects()

const sidebar: DefaultTheme.SidebarItem[] = [
  {
    text: 'PTSI-Hub',
    items: [
      { text: 'Accueil', link: '/' }
    ]
  },
  ...discoveredSubjects.map((subject) => ({
    text: subject.label,
    link: subject.link,
    collapsed: true,
    items:
      subject.themes.length > 0
        ? subject.themes.map((theme) => ({
            text: theme.name,
            collapsed: false,
            items: theme.items.map(({ text, link }) => ({ text, link }))
          }))
        : subject.items.map(({ text, link }) => ({ text, link }))
  }))
]

function normalizePageLink(relativePath: string): string {
  const withoutMd = relativePath.replace(/\.md$/, '')
  if (withoutMd === 'index') return '/'
  if (withoutMd.endsWith('/index')) return '/' + withoutMd.slice(0, -'index'.length)
  return '/' + withoutMd
}

export default defineConfig({
  lang: 'fr-FR',
  title: 'PTSI-Hub',
  description: 'Fiches synthétiques, méthodes et simulateurs interactifs pour la PTSI.',
  base,
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}logo.svg` }]
  ],

  markdown: {
    math: true
  },

  vite: {
    define: {
      __PTSI_TEST_MODE__: JSON.stringify(isTestMode)
    },
    plugins: [localAdminSyncPlugin()]
  },

  // Injecte automatiquement les chapitres sur les index matières et borne Précédent / Suivant par matière
  transformPageData(pageData) {
    const currentLink = normalizePageLink(pageData.relativePath)

    if (currentLink === '/' || currentLink === '/admin') {
      pageData.frontmatter.prev = false
      pageData.frontmatter.next = false
      return
    }

    const subjectsSnapshot = process.env.NODE_ENV === 'production' ? discoveredSubjects : discoverSubjects()

    const matchingSubjectIndex = subjectsSnapshot.find((s) => s.link === currentLink)
    if (matchingSubjectIndex) {
      pageData.frontmatter.prev = false
      pageData.frontmatter.next = false
      pageData.frontmatter.chapters = matchingSubjectIndex.items
      pageData.frontmatter.themes = matchingSubjectIndex.themes
      return
    }

    for (const subject of subjectsSnapshot) {
      const idx = subject.items.findIndex((item) => item.link === currentLink)
      if (idx !== -1) {
        pageData.frontmatter.prev = idx > 0
          ? { text: subject.items[idx - 1].text, link: subject.items[idx - 1].link }
          : false
        pageData.frontmatter.next = idx < subject.items.length - 1
          ? { text: subject.items[idx + 1].text, link: subject.items[idx + 1].link }
          : false
        pageData.frontmatter.subjectName = subject.label
        pageData.frontmatter.subjectLink = subject.link
        pageData.frontmatter.isChapter = true
        return
      }
    }
  },

  themeConfig: {
    logo: '/logo.svg',
    // Barre supérieure épurée : navigation centralisée dans la barre latérale
    nav: [],
    sidebar,

    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: 'Rechercher',
            buttonAriaLabel: 'Rechercher dans PTSI-Hub'
          },
          modal: {
            displayDetails: 'Afficher le détail',
            resetButtonTitle: 'Effacer la recherche',
            backButtonTitle: 'Fermer la recherche',
            noResultsText: 'Aucun résultat pour',
            footer: {
              selectText: 'sélectionner',
              navigateText: 'naviguer',
              closeText: 'fermer'
            }
          }
        }
      }
    },

    outline: {
      level: [2, 3],
      label: 'Sur cette page'
    },

    docFooter: {
      prev: 'Chapitre précédent',
      next: 'Chapitre suivant'
    },

    lastUpdated: {
      text: 'Mis à jour le'
    },

    darkModeSwitchLabel: 'Apparence',
    lightModeSwitchTitle: 'Passer en mode clair',
    darkModeSwitchTitle: 'Passer en mode sombre',
    sidebarMenuLabel: 'Matières',
    returnToTopLabel: 'Haut de page'
  }
})
