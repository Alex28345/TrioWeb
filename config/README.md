# Configuration du jeu — `default.game.json`

Ce fichier est la **source de vérité** des paramètres par défaut. Il est monté en volume dans le
conteneur serveur : tu peux le modifier puis redémarrer le serveur (`docker compose restart server`)
sans reconstruire l'image. L'hôte d'un salon peut aussi surcharger ces valeurs depuis l'interface
(panneau Settings du lobby) pour une partie donnée.

| Paramètre            | Type             | Description |
|----------------------|------------------|-------------|
| `minPlayers`         | entier ≥ 2       | Nombre minimum de joueurs pour démarrer. |
| `maxPlayers`         | entier           | Nombre maximum de joueurs dans un salon. |
| `maxCardValue`       | entier ≥ 2       | Les cartes portent les valeurs `1` à `maxCardValue`. |
| `copiesPerValue`     | entier ≥ 2       | Nombre d'exemplaires de chaque valeur = taille d'un trio (3 dans le jeu classique). |
| `cardsPerHand`       | entier ≥ 1       | Nombre de cartes distribuées dans la main de chaque joueur. |
| `cardsInCenter`      | `"auto"` ou int  | Cartes au centre. `"auto"` = toutes les cartes restantes après distribution. |
| `triosToWin`         | entier ≥ 1       | Nombre de trios à collecter pour gagner. |
| `specialTrioEnabled` | booléen          | Active la victoire immédiate via un trio spécial. |
| `specialTrioValue`   | entier           | Valeur du trio spécial (7 dans le jeu classique). |
| `teamMode`           | booléen          | Mode équipes : les trios des coéquipiers se cumulent. |
| `turnTimerSeconds`   | entier ≥ 0       | Minuteur par tour en secondes (`0` = désactivé, confort). |

## Contraintes de cohérence (validées au démarrage d'une partie)

- Le paquet contient `maxCardValue × copiesPerValue` cartes.
- Il faut assez de cartes pour `joueurs × cardsPerHand` + le centre.
- `specialTrioValue` doit être compris entre `1` et `maxCardValue`.
- En mode équipes, il faut au moins 2 équipes non vides.
