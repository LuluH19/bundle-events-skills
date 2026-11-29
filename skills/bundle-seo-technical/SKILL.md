---
name: bundle-seo-technical
description: Audite le référencement technique de Bundle Events en production ou en preview après un changement de routes, de sitemap ou de métadonnées. Vérifie l’indexabilité et le HTML servi.
---

# Audit SEO après déploiement

Lire `docs/features/seo.md` et `docs/features/news-and-events.md` pour connaître les règles attendues. Prendre l’URL de déploiement demandée ou confirmer le domaine de production dans `src/config/site.ts`. Pour une preview, distinguer ses protections volontaires des régressions qu’elle reproduirait en production.

- Relever le statut HTTP, les redirections et les en-têtes `X-Robots-Tag` sur `/`, `/evenements`, `/actualites` et un article publié. Vérifier dans le HTML servi le canonical, les métadonnées robots, les titres, les liens d’exploration et le contenu principal. Comparer avec le rendu navigateur si une partie essentielle dépend de JavaScript.
- Contrôler que `/robots.txt` pointe vers le bon sitemap et que `/sitemap.xml` liste les URL canoniques publiques, dont les articles. Vérifier qu’il exclut les liens de voyages et que la route partagée déclare `noindex, nofollow`. Pour vérifier cette route sur un déploiement, utiliser un voyage de test autorisé. Si aucun n’est disponible, vérifier le code de la route et signaler la limite.
- Vérifier que l’image Open Graph répond et que le JSON-LD est valide et cohérent avec le contenu visible. Sur un article, vérifier `NewsArticle` et `BreadcrumbList`.
- Pour une régression, repérer le code responsable dans `src/app`, `src/utils/seo.ts` ou `src/utils/news.ts`. Rapporter l’URL publique, l’observation, le résultat attendu et la priorité. Si une correction est demandée, lancer `npx vitest run src/__tests__/seo.test.ts src/__tests__/news.test.ts` et revérifier la page après déploiement.

Inspiré de [seo-technical](https://github.com/AgriciDaniel/claude-seo/tree/main/skills/seo-technical).
