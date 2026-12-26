# Brumeval — Les Chroniques du Val

Prototype de RPG fantasy original, jouable dans le navigateur. Le projet est autonome, sans dépendance npm ni service externe.

## Lancer le jeu

Prérequis : Node.js 22 ou plus récent.

```sh
npm run dev
```

Ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173). Le serveur de développement écoute uniquement sur l’interface locale. Sous Windows PowerShell, `node server.mjs` ou `npm.cmd run dev` évite le blocage de `npm.ps1`.

## Fonctionnalités

- Choix initial entre trois classes : Gardien, Rôdeur et Mystique.
- Exploration en **2D de dessus à la troisième personne**, avec avatar visible, collisions et interactions de proximité.
- Cinq lieux : Brumeval, Brumebois, le lac Mirassin, les ruines d’Aeldor et le refuge du héros.
- Quatre créatures et des combats au tour par tour avec compétence de classe.
- Trois quêtes, dont une quête principale qui restaure la cloche d’aube.
- Relations persistantes avec trois habitants, inventaire, équipement, boutique et progression par niveaux.
- Maison achetable et quatre améliorations aux effets durables.
- Sauvegarde automatique dans le `localStorage`, avec écran de migration des versions 1 : choix de la classe sans perdre le niveau, les quêtes, l’inventaire, l’équipement, les relations ou la maison.
- Interface responsive avec commandes clavier, souris et tactiles.

## Classes

| Classe | points de vie | Énergie | Spécialité | Compétence active |
| --- | ---: | ---: | --- | --- |
| Gardien | 120 | 90 | Garde réduisant les dégâts de 75 % | Posture de fer : soin et garde |
| Rôdeur | 90 | 115 | 20 % de coups critiques doubles | Tir précis : attaque perforante |
| Mystique | 85 | 130 | Potions améliorées de 20 PV | Onde de soin : récupère 35 PV |

## Commandes d’exploration

| Commande | Action |
| --- | --- |
| `Z` `Q` `S` `D`, `W` `A` `S` `D` ou flèches | Déplacer le héros |
| `E`, `Espace` ou clic sur la carte | Interagir avec l’élément proche |
| Pavé directionnel à l’écran | Déplacer le héros au tactile ou à la souris |

## Commandes de combat

| Touche | Action |
| --- | --- |
| `A` | Attaquer |
| `G` | Se protéger |
| `P` | Boire une potion |
| `R` | Utiliser la compétence de classe |
| `F` | Fuir |

## Vérifications

```sh
npm test
npm run check
```

Les tests couvrent les classes, les combats, les quêtes, la migration, les collisions, le rendu simulé du canvas et un parcours complet à travers les événements de l’interface.

## Structure

- `server.mjs` : serveur statique local.
- `public/src/data.js` : classes, cartes, objets, quêtes et améliorations.
- `public/src/game.js` : règles et actions de jeu testables.
- `public/src/world.js` : rendu canvas, déplacements, collisions et interactions 2D.
- `public/src/main.js` : rendu et interactions de l’interface.
- `public/styles.css` : direction visuelle et mise en page responsive.
- `tests/` : tests unitaires, canvas simulé et parcours de l’interface.

## Limites du prototype

Il s’agit d’un RPG solo local en 2D, pas encore d’un MMO ou d’un jeu 3D : pas de compte, de serveur persistant ou de multijoueur. La sauvegarde est propre à chaque navigateur.
