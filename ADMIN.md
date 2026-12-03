# Guide d'administration — PTSI-Hub

Ce guide résume la mise en ligne initiale, la publication depuis l'interface intégrée **`/admin`** (PC ou téléphone) et la gestion des sous-admins.

---

## 1. Mise en ligne initiale (une seule fois)

1. Crée un dépôt **public** sur GitHub (ex. `ptsi-hub`).
2. Renseigne ton nom d'utilisateur et le nom du dépôt dans `docs/.vitepress/site-meta.ts` :
   ```ts
   export const GITHUB_CONFIG = {
     owner: 'ton-pseudo',
     repo: 'ptsi-hub',
     branch: 'main'
   } as const
   ```
   *(Cela active automatiquement le bouton **Signaler une erreur** en bas des chapitres et pré-remplit la page `/admin`.)*
3. Envoie le projet sur GitHub (`main`), puis va dans **Settings → Pages → Build and deployment → Source : GitHub Actions**.
4. Ton site est publié automatiquement à chaque mise à jour (`https://<ton-pseudo>.github.io/<nom-du-depot>/`).

---

## 2. Se connecter à `/admin` (téléphone ou ordinateur)

Pour publier directement depuis ton site sans mot de passe stocké dans le code, crée un **Fine-grained Personal Access Token** sur GitHub :

1. Sur GitHub : **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Choisis uniquement le dépôt **PTSI-Hub** (*Only select repositories*).
3. Accorde les 2 permissions suivantes (*Repository permissions*) :
   - **Contents :** `Read and write`
   - **Pull requests :** `Read and write`
4. Copie le jeton (`github_pat_...`), ouvre **`/admin`** sur ton site (via le lien **Espace Admin** en bas de la barre latérale), puis connecte-toi.
   - Le jeton est mémorisé uniquement sur ton appareil.
   - Utilise **Déconnexion** sur un appareil partagé pour l'effacer immédiatement.

---

## 3. Publier un chapitre généré avec Gemini (en 30 secondes)

1. Ouvre **Espace Admin** (`/admin`) depuis ton téléphone ou ton PC.
2. Choisis la **Matière**, indique le **Titre** et le **Numéro d'ordre**.
3. **Colle le Markdown** (ou importe le fichier `.md`).
4. *(Optionnel)* Si tu as un simulateur HTML autonome, colle-le ou importe le `.html`, puis clique **« Insérer le bloc iframe dans le cours »**.
5. Clique **« Publier le chapitre »**.
   - La barre latérale, la page de la matière et les boutons *Chapitre précédent / suivant* se mettent à jour **automatiquement** en ~1 minute.

### Prompt prêt à l'emploi pour Gemini
> Rédige une fiche de cours de PTSI en Markdown avec formules LaTeX (`$...$` et `$$...$$`).
> Intègre les points méthodes directement au fil des notions avec la syntaxe `::: tip Point méthode ... :::`.
> N'utilise pas de liens externes cassables et garde un ton synthétique et rigoureux.

---

## 4. Ajouter des sous-admins tout en gardant le contrôle

Pour autoriser des personnes de confiance à proposer des fiches **sans pouvoir publier en direct** :

1. Sur GitHub, protège la branche `main` :
   - **Settings → Rules → Rulesets → New branch ruleset** (cible : branche par défaut `main`).
   - Coche **Require a pull request before merging** et **Require status checks to pass** (ajoute `verify`).
   - Dans **Bypass list**, ajoute uniquement **Repository admin** (toi).
2. Invite tes sous-admins dans **Settings → Collaborators** (rôle **Write** ou via un fork).
3. Ils utilisent exactement la même page **`/admin`** sur ton site : leurs fiches arrivent dans ton onglet **Validations**.
4. Tu vérifies (le robot CI vérifie automatiquement le build et la sécurité) et tu cliques **« Valider & Publier »** en 1 tap depuis ton téléphone.

---

## 5. Mode Test privé (branche `dev`)

Le dépôt fonctionne avec **2 branches** bien séparées :
- **`main` (Production)** : le site public (`https://dbclem.github.io/ptsi-hub/`), où tu ajoutes tes vrais cours via `/admin`.
- **`dev` (Mode Test privé)** : ton bac à sable pour tester de nouvelles fonctionnalités ou du design sans rien casser en ligne.

### Tester en conditions réelles (PC + téléphone sur ton Wi-Fi)
1. Passe sur la branche `dev` :
   ```powershell
   git checkout dev
   ```
2. Lance le mode test privé :
   - **Rapide (rechargement à chaud) :** `npm run test:dev`
   - **Conditions réelles (version compilée identique à la production) :** `npm run test:site`
3. Le terminal affiche deux adresses accessibles uniquement sur ton réseau local :
   - `http://localhost:...` pour ton PC,
   - `http://192.168.x.x:...` pour ton téléphone (sur le même Wi-Fi, invisible depuis internet).
4. En mode test, un bandeau **MODE TEST PRIVÉ** s'affiche en haut et `/admin` cible automatiquement la branche `dev` (impossible de modifier `main` par erreur).

### Passer une fonctionnalité validée en production (`dev → main`)
1. Pousse tes essais validés sur `dev` (`git push origin dev`) : la CI vérifie automatiquement le build sans déployer.
2. Sur GitHub, ouvre une **Pull Request `dev → main`** et clique **Merge** :
   - Les nouvelles fonctionnalités arrivent sur le site public en ~1 minute,
   - Tous les cours déjà publiés sur `main` via `/admin` sont conservés automatiquement.
3. Après la fusion, resynchronise `dev` avec `main` (`git checkout dev && git merge main`) pour repartir à jour.
