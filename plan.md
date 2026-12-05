# Refonte d’Escale

## Direction

Adapter l’application existante Escale vers une interface de plateforme de voyage plus éditoriale, structurée et premium, inspirée de la clarté d’une plateforme de créateurs sans reprendre son domaine d’usage. La source reste une application statique GitHub Pages en un seul fichier HTML, avec les services existants conservés.

## Design

- **Mouvement** : dashboard éditorial doux, entre carnet de voyage contemporain et espace de planification premium.
- **Principes** : hiérarchie nette, lecture calme, actions immédiatement compréhensibles, responsive mobile-first.
- **Palette** : blanc cassé et beige pour la base, lilas pour les actions et les états sélectionnés, brun profond pour le texte. Le contraste doit rester accessible.
- **Mise en page** : rail latéral sur grand écran, navigation basse sur mobile, contenu organisé en sections larges plutôt qu’en tuiles uniformes.
- **Signature** : mot-symbole Escale, repères de section textuels, cartes avec bordures fines et accent lilas.
- **Interaction** : chaque action reste directe et conserve les flux existants. Les liens externes restent explicites.
- **Animation** : transitions discrètes sur les cartes et les boutons, sans décoration animée obligatoire.
- **Typographie** : système sans-serif lisible, titres plus amples, microcopies courtes.
- **Voix** : pratique, chaleureuse, précise. Exemple : « Préparer une nouvelle escapade » et « Tout votre voyage, au même endroit. »

## Implémentation

- Réécrire `index.html` en conservant Leaflet, Nominatim, Booking, TheFork, audio, stockage local et fonctions JavaScript existantes.
- Remplacer les emojis, symboles décoratifs et libellés ambigus par des textes simples.
- Conserver les six espaces : Accueil, Voyage, Hôtels, Restaurants, Plan, Profil.
- Conserver le manifeste PWA et l’installation mobile.
- Ajouter `manus-routes.json` pour déclarer la route d’accueil du site.
