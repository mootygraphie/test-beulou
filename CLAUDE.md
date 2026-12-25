# Beulou Test

Application de blind test en un seul fichier : `index.html` (admin, joueurs, écran projection), données dans Firebase Firestore.

## Page d'aide

La page `aide.html` (bouton « Aide » sur la liste des sessions) doit rester à jour.
À chaque fonctionnalité ajoutée ou modifiée :

- mettre à jour le chapitre concerné dans le tableau `CH` de `aide.html` (texte simple, étapes courtes) ;
- refaire la capture correspondante dans `aide/` si l'écran a changé (JPEG, téléphone 390 px de large) ;
- changer la date « Aide mise à jour le … » en bas de la page.

Rester simple : phrases courtes, tutoiement, pas de jargon technique.

## Mise en ligne

Chaque modification de `main` est publiée à deux adresses, avec la même base :

- https://beulou-test.web.app (Firebase Hosting, `.github/workflows/firebase.yml`, branché une fois avec `installer.sh`) ;
- https://mootygraphie.github.io/test-beulou/ (GitHub Pages). À garder : des liens et des QR codes déjà partagés l'utilisent.

Un nouveau fichier qui ne doit pas être public est à ajouter à `ignore` dans `firebase.json`.
Les règles `firestore.rules` se publient à part, à la main dans la console Firebase.
