# Nouvelle base Supabase de l'app iPhone

L'ancien projet Supabase (`offljasjewmrtixysvix`, compte de Doran) ne répond plus : il a été mis en pause
faute d'activité. L'app iPhone repart sur un projet Supabase **vierge, au nom d'Alexis**.
Aucune donnée de l'ancienne app n'y est reprise (comptes, Yermats, vidéos, bars).

Les migrations de ce dossier ont été vérifiées sur une base PostgreSQL vierge : elles s'appliquent toutes,
la base démarre vide avec uniquement les formats **25 cl** et **50 cl**, et l'inscription crée bien le profil.

---

## 1. Créer le projet (supabase.com, ~2 min)

1. supabase.com/dashboard → **New project**
2. Nom : `yermat`, région : **Europe (Paris ou Francfort)**, mot de passe de base : un mot de passe fort, gardé dans ton gestionnaire
3. Noter la **référence du projet** (les 20 lettres de l'URL `https://<ref>.supabase.co`)

## 2. Appliquer le schéma et déployer les fonctions (terminal, dossier Yermat, branche `apple-hydratation`)

```bash
git pull
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase functions deploy
```

`login` ouvre le navigateur ; `link` demande le mot de passe de base choisi à l'étape 1.

## 3. Secrets des fonctions (Dashboard → Edge Functions → Secrets)

| Nom | Valeur |
|---|---|
| `GOOGLE_MAPS_API_KEY` | la clé Google Maps (même valeur que `EXPO_PUBLIC_GOOGLE_MAPS_KEY` dans Expo) |
| `DEMO_REVIEWER_EMAIL` | `appreview.test@yermat.app` |
| `DEMO_REVIEWER_OTP` | `126224` |

`SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis automatiquement.

## 4. Tâches planifiées (notifications, médailles du mois)

Dashboard → **SQL Editor**, en remplaçant les deux valeurs (la clé `service_role` est dans
Project Settings → API Keys → *Legacy API keys*) :

```sql
select vault.create_secret('https://<ref>.supabase.co', 'project_url');
select vault.create_secret('<clé service_role>', 'service_role_key');
```

## 5. Connexion par e-mail (Authentication)

- **Sign In / Providers → Email** : activé · *Email OTP Length* = **6** · *Email OTP Expiration* = 600 s
- **Emails → Templates** : dans **Magic Link** *et* **Confirm signup**, le corps doit contenir le code :
  `Ton code Yermat : <strong>{{ .Token }}</strong>` (sans lien seul : l'app attend un code à 6 chiffres)
- **Emails → SMTP Settings** : brancher un vrai serveur d'envoi (par ex. le SMTP de Brevo). Sans ça,
  Supabase n'envoie que quelques e-mails par heure, et uniquement aux membres de l'équipe.
- **URL Configuration** : ajouter `yermat://` dans *Redirect URLs*
- **Users → Add user** : créer `appreview.test@yermat.app` (compte de démo Apple, e-mail confirmé)

## 6. Brancher l'app sur la nouvelle base (expo.dev → projet yermat → Environment variables)

Pour les environnements **production** et **preview** :

| Variable | Valeur |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | la clé **anon** (Project Settings → API Keys → *Legacy API keys*) |

Utiliser la clé *legacy* `anon` (un JWT `eyJ…`) et non la nouvelle clé `sb_publishable_…` :
les fonctions sont déployées avec la vérification JWT par défaut, qui attend ce format.

Ces variables sont intégrées au moment du build : **il faut un nouveau build** pour que l'app les prenne
(`npx eas-cli build -p ios --profile production --auto-submit`).

## 7. Après ta première connexion dans l'app : te donner le rôle admin

SQL Editor :

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'alexis.marconnet@hotmail.fr';
```

## 8. Points d'eau

La carte démarre vide : les utilisateurs ajoutent les points d'eau. Avant la soumission à Apple,
en ajouter quelques-uns (et 2 ou 3 Yermats de démo avec une bouteille d'eau transparente) pour que le
relecteur ne tombe pas sur une app vide.
