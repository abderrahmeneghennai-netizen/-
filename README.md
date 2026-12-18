# Rafiq Al Haramain (version gratuite 0.1, sans assistant IA)

Site web + APK Android, sans serveur ni compte payant. Français, arabe (RTL), anglais.

## Lancer le site
    npm install && npm start      # http://localhost:8080
Le dossier `web/` est statique : il peut être déposé tel quel sur GitHub Pages, Netlify ou Cloudflare Pages (offres gratuites).

## Tests
    npm test          # 7 tests unitaires (données, prix, filtres, traductions)
    npm run test:ui   # 16 tests navigateur (Playwright ; Overpass simulé)

## APK de test
    npm run apk       # build/rafiq-al-haramain-test.apk
Exige : aapt, apksigner, zipalign, dalvik-exchange, android-sdk-platform-23, javac.
Signé avec une clé de TEST (android/debug.keystore). Pour Google Play, il faudra une clé de publication et un AAB : voir « Reste à faire ».

## Sources de données
- Lieux : pages Wikipedia et guides du ministère saoudien du Hajj et de la Omra, citées sur chaque fiche avec la date de consultation (web/data.js).
- Services, restaurants, hébergements, transport : OpenStreetMap via Overpass, en direct, non vérifiés.
- Carte : tuiles OpenFreeMap (gratuites, sans clé) avec MapLibre.

## Banque de données embarquée (aucun téléchargement pour l'utilisateur)
    node scripts/build-bank.js   # ordinateur connecté ; écrit web/bank/makkah.json et madinah.json (rayon 8 km)
    npm run apk                  # l'APK contient alors la banque
Sans internet côté utilisateur, l'onglet « Autour » lit alors cette banque. Sans ces fichiers, l'application se rabat sur le pack à télécharger.
Sans ordinateur : dépôt GitHub privé, onglet Actions, « Construire l'APK avec la banque de données » (non testé ici), puis télécharger l'APK produit.
Données © contributeurs OpenStreetMap, licence ODbL : mention à conserver.

## Limites connues
- Pas de prix ni de disponibilité d'hôtel : aucun fournisseur autorisé n'est connecté. La liste vient d'OpenStreetMap.
- Pas d'assistant Claude, pas d'espace d'administration, pas de base PostgreSQL.
- Carte et recherche « autour de moi » demandent Internet ; fiches, guide, favoris et programme fonctionnent hors connexion.
- Mina, Muzdalifah et Al-Ma'la n'ont pas de repère : coordonnées non trouvées dans les sources consultées.
- Guide Omra non relu par un spécialiste.
- Cartes hors connexion non incluses.
