# CoolestKidz — Déploiement Vercel + Supabase

## Étape 1 : Créer le projet Supabase (gratuit)

1. Va sur **https://supabase.com** et crée un compte
2. Clique sur **New Project**
3. Choisis un nom (ex: `coolestkidz`), un mot de passe fort pour la base, et une région (Europe ou la plus proche)
4. Attends 1-2 minutes que le projet soit prêt

## Étape 2 : Créer la table des articles

1. Dans ton projet Supabase, va dans **SQL Editor** (menu de gauche)
2. Clique sur **New query**
3. Ouvre le fichier `supabase-setup.sql` de ce dossier
4. Copie tout le contenu et colle-le dans l’éditeur
5. Clique sur **Run**

Tu dois voir « Success ». La table `products` est créée avec quelques articles d’exemple.

## Étape 3 : Récupérer les clés API

1. Va dans **Project Settings** (icône engrenage) → **API**
2. Copie :
   - **Project URL** (ex: `https://abcdefgh.supabase.co`)
   - **anon public** key (une longue clé qui commence par `eyJ...`)

## Étape 4 : Configurer le site

1. Ouvre le fichier `config.js`
2. Remplace :
```js
SUPABASE_URL: "https://TON-PROJET.supabase.co",
SUPABASE_ANON_KEY: "TON_ANON_KEY_ICI",
```
par tes vraies valeurs.

3. Il n’y a **pas** de mot de passe admin dans `config.js` : la connexion admin passe par Supabase Auth (voir « Sécurité » plus bas).

## Étape 5 : Déployer sur Vercel

### Méthode simple (recommandée)

1. Va sur **https://vercel.com** et connecte-toi (avec GitHub de préférence)
2. Clique sur **Add New Project**
3. Importe le dossier `coolestkidz` (ou pousse-le sur un repo GitHub puis importe le repo)
4. Laisse les réglages par défaut (Framework Preset : Other / Vite / etc. → choisis **Other**)
5. Clique sur **Deploy**

Vercel va te donner une URL du type :  
`https://coolestkidz-xxxx.vercel.app`

### Méthode avec GitHub (meilleure pour les mises à jour)

1. Crée un repo GitHub et pousse le dossier `coolestkidz`
2. Sur Vercel → Import Project → sélectionne le repo
3. Deploy

## Étape 6 : Tester

- **Site public** : `https://ton-site.vercel.app`
- **Admin** : `https://ton-site.vercel.app/admin.html`  
  Connexion : email + mot de passe du compte admin créé dans Supabase (voir « Sécurité »)

---

## Fichiers importants

| Fichier | Rôle |
|---------|------|
| `index.html` | Site vitrine public |
| `admin.html` | Panneau d’administration |
| `config.js` | Clés Supabase (publiques) |
| `styles.css` | Design |
| `script.js` | Logique du site public |
| `logo.png` | Logo |
| `supabase-setup.sql` | Script pour créer la table |
| `api/produit.js` | Fiche article `/p/:id` avec aperçu WhatsApp / réseaux sociaux |
| `api/og-image.js` | Photo d’un article servie en vraie image `/img/:id.jpg` (vignettes + aperçus) |
| `api/sitemap.js` | Plan du site `/sitemap.xml` pour Google |
| `vercel.json` | Adresses courtes + en-têtes de sécurité (CSP, anti-iframe…) |
| `vendor/` | Bibliothèque Supabase, version figée hébergée sur le site |
| `fonts/` | Polices Archivo et Inter hébergées sur le site (licence OFL) |
| `404.html` | Page « introuvable » |
| `robots.txt` | Indique à Google de ne pas indexer l’admin |

## Charte graphique

| Élément | Valeur |
|---------|--------|
| Noir | `#0B0B0B` |
| Blanc | `#FFFFFF` |
| Os (fonds clairs) | `#F4F2EE` |
| Rouge cramoisi (logo) | `#C8141C` |
| Titres | Archivo, majuscules |
| Texte | Inter |

Toutes les couleurs sont définies en haut de `styles.css` (`:root`).

## Sécurité (important) — compte admin

La protection est faite **dans la base Supabase** : tout le monde peut lire, mais seuls les comptes déclarés admin peuvent ajouter / modifier / supprimer. Un visiteur qui récupère la clé de `config.js` ne peut plus rien casser.

### 1. Créer le compte admin
1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**
2. Mets ton email et un mot de passe fort, coche **Auto Confirm User**
3. Supabase → **Authentication** → **Sign In / Providers** → désactive **Allow new users to sign up** (personne d’autre ne peut créer de compte)

### 2. Verrouiller la base
1. Ouvre `secure-admin.sql`, remplace `REMPLACE-PAR-TON-EMAIL@exemple.com` par l’email du compte créé
2. Supabase → **SQL Editor** → colle le fichier → **Run**
3. La dernière ligne doit afficher ton email. Sinon, l’email ne correspond pas au compte.

### Ajouter un autre admin plus tard
Crée le compte (étape 1), puis dans le SQL Editor :
```sql
insert into admin_users (user_id, email)
select id, email from auth.users where email = 'autre@exemple.com';
```

### Retirer un admin
```sql
delete from admin_users where email = 'autre@exemple.com';
```
