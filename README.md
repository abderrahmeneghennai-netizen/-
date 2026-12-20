# Rafiq Al Haramain – رفيق الحرمين (v0.4, hors ligne)

Application gratuite pour les visiteurs de La Mecque et de Médine : arabe (par défaut), français, anglais.
Tout est embarqué dans l'APK : lieux, coordonnées GPS, photos libres. Aucun téléchargement après l'installation.

## Construction (GitHub Actions)
Le workflow `.github/workflows/apk.yml` : récupère la banque OpenStreetMap (`scripts/build-bank.js`), ajoute les photos libres de Wikimedia Commons (`scripts/build-photos.js`), contrôle les chiffres (`bank-report.txt`), lance les tests, construit l'APK et le publie dans la release `latest`.

Lien direct : https://github.com/abderrahmeneghennai-netizen/-/releases/latest/download/Rafiq-Al-Haramain.apk

## Local
    npm test              # tests unitaires
    npm run test:ui       # tests navigateur (Playwright), dont rechargement en mode avion
    npm run apk           # build/rafiq-al-haramain-test.apk

## Données et licences
- Lieux documentés : pages Wikipedia / ministère du Hajj, citées sur chaque fiche avec la date de consultation.
- Autres lieux : © contributeurs OpenStreetMap (ODbL), marqués « non vérifié ».
- Photos : Wikimedia Commons, licences CC0, CC BY, CC BY-SA ou domaine public uniquement ; auteur et licence affichés.
- Avis : enregistrés sur l'appareil seulement.

## Limites
Plan hors ligne schématique (pas de fonds de carte routier hors ligne). Carte routière en ligne : option, Internet requis. APK signé avec une clé de TEST (Google Play demandera une clé de publication et un AAB).
