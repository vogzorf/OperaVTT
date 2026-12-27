# Pig's Pen upload worker setup

This Worker is the only upload gateway. Images and the gallery index are stored in this repository; no database is used.

## 1. Create a GitHub token
Create a fine-grained personal access token for **only** `vogzorf/OperaVTT`.
Grant **Contents: Read and write**. Do not grant administration, actions, issues, or other permissions. Keep the token private.

## 2. Create the Cloudflare Worker
In the Cloudflare dashboard, create a Worker named `pigs-pen-upload` and paste the contents of `worker.js` into its editor, then deploy it.

## 3. Add Worker secrets
In the Worker settings, add these two secrets:
- `GITHUB_TOKEN`: the fine-grained GitHub token from step 1.
- `ADMIN_TOKEN`: a newly generated long random secret (at least 32 random bytes). Keep this private; it is the key entered into Pig's Pen's Owner upload panel.

Do not put either secret in repository files or website JavaScript.

## 4. Connect the public page
Copy the Worker's `workers.dev` URL. Replace the `UPLOAD_ENDPOINT` value in `pen/index.html` with that URL followed by `/upload`, then commit the change.

The Worker only accepts requests from `https://opera.slungus.net`, requires the private admin key, validates image type and size, and writes images plus `gallery.json` to the `pen/` directory in this repository.
