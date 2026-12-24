# Contrecoup

**Un coach d'échecs qui t'explique chacun de tes coups, en français. Gratuit, sans compte, sans pub.**

### [Ouvrir Contrecoup](https://seifmau.github.io/contrecoup/)

![Mona, la coach, commente un sacrifice de Paul Morphy](docs/capture-analyse.png)

## Ce que ça fait

- **Récupère tes parties** Lichess et chess.com avec ton pseudo, ou un fichier PGN.
- **Explique le pourquoi** : pièce en prise, fourchette, clouage, mat raté, mauvais échange. Un bouton rejoue la punition sur l'échiquier.
- **Dit combien de coups étaient meilleurs**, et lesquels.
- **Suit ton niveau** cadence par cadence, sans compter les parties nulles ou trop courtes.
- **T'apprend un répertoire** : londonienne avec les blancs, Caro-Kann et slave avec les noirs, avec des révisions espacées.

Ça marche sur ordinateur et sur téléphone. Tu peux aussi l'ajouter à ton écran d'accueil.

## Tes données restent chez toi

Il n'y a pas de serveur. Stockfish tourne dans ton navigateur et tes analyses y restent enregistrées. La page ne peut contacter que `lichess.org` et `api.chess.com`, pour lire des parties publiques. Aucun mot de passe n'est demandé, il n'y a ni cookie ni mesure d'audience.

## Limites connues

- En français ou en anglais, avec les coups notés à la française (Cf3) ou à l'anglaise (Nf3), au choix. *English available in Réglages > Langue.*
- Sept coachs en pixels, chacun avec son caractère, et un thème sombre ou clair.
- Les explications viennent de règles vérifiées sur l'échiquier et des suites de Stockfish. Quand rien de concret n'explique une note, ton coach le dit.
- Le niveau estimé est un ordre de grandeur, surtout sur peu de parties.
- L'interface est en français, mais certains noms de variantes restent en anglais.

## Construire l'app

```sh
npm ci --ignore-scripts
npm run build
```

`dist/Contrecoup.html` est l'app en un seul fichier, à ouvrir directement. `docs/` est la version en ligne.

## Crédits et licence

Contrecoup est distribué sous licence [GPL 3](LICENSE).

- Analyse : [Stockfish](https://stockfishchess.org), compilé par [stockfish.js](https://github.com/nmrugg/stockfish.js) (GPLv3)
- Pièces : Colin M.L. Burnett (GPLv2+), via [Chessground](https://github.com/lichess-org/chessground)
- Règles du jeu : [chess.js](https://github.com/jhlywa/chess.js) (BSD)
- Noms d'ouvertures : [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0)
- Exercices : [base ouverte de Lichess](https://database.lichess.org/#puzzles) (CC0)
- Équivalences de classement : [ChessGoals](https://chessgoals.com/rating-comparison/)

Contrecoup est un projet indépendant, sans lien avec Lichess ni chess.com.
