# Configuration Backend Gratuit Supabase (Piste C2 — Budget `0 €`)

Ce document décrit la mise en place du stockage dynamique (base PostgreSQL, authentification auteur unique et fichiers `.apkg`/`.pdf`) sur l'offre gratuite Supabase, conformément à `SPEC.md` §3.2.1.

---

## 1. Quotas de l'offre gratuite (`0 €`, sans carte bancaire)

| Ressource | Plafond offre gratuite Supabase | Garde-fou PTSI-Hub appliqué |
| :--- | :--- | :--- |
| Base PostgreSQL | `500 Mo` | Contenus texte/LaTeX légers (`jsonb` + métadonnées) |
| Stockage fichiers (`Storage`) | `1 Go` | Bucket unique `ptsi-files`, suppression des anciens fichiers remplacés |
| Taille maximale par fichier | `50 Mo` | Validation client stricte : `.pdf <= 15 Mo`, `.apkg <= 25 Mo` ; limite bucket `25 Mo` |
| Authentification | `50 000 MAU` | 1 seul compte auteur, inscription publique (`sign-up`) désactivée |
| Bande passante / Egress | `5 Go / mois` | Bundle statique hébergé séparément (ex. GitHub Pages / Cloudflare Pages, `0 €`) |

> **Point d'attention** : sur l'offre gratuite Supabase, un projet inactif pendant 7 jours consécutifs est mis en pause et peut être réactivé gratuitement depuis le tableau de bord Supabase.

---

## 2. Procédure de mise en place

1. **Créer un projet gratuit** sur Supabase (plan *Free*, `0 €`).
2. **Appliquer le schéma et les politiques RLS** :
   - Ouvrir **SQL Editor** dans Supabase.
   - Exécuter l'intégralité du fichier [`supabase/schema.sql`](../supabase/schema.sql).
3. **Désactiver l'inscription publique (obligatoire)** :
   - Aller dans **Authentication > Providers > Email**.
   - Désactiver **Allow new users to sign up**.
4. **Créer l'unique compte auteur et l'enregistrer dans `public.app_authors`** :
   - Aller dans **Authentication > Users > Add user > Create new user** (e-mail + mot de passe fort, case *Auto Confirm User* cochée).
   - Copier l'UUID de l'utilisateur créé, puis exécuter dans le SQL Editor :
     ```sql
     insert into public.app_authors (user_id)
     values ('<UUID_DU_COMPTE_AUTEUR>');
     ```
5. **Configurer les variables d'environnement du frontend** :
   - Copier `.env.example` vers `.env.local` (jamais commité dans Git) ou définir ces variables dans l'hébergeur statique :
     - `VITE_SUPABASE_URL` : URL du projet (`https://<ref>.supabase.co`)
     - `VITE_SUPABASE_ANON_KEY` : clé publique `anon` (jamais la clé `service_role`)
     - `VITE_SUPABASE_STORAGE_BUCKET` : `ptsi-files` (valeur par défaut)

---

## 3. Migration SQL idempotente (ordre déterministe `sort_order`)

Pour une instance Supabase créée avant l'ajout de `sort_order` sur `public.chapters`, exécuter le script idempotent suivant dans le **SQL Editor** (ou ré-exécuter intégralement `supabase/schema.sql`) :

```sql
alter table public.chapters
  add column if not exists sort_order integer not null default 0;

create index if not exists idx_subjects_sort_order
  on public.subjects (sort_order);

create index if not exists idx_themes_sort_order
  on public.themes (subject_id, sort_order);

create index if not exists idx_chapters_sort_order
  on public.chapters (subject_id, sort_order);

-- Optionnel : initialiser un ordre séquentiel par matière sur les chapitres déjà en base
with ranked as (
  select
    id,
    row_number() over (partition by subject_id order by created_at asc, title asc) - 1 as pos
  from public.chapters
)
update public.chapters c
set sort_order = ranked.pos
from ranked
where c.id = ranked.id
  and c.sort_order = 0;
```

---

## 4. Garanties de sécurité côté serveur

- **Aucun secret côté client** : seule la clé publique `anon` est exposée dans le bundle ; aucun mot de passe ni clé `service_role` n'est présent dans le dépôt.
- **Invisibilité stricte des brouillons** : la politique RLS `chapters_anon_read_published` interdit toute lecture (`SELECT`) des lignes `status = 'draft'` aux requêtes anonymes, y compris en appel direct à l'API REST.
- **Écriture verrouillée sur l'auteur unique** : toutes les politiques `INSERT` / `UPDATE` / `DELETE` sur `subjects`, `themes`, `chapters` et `storage.objects` exigent `public.is_author()` (`auth.uid()` présent dans `public.app_authors`).
- **Mode hors-ligne / CI** : lorsque `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` est absent, le client bascule automatiquement sur le catalogue local statique de démonstration afin que `npm test` et `npm run build` passent sans réseau.
