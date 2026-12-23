# MindOpera — DM-only campaign console

A no-build, single-DM campaign tracker for theatre-of-the-mind play. It is not a player-facing VTT: there are no player accounts, shared maps, token movement, or multiplayer features.

## Publish to GitHub Pages

1. Download and unzip the release ZIP.
2. Open the unzipped `OperaVTT-release` folder. Upload the files **inside that folder** to the root of `vogzorf/OperaVTT` on the `main` branch. Include `index.html`, `CNAME`, and `.nojekyll` (and `README.md` if you want the instructions in the repo).
3. Commit the changes to `main`.
4. In GitHub, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**.
5. Set the branch to **main** and the folder to **/(root)**, then click **Save**.
6. Wait a few minutes, then visit `https://opera.slungus.net`.
7. If GitHub Pages offers it, enable **Enforce HTTPS** in Settings → Pages.

If GitHub rejects the upload or the repository is not visible, check that you are signed into the GitHub account that owns `vogzorf/OperaVTT` and that you have permission to push to it.

## First use

1. Open the site and step through **Tutorial**.
2. On **Dashboard**, rename the campaign and add each player character.
3. Add the current scene, encounter status, player-known facts, DM reminders, and secrets.
4. During a fight, open **Encounter**, add NPCs/enemies, and fill in HP, AC, initiative, conditions, and abstract range.
5. During a naval scene, open **Ships**, add vessels, and track hull HP, crew, AP, wind, range, and your action log.
6. Use **Campaign notes** for session logs, NPC/faction motives, clues, and resources.
7. Click **Export backup** after each session and keep the downloaded JSON somewhere safe.

## Important storage note

Campaign data is stored in the browser's local storage on the device you use. GitHub Pages hosts the app files; it does not store or sync your campaign data. Export a JSON backup regularly, especially before clearing browser data or changing devices. Import backup restores a previous export.

## Scope and rules note

This version is deliberately DM-only and theatre-of-the-mind. It tracks information; it does not display a battle map to players. Ship AP values and action resolution are manually controlled by the DM. Use your Limithron rules reference for exact action costs, checks, movement, damage, and special effects. The tool does not reproduce or replace the rules book.
