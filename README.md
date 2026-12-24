# Mind Opera

Mind Opera is a private, DM-only tabletop board built around a **square grid**. It is a static web app hosted on GitHub Pages; there are no player accounts, shared/player-facing maps, multiplayer features or hex mode.

## What it does

- Build and paint square-grid maps, with a background image and adjustable grid.
- Add, move, resize and rotate image tokens; keep unused tokens in the tray.
- Work across multiple floors and connect them with staircases.
- Draw rulers, movement rulers, cones, lines, spheres, squares and rectangles.
- Choose Light, Dark, Moss or Harbour appearance themes.
- Use the in-app tutorial and keyboard shortcuts.

## Saving and privacy

The current board is saved in the browser's local storage on the device and browser being used. It is not uploaded to GitHub and does not sync to another device. **Save setup** downloads a self-contained HTML copy containing the current board data. Keep that file as your portable backup.

The site does not need an account or a backend. After the first successful online visit, its service worker caches the app shell and assets as they are used, so the board can also open offline in the same browser.

## Theme assets

- The Harbour folder contains the supplied wood textures. Harbour uses the lightweight staggered-oak texture as its backdrop; the larger source textures remain in the folder and are not downloaded at startup.
- The Moss folder is reserved for the Mossy Cave tileset. The current repository does not yet contain that pack, so the Moss theme's animation layers are intentionally not configured.

## Publish

GitHub Pages should publish the main branch from the repository root (/(root)). The custom domain is configured by CNAME; the site is:

https://opera.slungus.net

The app is deliberately a DM-only square-grid/token workspace, not a player-facing virtual tabletop.
