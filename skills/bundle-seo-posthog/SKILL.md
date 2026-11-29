---
name: bundle-seo-posthog
description: Analyse le trafic de recherche organique et la conversion par page d’entrée de Bundle Events avec PostHog. À utiliser pour mesurer l’impact des actualités et des pages événements sur la composition de voyages.
---

# Acquisition organique et conversion

Lire `docs/features/analytics.md` dans l’application Bundle Events. Utiliser le projet PostHog de Bundle Events via le connecteur ou le MCP, en lecture seule. Vérifier le projet, les hôtes de production et la présence de `$pageview` avant d’interpréter les chiffres. Le SDK dans l’application assure la collecte. Le connecteur donne à l’agent accès aux données. Si l’accès manque, indiquer ce qui manque et fournir la définition du rapport exploitable dans PostHog.

- Prendre les 28 derniers jours complets en Europe/Paris et les comparer aux 28 jours précédents, sauf période demandée. Exclure les previews et les hôtes locaux.
- Compter les sessions distinctes par `$session_id`, attribuées à leur première page publique vue. Utiliser les propriétés de session `$entry_pathname` et `$channel_type` lorsqu’elles sont disponibles. Vérifier les valeurs de canal observées et retenir la recherche organique, en excluant la recherche payante et le social organique. Traiter les sessions sans attribution comme inconnues.
- Ventiler par `/`, `/evenements`, `/actualites` et `/actualites/*`, puis détailler les articles les plus visités. Normaliser les URL pour éviter de scinder une page à cause des paramètres de requête.
- Compter, dans ces mêmes sessions et après l’entrée, celles qui atteignent `venue_selected`, `bundle_composed`, puis celles qui déclenchent `transport_booking_opened` ou `hotel_booking_opened`. Dédupliquer chaque étape par session. Présenter la part de chaque étape sur les sessions d’entrée. Si un funnel séquentiel est demandé, vérifier aussi l’ordre entre les étapes. Les deux événements de réservation mesurent des clics sortants.
- Afficher volumes, taux, variation et période. Signaler les petits volumes, les propriétés manquantes et tout changement de collecte qui affecte la comparaison. Pour les requêtes Google, utiliser `bundle-seo-google` si disponible.

Inspiré de [seo-posthog](https://github.com/AgriciDaniel/claude-seo/tree/main/skills/seo-posthog).
