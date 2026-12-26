# Brumeval — Les Chroniques du Val

Prototype de RPG fantasy original en vraie 3D, jouable dans le navigateur avec Three.js. Le moteur 3D est servi localement, sans CDN ni service externe.

## Lancer le jeu

Prérequis : Node.js 22 ou plus récent.

```sh
npm install
npm run dev
```

Ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173). Le serveur écoute uniquement sur l’interface locale.

Sous Windows PowerShell, utiliser `npm.cmd install` puis `node server.mjs` évite le blocage de `npm.ps1`. La commande `npm install` est nécessaire après chaque nouvelle installation pour obtenir Three.js ; aucun build n’est requis.

## Build statique et GitHub Pages

```sh
npm install
npm run build
```

La commande génère `dist/` avec le jeu, Three.js minifié et sa licence, sans CDN ni étape de bundling. Les URL du HTML généré sont relatives : le dossier fonctionne à la racine d’un domaine comme sous le chemin projet de GitHub Pages. Le fichier `.nojekyll` est inclus. Pour publier cette version, sélectionner `dist/` comme dossier source de GitHub Pages après avoir poussé le build sur la branche choisie.

Le dossier `dist/` est un artefact généré par `npm run build` ; ne pas le modifier à la main. Le test `tests/static-build.test.mjs` vérifie les fichiers, les imports, les règles du jeu copiées et les URL sous `/Everquest/`.

## Fonctionnalités

- **Vraie 3D à la première personne** avec Three.js/WebGL : caméra subjective, souris, modèles en volumes, lumières, ombres et brouillard.
- **Village texturé et PNJ articulés** : pierre, bois, tuiles, tissu et pavés procéduraux, maisons à colombages, puits, étal, lanternes et animations au repos.
- **Monde continu de 1 km² — fondation technique jouable** : 250 × 250 cases et 625 chunks de 40 m, avec le village, ses trois maisons et sa grotte conservés au centre. Des routes relient les quatre bords et les régions extérieures reçoivent forêts, plaines, ruines et collines procédurales. Les chunks sont invisibles pour le joueur : ils ne changent ni de carte ni de lieu. Les camps supplémentaires, les PNJ extérieurs et les 10 quêtes restent à produire.
- Vue 2D de dessus conservée comme option avec le bouton **Vue 2D / Vue 3D** et repli automatique si WebGL est indisponible.
- Choix initial entre trois classes : Gardien, Rôdeur et Mystique.
- Cinq destinations, cinq créatures, combats au tour par tour et compétences de classe.
- Trois quêtes, relations persistantes, inventaire, équipement, boutique et progression par niveaux.
- Maison achetable et quatre améliorations aux effets durables.
- Sauvegarde automatique dans le `localStorage`, avec migration des versions 1 à 6 et conservation de la graine du tutoriel. Les sauvegardes 5 et 6 conservent leur position dans le noyau centré ; celles de l’ancienne grotte séparée sont replacées au village sans perdre leur inventaire ni leur progression.
- Interface responsive avec commandes clavier, souris et tactiles.

## Aperçu

![Vue 3D à la première personne dans Brumeval](docs/brumeval-3d.png)

*Captures réelles de la base 3D dans Chromium, antérieures aux intérieurs et à la grotte. Voir aussi le [gros plan sur la vue 3D](docs/brumeval-3d-view.png) et [l’écran de choix des classes](docs/brumeval-classes.png).*

## Classes

| Classe | Points de vie | Énergie | Spécialité | Compétence active |
| --- | ---: | ---: | --- | --- |
| Gardien | 120 | 90 | Garde réduisant les dégâts de 75 % | Posture de fer : soin et garde |
| Rôdeur | 90 | 115 | 20 % de coups critiques doubles | Tir précis : attaque perforante |
| Mystique | 85 | 130 | Potions améliorées de 20 PV | Onde de soin : récupère 35 PV |

## Commandes en 3D

| Commande | Action |
| --- | --- |
| Clic sur la vue | Capturer la souris si le navigateur l’autorise |
| Glisser dans la vue | Pivoter la caméra, notamment si la capture de souris est refusée |
| Souris | Orienter la caméra pendant la capture ou le glisser |
| `Z` `Q` `S` `D`, `W` `A` `S` `D` ou flèches | Se déplacer dans le monde |
| `E`, `Espace` ou clic pendant la capture | Interagir avec l’élément proche |
| `Échap` | Libérer la souris |
| Pavé directionnel à l’écran | Se déplacer au tactile ou à la souris |

En vue 2D, les déplacements restent identiques et un clic sur la carte interagit avec l’élément proche. Dans le tutoriel, traversez simplement les portes des trois maisons et le passage de la grotte : la position reste `village` et aucune carte n’est rechargée. Approchez-vous d’un PNJ, d’un lit, d’une ressource ou d’un monstre puis utilisez `E` pour interagir. La seule porte à chargement encore proposée sert au refuge ; l’ancienne destination « Grotte des Échos » a été retirée.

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
npm run build
```

Les tests couvrent les classes, les combats, les quêtes, les migrations, les portes et leurs points d’arrivée, la connectivité de 1 000 noyaux du tutoriel, les routes et les quatre bords du monde 1 km², les chemins continus en 2D/3D, le déterminisme des chunks après éviction, les transitions et la libération de leurs géométries, la persistance de la graine, les collisions, les textures, les intérieurs et les parcours de l’interface.

## Structure

- `server.mjs` : serveur statique local et distribution de Three.js.
- `scripts/build-static.mjs` : génération reproductible du build autonome dans `dist/`.
- `dist/` : artefact statique généré, publiable comme racine GitHub Pages.
- `public/src/data.js` : classes, cartes, objets, quêtes et améliorations.
- `public/src/game.js` : règles, actions et migrations de sauvegarde.
- `public/src/world3d.js` : scène WebGL, assemblage du monde et caméra à la première personne.
- `public/src/worldGeneration.js` : sélection de la carte tutoriel dynamique et des cartes statiques.
- `public/src/tutorialMap.js` : noyau Brumeval, monde 1 km², routes et chunks procéduraux déterministes.
- `public/src/worldChunks.js` : cache de chunks visibles et index spatial des collisions.
- `public/src/worldTextures.js` : textures Canvas procédurales et cycle de vie des matériaux partagés.
- `public/src/worldModels.js` : maisons, intérieurs, mobilier, grotte et PNJ articulés.
- `public/src/worldMath.js` : déplacements, collisions et proximité 3D.
- `public/src/world.js` : rendu canvas et interactions 2D.
- `public/src/main.js` : interface et choix 2D/3D.
- `public/styles.css` : direction visuelle et mise en page responsive.
- `tests/` : tests unitaires, scène Three.js simulée et parcours de l’interface.

## Limites du prototype

Il s’agit d’un RPG solo local en 3D low-poly, pas d’un MMO complet : pas de compte, de serveur persistant ou de multijoueur. Les modèles utilisent des géométries Three.js simples et des textures Canvas originales, sans ressources externes. La 3D nécessite WebGL ; la vue 2D reste disponible en repli. La sauvegarde est propre à chaque navigateur et à chaque port utilisé. La fondation de 1 km² est jouable, mais les régions extérieures ne contiennent pas encore les 10 quêtes ni plusieurs heures de contenu équilibré.
