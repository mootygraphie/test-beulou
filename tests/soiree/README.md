# Tests de soirée complète

Des robots jouent une vraie soirée : un admin, une projection et jusqu'à 8 équipes sur téléphone.
Les points sont recalculés à part et comparés au classement de l'app après chaque manche.

Rien ne part sur Internet : la base Firebase est remplacée par une fausse base sur l'ordinateur.
Tes vraies soirées ne sont jamais touchées, et aucun mot de passe n'est utilisé.

## Lancer

Il faut Node 18 ou plus. La première fois :

```
cd tests/soiree
npm install
npx playwright install chromium
```

Ensuite :

```
node soiree.js                              # soirée simple, 5 équipes, environ 2 min
node soiree.js 4 7 sport --imprevus --ecrans  # 7 équipes, imprévus et contrôle des écrans
node chrono.js                              # le chrono bloqué à 0:00 (soirée du 16/12)
```

Dans l'ordre : la graine (change qui répond juste), le nombre d'équipes (3 à 8), le thème graphique.

- `--imprevus` : pages actualisées, changement de téléphone, 2e téléphone (5 équipes ou plus)
- `--ecrans` : cherche ce qui dépasse ou se coupe sur 8 largeurs de téléphone et 4 tailles de projection
- `--detail` : affiche les points attendus thème par thème

À la fin, « problèmes : 0 » veut dire que tout va bien. Sinon, la liste dit quelle équipe, quelle manche et quel thème.

## Ce qui n'est pas testé

Le son Deezer, les vraies vidéos YouTube, l'iPhone (Safari), les règles de sécurité Firebase,
l'écran de connexion et le tie break.

## Fichiers

- `soiree.js` : la soirée jouée et les contrôles
- `chrono.js` : le chrono après une réinitialisation
- `base.js` : serveur local, fausse base, téléphones simulés
- `fausse-base.js`, `faux-youtube.js` : remplacent Firebase et YouTube dans la page
