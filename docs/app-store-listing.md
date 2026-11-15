# Fiche App Store Connect — Yermat (soumission « hydratation »)

> Fiche à recopier dans App Store Connect pour la nouvelle soumission de la version 1.0.
> Règle d'or : **aucune mention d'alcool, de bar ou de soirée**, nulle part (fiche, captures, notes au
> relecteur, contenus visibles avec le compte de démo). Le **chrono est assumé** et présenté honnêtement,
> avec ses garde-fous : 25 et 50 cl uniquement, 3 essais par 24 h, 30 min entre deux essais, écran de
> sécurité à valider avant chaque chrono. On ne cache rien au relecteur : aucune fonction masquée.
>
> Historique des refus (App Store Connect → Vérification de l'app) : 4.3(b) « drinking game »,
> 1.4.3 et 5 « excessive drinking », 1.2 (UGC), 5.1.1(v) (suppression de compte),
> 2.3.6 (classification d'âge), 2.1 (compte de démo). Chaque point est traité ci-dessous.

---

## 0. Bloquants à lever avant de soumettre

| # | Quoi | Qui | Où |
|---|---|---|---|
| 1 | Accepter le contrat « Paid Applications Schedule » mis à jour (sinon aucune soumission possible) | Doran (titulaire du compte) | ASC → Accords, fiscalité et opérations bancaires |
| 2 | Passer Alexis **Admin** (ou App Manager) | Doran | ASC → Utilisateurs et accès |
| 3 | Pages légales de `yermat.app` : retirer « vitesse d'hydratation (en litres par seconde) » des CGU et y décrire les garde-fous du chrono, corriger le chemin de suppression de compte (« Profil → bas de page → Supprimer mon compte »), compléter les `[À COMPLÉTER]` (raison sociale, juridiction, âge minimum **15 ans**) | Projet Lovable | `/cgu`, `/confidentialite` (liées depuis l'app) |
| 4 | **Contenu visible par le relecteur** : vérifier le fil, la carte et la recherche avec le compte de démo. Supprimer (ou passer en privé) toute vidéo montrant autre chose que de l'eau, et renommer les lieux qui sont des bars | Admin | Panneau admin / Supabase |
| 5 | Redéployer les Edge Functions modifiées : `submit-performance` (garde-fous), `notify-engagement`, `notify-reaction`, `award-monthly-medals`. Les garde-fous serveur ne s'appliquent qu'aux requêtes de l'app mobile (`guardrails: true`), le site web n'est pas touché | Doran / Alexis | `supabase functions deploy <nom>` |
| 6 | Nouveau build avec la branche `apple-hydratation` | Doran / Alexis | `eas build -p ios --profile production` puis `eas submit -p ios` |
| 7 | Enregistrer les 4 vidéos d'écran sur un vrai iPhone (voir §6) | Alexis | — |

---

## 1. Informations sur l'app

| Champ | Valeur |
|---|---|
| **Nom** | `Yermat` |
| **Sous-titre** (30 car.) | `Ton hydratation entre amis` |
| **Catégorie principale** | Santé et forme |
| **Catégorie secondaire** | Réseaux sociaux |
| **Droits sur le contenu** | Pas de contenu tiers |
| **URL de la politique de confidentialité** | `https://yermat.app/confidentialite` |

---

## 2. Classification d'âge (Informations sur l'app → Classification d'âge)

Refus 2.3.6 : « Age Assurance » avait été déclaré alors qu'aucun mécanisme n'existe.

- **Alcool, tabac, drogues (usage ou références)** → **Aucun**
- **Concours** → **Aucun**
- **Contenus générés par les utilisateurs** → **Oui**
- **Messagerie / chat, fonctions de réseau social** → **Oui** (commentaires, abonnements)
- **Contrôles parentaux** → **Non** · **Age Assurance** → **Aucun**
  (la date de naissance demandée à l'inscription est une simple déclaration, pas un mécanisme d'« age assurance »)
- **Accès web sans restriction** → **Non** · **Jeux d'argent** → **Non**
- Tout le reste → **Aucun**

L'app refuse l'inscription sous 15 ans : la classification calculée par Apple doit être **égale ou inférieure**, pas supérieure.

---

## 3. Confidentialité de l'app (inchangé, à vérifier)

| Donnée | Finalité | Liée à l'utilisateur | Suivi |
|---|---|---|---|
| Adresse e-mail | Fonctionnalités de l'app | Oui | Non |
| Localisation approximative | Fonctionnalités de l'app | Oui | Non |
| Photos ou vidéos | Fonctionnalités de l'app | Oui | Non |
| Autre contenu utilisateur (commentaires) | Fonctionnalités de l'app | Oui | Non |
| Identifiant utilisateur | Fonctionnalités de l'app | Oui | Non |
| Date de naissance (autres données) | Fonctionnalités de l'app | Oui | Non |

---

## 4. Version 1.0 — page produit

### Texte promotionnel (170 car.)
```
Suis ton hydratation au quotidien, partage tes moments avec tes amis et prends l'habitude de boire de l'eau régulièrement. 💧
```

### Description
```
Yermat, c'est le suivi d'hydratation qu'on partage avec ses amis.

Boire de l'eau régulièrement, c'est une habitude simple… qu'on oublie facilement. Avec Yermat, tes amis t'y font penser — et toi aussi.

💧 PARTAGE TES MOMENTS D'HYDRATATION
Gourde au bureau, pause à la fontaine, bouteille après le sport : filme un court moment et partage-le avec tes amis.

⏱️ CHRONOMÈTRE TES YERMATS
Filme-toi en train de boire ta bouteille d'eau (25 ou 50 cl) : l'app mesure ton temps et tu le compares avec tes amis. Pour rester un jeu sain : 3 essais maximum par 24 h, 30 minutes entre deux essais, et des consignes de sécurité à valider avant chaque chrono.

📊 SUIS TA CONSOMMATION
Visualise ce que tu bois sur la journée, la semaine, le mois et l'année, directement depuis ton profil.

📅 MISE SUR LA RÉGULARITÉ
Les médailles mensuelles récompensent le nombre de jours où tu as posté un Yermat, pas la quantité bue.

🗺️ TROUVE LES POINTS D'EAU
Repère les points d'eau autour de toi sur la carte et ajoute ceux que tu connais.

👥 AVANCE AVEC TES AMIS
Abonne-toi à tes amis, encourage-les avec des Gouttes et des commentaires, et retrouve leurs moments dans ton fil.

🛡️ UNE COMMUNAUTÉ BIENVEILLANTE
Signalement des contenus, blocage des utilisateurs et modération sous 24 h. Tu peux supprimer ton compte et toutes tes données à tout moment depuis ton profil.
```

### Mots-clés (100 car., sans espaces après les virgules)
```
hydratation,eau,gourde,boire,habitude,routine,santé,bien-être,suivi,amis,partage,fontaine
```

### URLs
- **Assistance** : `https://yermat.app/support`
- **Marketing** : `https://yermat.app/`

### Captures d'écran (6,9" obligatoire : 1320 × 2868, ou 6,7" : 1290 × 2796)
Uniquement des contenus montrant **de l'eau** (gourde, bouteille d'eau, fontaine). Ordre conseillé :
1. Fil d'amis (moments d'hydratation)
2. Profil → graphique de consommation (jour / semaine / mois)
3. Carte des points d'eau
4. Écran « Nouveau Yermat » avec les consignes de sécurité et le quota d'essais
5. Médailles de régularité

Pas de verre opaque, de canette ni de gobelet : uniquement des bouteilles d'eau ou des gourdes transparentes, pour qu'on voie que c'est de l'eau.

### Copyright
`2026 Doran Gouron Le Roch`

---

## 5. Informations pour la vérification de l'app

- **Connexion requise** : Oui
- **Nom d'utilisateur** : `appreview.test@yermat.app`
- **Mot de passe** : `126224` *(code fixe, voir notes)*
- **Coordonnées** : celles de Doran (inchangées)

### Remarques (à coller telles quelles)
```
Hello,

Yermat is a social hydration tracker: users log and share short moments of drinking water (water bottle, fountain, glass of water) with friends, follow their water intake over time, and find public water points on a map. Following your previous feedback, the app concept, content and metadata have been fully reworked around healthy, regular hydration.

HOW TO SIGN IN (no email access needed)
1. On the login screen, tick the terms of use checkbox and enter: appreview.test@yermat.app
2. The app goes directly to the code screen. Enter the fixed code: 126224
3. On first launch, enter any date of birth showing an age of 15 or older.

TIMED WATER CHALLENGE AND SAFEGUARDS
Yermat lets friends time how long they take to drink a bottle of water and compare times. The app is designed so this stays safe:
- Water only, in 25 cl or 50 cl bottles. Larger formats are not available.
- Maximum 3 timed attempts per 24 hours and at least 30 minutes between two attempts, enforced server-side.
- Before every attempt, a safety screen (stop immediately in case of discomfort, limits reminder) must be acknowledged.
- No push notification about being overtaken in a ranking.
- Monthly medals reward regularity (number of distinct days with a post), never the quantity drunk.
- There is no hidden or server-activated feature: what you see in this build is the whole app.

USER-GENERATED CONTENT (Guideline 1.2)
- Terms of use (EULA, zero tolerance for objectionable content or abusive users) must be accepted with a checkbox before signing in.
- Report: "…" button on every post (feed and post detail) and on every comment.
- Block: same "…" menu → "Bloquer cet utilisateur"; their content disappears from the feed immediately and the report reaches our moderation queue.
- Reports are reviewed and acted on within 24 hours (content removed, user ejected).
Screen recordings are attached / linked below.

ACCOUNT DELETION (Guideline 5.1.1(v))
Profile tab → scroll to the bottom → "Supprimer mon compte" → confirm. The account and all its data are deleted immediately.

Screen recordings: <LIEN VERS LES VIDÉOS>

Thank you!
```

> Les remarques sont en anglais : les relecteurs lisent le français, mais l'anglais évite toute ambiguïté.
> Retirer l'ancienne mention de la boîte Gmail de démo et de son mot de passe.

---

## 6. Vidéos d'écran à joindre (demandées par Apple le 26 juin)

À enregistrer sur un **iPhone physique** (Centre de contrôle → Enregistrement de l'écran), puis à partager via un lien (iCloud Drive, Google Drive en lecture publique) dans les remarques :
1. Premier lancement → case « J'accepte les conditions d'utilisation » cochée avant connexion
2. Signalement d'une vidéo puis d'un commentaire (« … » → motif)
3. Blocage d'un utilisateur (« … » → Bloquer cet utilisateur → le contenu disparaît du fil)
4. Suppression de compte, du début à la confirmation (avec un compte de test, **pas** le compte de démo)
5. Garde-fous du chrono : écran de sécurité à cocher, puis message de limite après le 3e essai (ou avant 30 min)

---

## 7. Soumission

1. Joindre le nouveau build à la version 1.0
2. Vérifier les §1 à §5
3. Conformité export : chiffrement standard exempté (déjà déclaré via `ITSAppUsesNonExemptEncryption = false`)
4. **Ajouter pour vérification** → **Soumettre**
5. Optionnel mais recommandé : demander un rendez-vous « App Review » (Meet with Apple, mardi et jeudi) pour présenter le nouveau concept
