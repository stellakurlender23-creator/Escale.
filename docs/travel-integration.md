# Escale — recherche de voyages connectée (2026-12-05)

## Fonctionnel
- Onglets **Hôtels** et **Restaurants** : recherche de lieux actuels autour de la destination du voyage via OpenStreetMap / Overpass, sans clé payante.
- Assistant voyage : description libre, destination, budget, ambiance, cuisine, pertinence selon les préférences du profil.
- Fiches : nom, description issue des tags OpenStreetMap, photo seulement lorsqu'elle est reliée au lieu par une source, lien officiel si présent, localisation et fournisseur source.
- Favoris : enregistrement local dans le voyage sélectionné, sans modifier les autres voyages.
- Tri : pertinence, prix renseigné (sinon en fin de liste), photos disponibles.
- Liens vers Booking, Hotels.com, Airbnb et TheFork pour vérifier les disponibilités/prix à la demande.

## APIs
- GET `/api/travel-search?kind=hotels&lat=43.71&lon=7.26` : recherche d'établissements référencés via Overpass, avec cache court.
- POST `/api/travel-advisor` : conseils génératifs **optionnels**, uniquement si `GEMINI_API_KEY` est définie sur Vercel. `GEMINI_MODEL` est facultative.
- Sur GitHub Pages (qui ne sert pas /api), le JavaScript retente la consultation Overpass directement. Si la source ne répond pas, des liens vers les plateformes restent disponibles.

## Limites à respecter
- **OpenStreetMap ne donne pas les prix par date ou les chambres/tables disponibles.** Ne jamais transformer des liens de recherche en prétendues confirmations de disponibilité.
- Des images, descriptions ou tarifs manquent pour certains établissements. Ne pas inventer d'images ni présenter des tarifs estimatifs comme réels.
- Pour afficher les prix et les disponibilités en direct dans les fiches : intégrer une API de partenaire agréé (par exemple Booking.com Demand API, sous réserve d'accord et de clés). Les accès ChatGPT à Booking.com ne sont pas automatiquement des identifiants API réutilisables par un site externe.
- Ne pas exposer de clé IA dans le JavaScript public. En l'absence de `GEMINI_API_KEY`, l'assistant filtre les lieux sans appeler d'IA payante.
- Les données OSM sont soumises à l'attribution et aux règles des endpoints publics. Prévoir un fournisseur à capacité adaptée en cas de trafic élevé.
- Aucune réservation/paiement automatique n'est déclenché par cette interface.
