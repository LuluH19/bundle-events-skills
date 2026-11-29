---
name: bundle-seo-google
description: Analyse la visibilité de Bundle Events dans Google Search Console. À utiliser pour les requêtes, impressions, clics, taux de clic, sitemap déclaré et état d’indexation d’une URL.
---

# Visibilité Google

Lire `docs/features/seo.md` dans l’application et confirmer le domaine de production ainsi que la propriété Search Console qui le couvre. Utiliser l’accès Search Console disponible en lecture seule, ou un export fourni par l’utilisateur. En l’absence d’accès ou d’export, préciser la propriété et le rapport nécessaires.

- Pour les performances, comparer deux périodes de 28 jours finalisées ou les périodes demandées. Garder les mêmes filtres pour les deux périodes et indiquer le type de recherche (Web par défaut). Commencer par les totaux par page, puis examiner les requêtes des pages retenues. Calculer le CTR agrégé à partir des clics et des impressions. Les lignes par requête peuvent omettre des requêtes anonymisées.
- Distinguer `/`, `/evenements`, `/actualites` et les articles. Identifier les pages à fortes impressions et faibles clics en tenant compte de la position, de l’appareil et de l’intention de recherche. Proposer une modification de titre, de description ou de contenu à partir des requêtes observées.
- Pour l’indexation, utiliser l’inspection d’URL et le rapport Sitemaps. Comparer le canonical déclaré et celui retenu par Google, puis indiquer la date de la dernière exploration si elle est disponible. Vérifier les routes publiques avec `src/utils/seo.ts`. Les liens de voyages partagés sont volontairement hors sitemap et en `noindex`. Ne pas transmettre d’URL de voyage privé à Search Console.
- Pour mesurer la conversion après l’arrivée sur le site, utiliser `bundle-seo-posthog` si disponible. Rapprocher les rapports par page et période, sans attribuer les conversions à une requête individuelle.

Inspiré de [seo-google](https://github.com/AgriciDaniel/claude-seo/tree/main/skills/seo-google).
