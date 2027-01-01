# ROUTEX

Jeu de gestion et de construction de réseaux logistiques en 2D, entièrement frontend : HTML, CSS, JavaScript natif, Canvas 2D, Web Workers, IndexedDB et WebAssembly compilé depuis Rust. Aucun backend, aucune API distante : tout fonctionne localement dans le navigateur.

## Principe

Les fournisseurs (carrés) génèrent des colis qui doivent rejoindre les récepteurs (triangles). Avec l’outil Route, le joueur clique sur un fournisseur puis sur un récepteur : le jeu calcule automatiquement l’itinéraire et son prix selon la distance. Les rivières (lignes bleues) bloquent le passage : sans la technologie Ponts, le chemin contourne les rivières et coûte donc plus cher en distance ; avec la technologie, les ponts sont construits automatiquement sur le chemin le plus court. Chaque colis se déplace individuellement en temps réel le long des routes.

- Les récepteurs traitent les colis à un débit maximal en colis par seconde. Les colis excédentaires attendent dans une file d'attente ; améliorez les récepteurs ou construisez-en de nouveaux pour augmenter le débit.
- Les compacteurs regroupent jusqu'à 3 colis de même destination en un seul colis compacté, plus rentable à la livraison, tout en conservant le détail des colis d'origine pour les statistiques.
- Nouveaux bâtiments : entrepôt avec stockage et libération, trieur qui oriente les colis selon leur type, usine qui transforme les colis standard en colis premium, dépôt qui réduit l'entretien du réseau.
- L'économie repose sur l'argent : coûts de construction, entretien continu des infrastructures, revenus des livraisons (valorisés selon la distance) et récompenses d'objectifs.
- Des technologies se débloquent avec les livraisons et des points de recherche RP : ponts, rénovation, compactage, colis express, colis fragiles, navigation, logistique, industrie et automatisation.
- L'interface utilise un thème Material 3 Expressive complet, avec surfaces tonales, grands arrondis et mode sombre.
- Des événements aléatoires influencent le réseau : pics de production, travaux coupant une route temporairement, colis prioritaires.

## Lancement

Servez simplement les fichiers avec n'importe quel serveur statique, par exemple :

```bash
python3 -m http.server 8000
```

puis ouvrez http://localhost:8000 dans un navigateur.

## Contrôles

- Clic gauche : sélectionner un élément ou construire avec l'outil actif.
- Outil Route : cliquer sur un fournisseur puis sur un récepteur pour construire automatiquement la liaison et payer son prix selon la distance.
- Glisser avec l'outil Destruction : supprimer plusieurs cases.
- Glisser avec le bouton droit ou molette : déplacer la caméra.
- Molette : zoom.
- Échap : revenir à l'outil Sélection et fermer les menus.
- Les boutons bleus en bas à gauche ouvrent les menus Structures et Recherche.
- La sélection et ses actions s'affichent dans la top bar, sans sidebar.
- Les quêtes sont affichées sur un post-it flottant en haut à gauche.
- La page Paramètres (icône engrenage) permet de couper les sons et d'activer le mode sombre.
- Les routes et ponts peuvent être améliorés au niveau 2 pour une vitesse ×1,6 ; les fournisseurs et récepteurs sont aussi améliorables avec la technologie Rénovation.
- Boutons de vitesse dans la barre supérieure : pause, 1×, 2×, 4×.

Les sauvegardes sont stockées dans IndexedDB (boutons Sauvegarder / Charger, plus une sauvegarde automatique régulière). Les préférences d'affichage sont dans LocalStorage.

## WebAssembly (optionnel)

Le pathfinding A* est implémenté en JavaScript (module principal et Web Worker) et en Rust. Si le binaire WebAssembly est présent, il est utilisé en priorité ; sinon le jeu utilise automatiquement les implémentations JavaScript.

Pour compiler le module Rust :

```bash
rustup target add wasm32-unknown-unknown
cd rust/routex-sim
cargo build --release --target wasm32-unknown-unknown
mkdir -p pkg
cp target/wasm32-unknown-unknown/release/routex_sim.wasm pkg/routex_sim.wasm
```

## Architecture

- `src/core` : boucle de jeu, bus d'événements, générateur aléatoire, progression (technologies, objectifs, statistiques).
- `src/data` : définitions du game design (coûts, technologies, objectifs, outils) et scénario de carte.
- `src/world` : grille, monde (entités), événements aléatoires.
- `src/sim` : réseau de construction, pathfinding A*, colis, machines (fournisseurs, compacteurs), économie.
- `src/render` : caméra et rendu Canvas 2D.
- `src/ui` : barre supérieure, barre d'outils, panneau latéral.
- `src/platform` : sauvegarde IndexedDB, préférences LocalStorage, chargeur Wasm, client Web Worker.
- `workers` : worker de pathfinding.
- `rust/routex-sim` : crate Rust compilé en WebAssembly pour le A*.
