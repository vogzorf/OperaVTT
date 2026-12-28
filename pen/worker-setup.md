# Pig's Pen Supabase Worker

Pig's Pen keeps its public GitHub Pages frontend, but gallery records and uploaded files are stored in Supabase. Cloudflare Worker is the only write gateway.

## Cloudflare Worker

1. Open the existing `pig-pen-uploads` Worker.
2. Replace its code with the complete contents of `worker-supabase.js`.
3. Keep the existing `ADMIN_TOKEN` secret unchanged.
4. Confirm these Worker secrets exist:
   - `SUPABASE_URL`: `https://uzitumbxbaxxgleywgey.supabase.co`
   - `SUPABASE_SECRET_KEY`: the private Supabase secret key.
5. Deploy the Worker.

The new Worker no longer needs `GITHUB_TOKEN`; leave it in place until the migration is verified, then it can be removed.

## Routes

Public read-only:
- `GET /gallery`
- `GET /logos`

Owner-token protected:
- `POST /upload`
- `POST /zip-upload`
- `POST /edit`
- `POST /delete`
- `POST /logo-upload`
- `POST /logo-delete`
- `POST /migrate-logos` (one-time migration of the existing GitHub-hosted logos)

The Supabase secret key is used only by the Worker. Never place it in website JavaScript or commit it to the repository.

## Storage and database

The public bucket is `pig-pen`. Public visitors can download files; all writes are performed by the Worker with its server-side secret key. Existing public SELECT policies on the gallery tables remain in place.

## Deployment order

1. Apply the SQL migration for `gallery_files.upload_id`.
2. Deploy the Worker.
3. Call the authenticated `/migrate-logos` route once to copy the ten existing logos.
4. Verify `GET /gallery` and `GET /logos`.
5. The frontend in `index.html` uses these Worker routes and is versioned independently from the homepage.
