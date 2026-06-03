# TRIO — jeu de cartes multijoueur en ligne

Implémentation web et temps réel du jeu de cartes **TRIO** : on révèle des cartes pour
collecter des trios (3 cartes de même valeur), et on joue entre amis via un simple code de salon.

- **Frontend** : React + TypeScript + Vite (animations Framer Motion).
- **Backend** : Node.js + Socket.IO (TypeScript), autorité serveur anti-triche.
- **Moteur de jeu** : logique pure et testée dans `shared/` (partagée client/serveur).
- **Temps réel** : WebSocket via Socket.IO.
- **Persistance** : en mémoire (parties en RAM ; pas de base de données).
- **Tout dockerisé** : `docker compose up`.

## Règles

- Paquet de 36 cartes : valeurs 1 à 12, chacune en 3 exemplaires (configurable).
- Chaque joueur a une main triée ; seules ses cartes **la plus basse** et **la plus haute**
  sont demandables par les autres. Le reste forme le **centre**, face cachée.
- À ton tour, révèle des cartes (centre, ou la plus basse/haute d'un joueur) :
  - tant qu'elles ont la **même valeur**, tu continues ;
  - dès qu'une carte **diffère**, ton tour s'arrête et les cartes reviennent face cachée.
- Réunir 3 cartes identiques = **trio** gardé.
- **Victoire** : 3 trios collectés, OU le **trio spécial (le 7)** → victoire immédiate.
  En **mode équipes**, les trios des coéquipiers se cumulent.

Tous ces nombres sont **paramétrables** (voir [config/README.md](config/README.md)).

## Démarrage rapide (Docker)

```bash
cp .env.example .env        # optionnel : ajuster les ports
docker compose up --build
```

Ouvre ensuite **http://localhost:8080**. Crée un salon, partage le code à 4 chiffres,
et tes amis rejoignent depuis leur navigateur.

## Développement local (sans Docker)

```bash
npm install
npm run build:shared        # compile le paquet partagé une fois
npm run dev:server          # serveur Socket.IO sur :3001
npm run dev:client          # client Vite sur :5173 (proxy /socket.io -> :3001)
```

Puis ouvre http://localhost:5173.

## Configuration

Deux niveaux :

1. **Fichier** `config/default.game.json` — défauts modifiables à chaud (monté en volume).
   Redémarre le serveur après modification : `docker compose restart server`.
2. **Interface** — dans le lobby, l'hôte ajuste les réglages (nombre de joueurs, cartes en
   main, cartes au centre, valeur max, taille du trio, conditions de victoire, mode équipes…)
   pour la partie en cours.

Détail de chaque paramètre : [config/README.md](config/README.md).

## Tests

```bash
npm test        # tests unitaires du moteur de jeu (Vitest)
```

## Structure

```
shared/   types + config (zod) + moteur de jeu pur (deck, setup, reveal, winCheck) + tests
server/   Socket.IO, gestion des salons (in-memory), diffusion des vues filtrées
client/   React : Home (créer/rejoindre), Lobby (réglages), Game (plateau animé)
config/   default.game.json + documentation des paramètres
```
