# Brumeval — Les Chroniques du Val

Prototype de RPG fantasy original, jouable dans le navigateur. Le projet est autonome, sans dépendance npm ni service externe.

## Lancer le jeu

Prérequis : Node.js 22 ou plus récent.

```sh
npm run dev
```

Ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173). Le serveur de développement écoute uniquement sur l’interface locale.

## Fonctionnalités

- Cinq lieux à explorer : Brumeval, Brumebois, le lac Mirassin, les ruines d’Aeldor et le refuge du héros.
- Quatre créatures et des combats au tour par tour : attaque, garde, potion et fuite.
- Trois quêtes, dont une quête principale qui restaure la cloche d’aube.
- Relations persistantes avec trois habitants, avec une conversation bonus par jour.
- Inventaire, équipement, boutique, vente de ressources et progression par niveaux.
- Maison achetable et quatre améliorations aux effets durables.
- Sauvegarde automatique dans le `localStorage` du navigateur.
- Interface responsive, utilisable à la souris ou au clavier.

## Commandes de combat

| Touche | Action |
| --- | --- |
| `A` | Attaquer |
| `G` | Se protéger |
| `P` | Boire une potion |
| `F` | Fuir |

## Vérifications

```sh
npm test
npm run check
```

Les tests couvrent la logique de jeu et simulent les événements de l’interface, notamment une quête jouée de bout en bout.

## Structure

- `server.mjs` : serveur statique local.
- `public/src/data.js` : contenu du monde, objets, quêtes et améliorations.
- `public/src/game.js` : règles et actions de jeu testables.
- `public/src/main.js` : rendu et interactions de l’interface.
- `public/styles.css` : direction visuelle et mise en page responsive.
- `tests/` : tests unitaires et test de parcours de l’interface.

## Limites du prototype

Il s’agit d’un RPG solo local, pas encore d’un MMO : pas de compte, de serveur persistant, de multijoueur ou de 3D. La sauvegarde est propre à chaque navigateur.
