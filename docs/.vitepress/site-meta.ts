export interface SubjectDefinition {
  id: 'maths' | 'physique' | 'si' | 'info' | 'francais-philo'
  label: string
  code: string
  link: string
}

/**
 * Paramètres du dépôt GitHub relié à PTSI-Hub.
 * À renseigner une seule fois (ex. owner: 'ton-pseudo', repo: 'ptsi-hub')
 * pour activer le bouton « Signaler une erreur » et pré-remplir /admin.
 */
export const GITHUB_CONFIG = {
  owner: 'dbclem',
  repo: 'ptsi-hub',
  branch: 'main'
} as const

export const SUBJECTS: SubjectDefinition[] = [
  { id: 'maths', label: 'Maths', code: '01 · MAT', link: '/maths/' },
  { id: 'physique', label: 'Physique', code: '02 · PHY', link: '/physique/' },
  { id: 'si', label: 'SII', code: '03 · SII', link: '/si/' },
  { id: 'info', label: 'Info', code: '04 · INF', link: '/info/' },
  { id: 'francais-philo', label: 'Français-Philo', code: '05 · FRP', link: '/francais-philo/' }
]
