import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DOCS_DIR = path.join(ROOT, 'docs')
const SIMS_DIR = path.join(DOCS_DIR, 'public', 'sims')
const SUBJECTS = ['maths', 'physique', 'si', 'info', 'francais-philo']

const errors = []

for (const subject of SUBJECTS) {
  const dir = path.join(DOCS_DIR, subject)
  if (!fs.existsSync(dir)) {
    errors.push(`Dossier matière manquant : docs/${subject}`)
    continue
  }

  const indexFile = path.join(dir, 'index.md')
  if (!fs.existsSync(indexFile)) {
    errors.push(`Page d'index manquante : docs/${subject}/index.md`)
  }

  const mdFiles = fs.readdirSync(dir).filter((f) => f.endsWith('.md'))
  for (const file of mdFiles) {
    const fullPath = path.join(dir, file)
    const relPath = `docs/${subject}/${file}`
    const content = fs.readFileSync(fullPath, 'utf-8')

    if (file.toLowerCase() !== 'index.md') {
      const hasFrontmatterTitle = /^---\r?\n[\s\S]*?^title:\s*.+$/m.test(content)
      const hasH1 = /^#\s+.+$/m.test(content)
      if (!hasFrontmatterTitle && !hasH1) {
        errors.push(`${relPath} : titre manquant (ajouter "title:" dans le frontmatter ou un titre "# ...").`)
      }
    }

    // Vérifie que chaque iframe possède bien sandbox="allow-scripts"
    const iframeTags = content.match(/<iframe[\s\S]*?>/gi) || []
    for (const tag of iframeTags) {
      if (!/sandbox\s*=\s*["']allow-scripts["']/i.test(tag)) {
        errors.push(`${relPath} : attribut obligatoire sandbox="allow-scripts" absent sur une balise <iframe>.`)
      }
    }

    // Vérifie que chaque simulateur /sims/*.html référencé existe
    const simMatches = content.matchAll(/\/sims\/([a-z0-9._-]+\.html)/gi)
    for (const match of simMatches) {
      const simName = match[1]
      const simPath = path.join(SIMS_DIR, simName)
      if (!fs.existsSync(simPath)) {
        errors.push(`${relPath} : simulateur introuvable docs/public/sims/${simName}.`)
      }
    }
  }
}

// Contrôle de sécurité des simulateurs HTML autonomes
if (fs.existsSync(SIMS_DIR)) {
  const simFiles = fs.readdirSync(SIMS_DIR).filter((f) => f.endsWith('.html'))
  for (const simFile of simFiles) {
    const fullPath = path.join(SIMS_DIR, simFile)
    const relPath = `docs/public/sims/${simFile}`
    const html = fs.readFileSync(fullPath, 'utf-8')

    if (/\beval\s*\(/.test(html)) {
      errors.push(`${relPath} : appel interdit à eval() détecté.`)
    }
    if (/\bnew\s+Function\b/.test(html)) {
      errors.push(`${relPath} : appel interdit à new Function détecté.`)
    }
    if (/\.innerHTML\b/.test(html)) {
      errors.push(`${relPath} : utilisation interdite de innerHTML détectée (utiliser textContent).`)
    }
  }
}

if (errors.length > 0) {
  console.error('Échec du contrôle qualité PTSI-Hub :')
  for (const err of errors) {
    console.error(` - ${err}`)
  }
  process.exit(1)
}

console.log('Contrôle qualité & sécurité PTSI-Hub : OK')
