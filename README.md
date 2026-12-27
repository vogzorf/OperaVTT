# Opera

Opera is a small collection of personal projects published as a static website:

**https://opera.slungus.net**

The repository is the source for the homepage, Mind Opera and Pig's Pen. The public pages are served with GitHub Pages. Pig's Pen uses a separate Cloudflare Worker for owner-only changes; it does not use an external database.

## Projects

| Project | Address | Purpose |
|---|---|---|
| Opera | [opera.slungus.net](https://opera.slungus.net/) | Homepage and project directory |
| Mind Opera | [opera.slungus.net/mindopera/](https://opera.slungus.net/mindopera/) | Private, DM-only tabletop grid and audio workspace |
| Pig's Pen | [opera.slungus.net/pen/](https://opera.slungus.net/pen/) | Public gallery for images and their descriptions |

The old `/board/` address redirects to Pig's Pen.

## Mind Opera

Mind Opera is a personal, browser-based workspace for preparing and running tabletop encounters. It is designed for the DM, rather than as a player-facing or multiplayer virtual tabletop.

### Grid workspace

- Square-grid map workspace with a background image, paint tools and adjustable grid appearance.
- Token placement and movement, with image tokens that can be resized, rotated, duplicated, renamed and selected together.
- Token trays for keeping and organising unused tokens, with a selectable active tray.
- Floor management, including adding, deleting and renaming floors and connecting levels with staircase features.
- Measurement and drawing overlays for distances and shapes.
- Board presets for starting from a saved board arrangement.
- Undo and redo history, autosave and last-session recovery.
- Configurable keyboard shortcuts and display settings.

The interface includes a home screen with separate entry points for the grid, audio player and settings.

### Audio player

- Import music folders as playlists.
- Browse playlists in a record/vinyl-inspired library.
- Playback controls, volume, looping and shuffle.
- Tracks are managed locally in the browser; the app does not upload your music files to the website.

### Appearance

Mind Opera uses the Eczar typeface and has three intended themes:

- **Charcoal**
- **Porcelain**
- **Wizard's Tower**

### Local data and offline use

Mind Opera stores its board, preferences and local audio-library data in the browser on the device being used. This data is not automatically synchronised between browsers or devices and is not uploaded to the repository.

The app includes a downloadable HTML board setup/backup feature. Keep a copy of important exports separately.

A service worker is registered over HTTPS to cache the app for repeat visits and offline use. Offline availability depends on the app and its assets having been cached by a prior visit.

## Pig's Pen

Pig's Pen is a public, image-led gallery. Each entry can contain an image, a title and a longer description.

### Public visitors

- Can view published gallery entries and the currently selected logo.
- Do not receive upload, edit, archive or delete controls.
- Cannot use the public page to make changes to gallery content.

### Owner features

Owner access is unlocked with a private token. While owner mode is active, the page provides controls to:

- Upload an image with a title and description.
- Edit an entry's title and description, and optionally replace its image.
- Archive an entry or restore it.
- Permanently delete an entry.
- Upload a square logo, choose from the logo collection and delete the currently displayed logo.

Archived gallery entries are hidden from public visitors and remain visible to the owner. The owner token is kept in page memory only; it is not saved to local storage or session storage, and is cleared when the page is reloaded or left.

### Image restrictions

The page accepts JPEG, PNG, WebP, GIF and AVIF images up to 8 MB. Logo images must be square.

### Where gallery content is stored

Pig's Pen does not use a separate database. Its content is stored in this repository:

- `pen/gallery.json` — gallery entries and their metadata.
- `pen/images/` — uploaded gallery images.
- `pen/logos.json` — logo collection metadata.
- `pen/logos/` — uploaded logo images.

The public page reads the JSON files and images as static assets. After an upload, GitHub and GitHub Pages may take a short time to make the new files available publicly.

## Pig's Pen upload service and security

A Cloudflare Worker acts as the private write gateway between Pig's Pen and the GitHub repository. The public gallery itself remains a static page.

The Worker handles these operations:

- `/upload` — add a gallery image and metadata.
- `/edit` — update an entry and optionally replace its image.
- `/archive` — archive or restore an entry.
- `/delete` — permanently remove an entry and its image.
- `/logo-upload` — add a logo.
- `/logo-delete` — remove a logo.

The Worker requires an `Authorization: Bearer <ADMIN_TOKEN>` header and only allows browser requests from the production site origin, `https://opera.slungus.net`. It validates image formats and upload size before writing to GitHub.

### Secrets

The Worker uses two Cloudflare secrets:

- `ADMIN_TOKEN` — the private owner password used to unlock owner mode.
- `GITHUB_TOKEN` — a fine-grained GitHub personal access token restricted to this repository, with Contents read/write permission.

**Never commit either secret, put either secret in frontend JavaScript, or paste either secret into an issue, chat, screenshot or public document.** If a secret is exposed, revoke or rotate it immediately.

The GitHub token should be limited to the `vogzorf/OperaVTT` repository and only the permissions the Worker needs. Do not grant administration or unrelated repository permissions.

### Worker source and deployment note

The deployed Worker is managed in the Cloudflare dashboard. Its source is intentionally not stored in this repository. The old `pen/worker.js` file was removed; do not assume it exists or try to deploy it from GitHub.

When changing the Worker, replace the code in the Cloudflare Worker editor, verify that both secrets are configured, and deploy the Worker there. The frontend's API base URL is configured in `pen/index.html` as `API_BASE`.

The currently configured Worker endpoint is:

`https://pig-pen-uploads.vogzorf-75f.workers.dev`

Do not change the endpoint or CORS origin without updating and deploying the matching configuration.

## Repository layout

```text
.
├── index.html                 # Opera homepage
├── CNAME                      # GitHub Pages custom domain
├── .nojekyll                  # Prevents GitHub Pages from ignoring underscored files
├── assets/
│   ├── lightbulb.png
│   ├── mind-opera-icon.svg
│   └── wizard-rain-v310.svg    # Current Wizard's Tower rain texture
├── mindopera/
│   ├── index.html             # Mind Opera application
│   ├── site.webmanifest       # Installable-app metadata
│   └── sw.js                  # Mind Opera service worker
├── pen/
│   ├── index.html             # Pig's Pen gallery and owner interface
│   ├── gallery.json           # Gallery entry index
│   ├── logos.json             # Logo collection index
│   ├── images/                # Gallery image files
│   ├── logos/                 # Logo image files (when present)
│   └── worker-setup.md        # Historical setup notes; check this README for current architecture
├── board/
│   └── index.html             # Legacy /board/ redirect
├── site.webmanifest           # Opera site metadata
└── sw.js                      # Root-site service worker
```

## Development and publishing

### Hosting

- The GitHub repository is `vogzorf/OperaVTT`.
- GitHub Pages publishes the repository's `main` branch from the repository root.
- The root `CNAME` file identifies the custom domain `opera.slungus.net`.
- The domain and DNS are managed outside this repository.

### Making a site change

1. Edit the relevant file in the repository.
2. Commit the change to `main`.
3. Allow GitHub Pages to publish the updated static site.
4. Check the relevant live page over HTTPS.
5. For Pig's Pen backend changes, deploy the Cloudflare Worker separately; a GitHub Pages publish does not deploy the Worker.

The visible version labels are maintained in the individual pages. Update the relevant page's displayed version when making a user-facing site update.

### Troubleshooting

- **A page shows an old version:** hard-refresh the page and allow GitHub Pages/CDN propagation to finish.
- **A Pig's Pen upload reports success but is not visible yet:** check that the new image and entry were written to `pen/images/` and `pen/gallery.json`, then allow GitHub Pages to publish those static files. A reload may be needed after propagation.
- **Pig's Pen says the upload service cannot be reached:** check that the Cloudflare Worker is deployed, its `workers.dev` endpoint matches `API_BASE`, and its CORS origin allows exactly `https://opera.slungus.net`.
- **Pig's Pen rejects owner access:** check the Cloudflare `ADMIN_TOKEN` secret. Never put the token in the repository.
- **GitHub returns a 403 to the Worker:** check that `GITHUB_TOKEN` is valid, has not expired, is scoped to `vogzorf/OperaVTT`, has Contents read/write permission, and that Worker GitHub requests include a `User-Agent` header.

## Project principles

- Keep the public site static wherever possible.
- Keep Pig's Pen writes behind the authenticated Cloudflare Worker.
- Do not introduce a separate database for Pig's Pen without an explicit architectural decision.
- Keep private credentials out of the repository and frontend.
- Mind Opera is a personal DM workspace, not a multiplayer/player-facing VTT.
