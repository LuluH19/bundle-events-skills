# Skills d'agent pour Bundle Events

Utilisez ces skills depuis votre copie locale de l'application Bundle Events. Chacun fonctionne seul, sauf `bundle-orchestrate`, qui en appelle d'autres.

| Skill | Exemple de demande |
| --- | --- |
| [bundle-fare-check](skills/bundle-fare-check/SKILL.md) | « Quand je passe en aller simple, le récapitulatif affiche encore un prix aller-retour. Corrige le total. » |
| [bundle-review](skills/bundle-review/SKILL.md) | « Relis cette branche et cherche les régressions à l'ouverture d'un ancien bundle partagé. » |
| [bundle-babysit-pr](skills/bundle-babysit-pr/SKILL.md) | « Babysit ma PR sur le repli des hôtels jusqu'à ce qu'elle soit prête. » |
| [bundle-orchestrate](skills/bundle-orchestrate/SKILL.md) | « Orchestrate cette issue jusqu'à une PR draft. » |
| [bundle-council](skills/bundle-council/SKILL.md) | « Council : relis cette branche avant que j'ouvre la PR. » |
| [bundle-api-cache](skills/bundle-api-cache/SKILL.md) | « Fais passer le nouvel appel SNCF par le cache partagé. » |
| [bundle-new-provider](skills/bundle-new-provider/SKILL.md) | « Ajoute Eventbrite comme source d'événements après OpenAgenda. » |
| [bundle-snapshot-field](skills/bundle-snapshot-field/SKILL.md) | « Enregistre le nombre de voyageurs dans le voyage sans casser les anciens liens. » ou « Mon hôtel reste sélectionné jusqu'à ce que je partage le bundle. » |
| [bundle-booking-links](skills/bundle-booking-links/SKILL.md) | « Le lien retour Trainline ouvre une recherche en aller simple. » |
| [bundle-transport-routing](skills/bundle-transport-routing/SKILL.md) | « Pourquoi n'y a-t-il pas de train entre Lyon et Grenoble ? » |
| [bundle-hotels](skills/bundle-hotels/SKILL.md) | « Tous les hôtels près de l'Accor Arena affichent “Prix indisponible”. » |
| [bundle-event-search](skills/bundle-event-search/SKILL.md) | « Le Zénith apparaît deux fois dans la recherche d'événements. » |
| [bundle-share-email](skills/bundle-share-email/SKILL.md) | « L'e-mail de partage n'arrive jamais en production. » |
| [bundle-env-check](skills/bundle-env-check/SKILL.md) | « Les événements marchent en local, mais Ticketmaster n'est jamais utilisé sur Vercel. » |
| [bundle-site-test](skills/bundle-site-test/SKILL.md) | « Teste tout le site avant ce soir, compte compris, avec mon adresse de test. » (vrais voyages, inscription, connexion, mot de passe oublié, puis suppression du compte et des voyages de test) |
| [bundle-e2e-flow](skills/bundle-e2e-flow/SKILL.md) | « Ajoute un test Playwright pour le changement d'hôtel. » |
| [bundle-analytics-event](skills/bundle-analytics-event/SKILL.md) | « Suis les clics sur le nouveau bouton de réservation d'hôtel. » |
| [bundle-posthog](skills/bundle-posthog/SKILL.md) | « Appelle PostHog et fais un point complet sur les données importantes de Bundle Events (trafic, funnel, réservations, erreurs, logs API). » |
| [bundle-route-guard](skills/bundle-route-guard/SKILL.md) | « Ajoute un timeout et des contrôles d'entrée à /api/trains/search. » |
| [bundle-security](skills/bundle-security/SKILL.md) | « Relis cette PR côté sécurité : fuite de clé, routes, Supabase. » ou « Lance un exercice red team contre l'app en local. » |
| [bundle-news](skills/bundle-news/SKILL.md) | « Crée deux actus sur l'actualité des festivals et des trains. » |
| [bundle-seo-posthog](skills/bundle-seo-posthog/SKILL.md) | « Quels articles attirent des visiteurs qui composent un voyage ? » |
| [bundle-seo-google](skills/bundle-seo-google/SKILL.md) | « Quels articles ont beaucoup d’impressions et peu de clics dans Google ? » |
| [bundle-seo-technical](skills/bundle-seo-technical/SKILL.md) | « Vérifie l’indexabilité des articles et le sitemap sur cette preview. » |



| [bundle-ui](skills/bundle-ui/SKILL.md) | « Ajoute une fenêtre pour choisir le nombre de voyageurs, en partant d'un composant 21st.dev. » |
| [bundle-map-rendering](skills/bundle-map-rendering/SKILL.md) | « Le tracé du retour n'apparaît pas sur la carte. » |
| [bundle-trip-dates](skills/bundle-trip-dates/SKILL.md) | « Un retour le même jour cherche des trains avant mon arrivée. » |
| [bundle-supabase-migration](skills/bundle-supabase-migration/SKILL.md) | « Ajoute une colonne user_id à la table bundles. » |
| [bundle-release](skills/bundle-release/SKILL.md) | « Prépare la release de dev vers main. » ou « Pourquoi le merge dans main n’a publié aucune release ? » |
| [bundle-pr](skills/bundle-pr/SKILL.md) | « Ouvre la PR de cette branche. » (template rempli, review demandée à Roland-HUON ou LuluH19) |
| [bundle-pr-comments](skills/bundle-pr-comments/SKILL.md) | « Réponds aux commentaires de review sur ma PR. » (note d'attribution 🤖 en tête de chaque commentaire) |
| [bundle-tags](skills/bundle-tags/SKILL.md) | « Crée les tags manquants depuis le dernier tag. » |

## Revue par plusieurs modèles

`bundle-council` demande à plusieurs modèles de relire le changement en lecture seule. Vous vérifiez chaque constat dans le code, vous corrigez, puis vous demandez un nouveau tour jusqu'à ce qu'ils soient d'accord. Il utilise trois fournisseurs si votre agent peut les joindre. Avec un seul abonnement, par exemple Claude Code seul, il utilise différents modèles de ce fournisseur et le précise dans les résultats.

## Orchestration

`bundle-orchestrate` mène une fonctionnalité du cadrage à la PR draft : tests gelés, code, contrôles, revue par le council. Il ne dépend d'aucun agent en particulier : il utilise l'outil de sous-agents du vôtre, ainsi que Git et `gh`. Installez-le avec `bundle-council`, `bundle-review`, `bundle-e2e-flow` et `bundle-babysit-pr`, qu'il appelle. Il autorise deux tours de correction, ne merge jamais de lui-même et garde son avancement dans le dossier Git, pour qu'une autre session puisse reprendre.

## Sécurité

`bundle-security` fait deux choses, toujours sur nos propres actifs : une **revue défensive** de chaque PR (fuite de secrets, frontière serveur/client, routes API, Supabase) et des **exercices red team** contre notre app lancée en local ou un preview à nous.

Pour le red team, il renvoie aux playbooks de [Claude-BugHunter](https://github.com/elementalsouls/Claude-BugHunter) (MIT + CC BY 4.0), lus directement sur GitHub au commit qu'on a relu. On ne les copie pas dans ce dépôt. Pour le moteur complet, installez Claude-BugHunter à part en suivant son `INSTALL.md`. Périmètre strict : jamais un tiers ni la production d'autrui. Les API externes qu'on appelle (Mapbox, SNCF, Brevo…) sont hors cible : on teste nos endpoints, pas les fournisseurs.

## Installation depuis Git

Clonez le dépôt une fois, puis choisissez votre agent. L'installeur crée des liens vers les skills dans votre dossier d'agent personnel. Lancez-le depuis un shell POSIX : Terminal macOS, Linux ou Git Bash. Sous Windows, il crée des jonctions, qui ne demandent pas de droits administrateur.

```sh
git clone https://github.com/LuluH19/bundle-events-skills.git
cd bundle-events-skills
./install.sh claude   # ou codex, cursor ou gemini
```

| Agent | Dossier des skills |
| --- | --- |
| `claude` | `~/.claude/skills` |
| `codex` | `~/.agents/skills` |
| `cursor` | `~/.cursor/skills` |
| `gemini` | `~/.agents/skills` (Gemini CLI le lit comme `~/.gemini/skills`, et Codex aussi : une seule installation sert aux deux) |

Pour n'installer que certains skills, donnez leurs noms :

```sh
./install.sh cursor bundle-api-cache bundle-babysit-pr
```

Laissez le clone à sa place. Lancez-y `git pull --ff-only` pour mettre à jour les skills installés, puis ouvrez une nouvelle session d'agent dans Bundle Events. Relancez l'installeur pour récupérer les nouveaux skills. Pour désinstaller un skill, supprimez son lien avec `rm <dossier>/<skill>`, en utilisant le dossier affiché par l'installeur.

Si l'installeur affiche `Already occupied`, un autre fichier ou dossier porte déjà ce nom et rien n'a été installé. Sous Windows, il s'agit souvent d'une ancienne copie : déplacez-la ou supprimez-la, puis relancez l'installeur. Une copie identique au clone est remplacée automatiquement par un lien.

Un pull qui retire des skills laisse des liens cassés. Supprimez-les avec `find -L <dossier> -maxdepth 1 -name 'bundle-*' -type l -exec rm -- {} +`, en utilisant le dossier affiché par l'installeur.

## Top 5

Si vous n'installez que cinq skills, prenez ceux-ci.

1. [bundle-snapshot-field](skills/bundle-snapshot-field/SKILL.md). Presque chaque fonctionnalité change ce qu'un voyage enregistre, et une erreur casse des liens déjà partagés. Les anciennes lignes ne sont jamais migrées : c'est donc le bug le plus coûteux à livrer.
2. [bundle-api-cache](skills/bundle-api-cache/SKILL.md). La plupart des fournisseurs sont payants ou limités en nombre d'appels, et les règles du cache sont faciles à mal appliquer : une fonction d'appel qui renvoie `[]` au lieu de lever une erreur désactive le repli sans prévenir.
3. [bundle-transport-routing](skills/bundle-transport-routing/SKILL.md). Le calcul d'itinéraire est le cœur du produit et cache le plus de cas particuliers : seuils de distance, interdiction des vols courts et repli pour chaque type de segment. Ce skill transforme « pourquoi cette option manque-t-elle ? » en une courte recherche.
4. [bundle-route-guard](skills/bundle-route-guard/SKILL.md). Les timeouts et les contrôles d'entrée arrivent une PR à la fois (#169, #198, #199, #201), et plusieurs appels aux fournisseurs n'ont toujours pas de timeout. Ce skill traite toute la liste d'un coup.
5. [bundle-babysit-pr](skills/bundle-babysit-pr/SKILL.md). Tous les devs ouvrent des PR, quel que soit leur agent. Ce skill connaît les vrais jobs de CI, le cas des PR de documentation seule, la preview Vercel et le passage de `dev` à `main`. Il fonctionne dans Cursor, Claude Code, Codex et T3 Code.
