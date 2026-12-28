const ALLOWED_ORIGIN = "https://opera.slungus.net";
const BUCKET = "pig-pen";
const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
const ZIP_MAX_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif"
};

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin || ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Vary": "Origin"
    }
  });
}

function cors(origin) {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    }
  });
}

function cleanText(value, max) {
  return String(value || "").trim().slice(0, max);
}

function encodedPath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function publicUrl(env, path) {
  return env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/public/" + BUCKET + "/" + encodedPath(path);
}

function supabaseHeaders(env, extra) {
  // New sb_secret_* keys are API keys, not JWTs: send them via apikey only.
  return Object.assign({
    "apikey": env.SUPABASE_SECRET_KEY
  }, extra || {});
}

async function supabaseDb(env, tablePath, options) {
  const response = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/" + tablePath, options || {
    headers: supabaseHeaders(env)
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) {
    const message = data && (data.message || data.error || data.details) || raw || "Supabase database request failed.";
    throw new Error("Database error (" + response.status + "): " + message);
  }
  return data;
}

async function uploadObject(env, path, file, contentType) {
  const response = await fetch(
    env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + BUCKET + "/" + encodedPath(path),
    {
      method: "POST",
      headers: supabaseHeaders(env, {
        "Content-Type": contentType || "application/octet-stream",
        "x-upsert": "false",
        "Cache-Control": "max-age=31536000"
      }),
      body: file
    }
  );
  if (!response.ok) {
    const message = await response.text();
    throw new Error("Storage upload failed (" + response.status + "): " + message);
  }
}

async function deleteObjects(env, paths) {
  const clean = Array.from(new Set((paths || []).filter(Boolean)));
  if (!clean.length) return;
  const response = await fetch(
    env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + BUCKET,
    {
      method: "DELETE",
      headers: supabaseHeaders(env, { "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: clean })
    }
  );
  if (!response.ok) {
    const message = await response.text();
    throw new Error("Storage deletion failed (" + response.status + "): " + message);
  }
}

async function insertRow(env, table, row) {
  const result = await supabaseDb(env, table, {
    method: "POST",
    headers: supabaseHeaders(env, {
      "Content-Type": "application/json",
      "Prefer": "return=representation"
    }),
    body: JSON.stringify(row)
  });
  return Array.isArray(result) ? result[0] : result;
}

async function patchRows(env, tableQuery, row) {
  return supabaseDb(env, tableQuery, {
    method: "PATCH",
    headers: supabaseHeaders(env, {
      "Content-Type": "application/json",
      "Prefer": "return=representation"
    }),
    body: JSON.stringify(row)
  });
}

async function getItem(env, id) {
  const rows = await supabaseDb(env, "gallery_items?select=*&id=eq." + encodeURIComponent(id) + "&limit=1");
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function getFiles(env, itemId) {
  return supabaseDb(env, "gallery_files?select=*&item_id=eq." + encodeURIComponent(itemId) + "&order=sort_order.asc");
}

async function formatItem(env, item) {
  const files = await getFiles(env, item.id);
  const mapped = files.map(file => ({
    id: file.id,
    src: publicUrl(env, file.storage_path),
    filename: file.filename,
    size: Number(file.file_size || 0),
    contentType: file.content_type
  }));
  const isZip = item.type === "zip-batch" || item.type === "zip";
  const result = {
    id: item.id,
    type: isZip ? "zip-batch" : "image",
    title: item.title || "",
    name: item.title || "",
    body: item.description || "",
    uploadedAt: item.created_at,
    updatedAt: item.updated_at
  };
  if (isZip) result.files = mapped;
  else if (mapped[0]) {
    result.src = mapped[0].src;
    result.filename = mapped[0].filename;
    result.size = mapped[0].size;
  }
  return result;
}

async function listGallery(env) {
  const items = await supabaseDb(env, "gallery_items?select=*&order=created_at.desc");
  const result = [];
  for (const item of (items || [])) result.push(await formatItem(env, item));
  return result;
}

async function listLogos(env) {
  const rows = await supabaseDb(env, "gallery_logos?select=*&order=created_at.desc");
  return (rows || []).map(row => ({
    id: row.id,
    src: publicUrl(env, row.storage_path),
    uploadedAt: row.created_at
  }));
}

function getFile(form, key) {
  const value = form.get(key);
  return value && typeof value.arrayBuffer === "function" ? value : null;
}

function imageExtension(file) {
  return IMAGE_TYPES[file.type] || null;
}

async function requireOwner(request, env) {
  const token = request.headers.get("Authorization") || "";
  if (!env.ADMIN_TOKEN || token !== "Bearer " + env.ADMIN_TOKEN) {
    return false;
  }
  return true;
}

async function handleUpload(request, env) {
  const form = await request.formData();
  const file = getFile(form, "image");
  // An empty authenticated POST is the existing frontend's owner-token check.
  if (!file || !file.size) return json({ error: "Image file required." }, 400);
  const extension = imageExtension(file);
  if (!extension || file.size > IMAGE_MAX_BYTES) {
    return json({ error: "Choose a supported image no larger than 8 MB." }, 400);
  }
  const id = crypto.randomUUID();
  const path = "images/" + id + "." + extension;
  const title = cleanText(form.get("title"), 120);
  const description = cleanText(form.get("body"), 5000);
  await uploadObject(env, path, file, file.type);
  try {
    const item = await insertRow(env, "gallery_items", {
      type: "image", title: title, description: description
    });
    await insertRow(env, "gallery_files", {
      item_id: item.id, filename: file.name || (id + "." + extension),
      storage_path: path, file_size: file.size,
      content_type: file.type, sort_order: 0
    });
    return json({ ok: true, item: await formatItem(env, item) }, 200);
  } catch (error) {
    try { await deleteObjects(env, [path]); } catch {}
    throw error;
  }
}

async function handleZipUpload(request, env) {
  const form = await request.formData();
  const file = getFile(form, "file");
  if (!file || !file.size || file.size > ZIP_MAX_BYTES || !String(file.name || "").toLowerCase().endsWith(".zip")) {
    return json({ error: "Choose a ZIP file no larger than 50 MB." }, 400);
  }
  const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (!(signature[0] === 0x50 && signature[1] === 0x4b &&
      ((signature[2] === 0x03 && signature[3] === 0x04) ||
       (signature[2] === 0x05 && signature[3] === 0x06) ||
       (signature[2] === 0x07 && signature[3] === 0x08)))) {
    return json({ error: "That file does not appear to be a valid ZIP archive." }, 400);
  }

  const batchId = cleanText(form.get("batchId"), 100);
  if (!batchId) return json({ error: "Missing ZIP batch ID." }, 400);
  const uploadId = cleanText(form.get("uploadId"), 100);
  if (!uploadId) return json({ error: "Missing upload ID. Refresh the selection and try again." }, 400);

  const existingUpload = await supabaseDb(env,
    "gallery_files?select=item_id,storage_path,filename&upload_id=eq." + encodeURIComponent(uploadId) + "&limit=1");
  if (Array.isArray(existingUpload) && existingUpload[0]) {
    const existingItem = await getItem(env, existingUpload[0].item_id);
    if (existingItem) return json({ ok: true, item: await formatItem(env, existingItem), duplicate: true }, 200);
  }

  const matches = await supabaseDb(env,
    "gallery_items?select=*&batch_id=eq." + encodeURIComponent(batchId) + "&limit=1");
  let item = Array.isArray(matches) ? matches[0] : null;
  const title = cleanText(form.get("title"), 120) || "Untitled ZIP batch";
  const description = cleanText(form.get("body"), 5000);
  if (!item) {
    item = await insertRow(env, "gallery_items", {
      type: "zip-batch", title: title, description: description, batch_id: batchId
    });
  } else {
    const updated = await patchRows(env, "gallery_items?id=eq." + encodeURIComponent(item.id), {
      title: title, description: description, updated_at: new Date().toISOString()
    });
    if (Array.isArray(updated) && updated[0]) item = updated[0];
  }

  const fileId = crypto.randomUUID();
  const safeName = String(file.name).replace(/[\\/]/g, "_").slice(0, 180) || "download.zip";
  const path = "files/" + batchId + "/" + fileId + ".zip";
  await uploadObject(env, path, file, "application/zip");
  try {
    const files = await getFiles(env, item.id);
    await insertRow(env, "gallery_files", {
      item_id: item.id, filename: safeName, storage_path: path,
      file_size: file.size, content_type: "application/zip",
      sort_order: files.length, upload_id: uploadId
    });
  } catch (error) {
    try { await deleteObjects(env, [path]); } catch {}
    throw error;
  }
  const refreshed = await getItem(env, item.id);
  return json({ ok: true, item: await formatItem(env, refreshed || item) }, 200);
}

async function handleEdit(request, env) {
  const form = await request.formData();
  const id = cleanText(form.get("id"), 100);
  if (!id) return json({ error: "Missing gallery item ID." }, 400);
  const item = await getItem(env, id);
  if (!item) return json({ error: "Gallery item not found." }, 404);
  const title = cleanText(form.get("title"), 120);
  const description = cleanText(form.get("body"), 5000);
  await patchRows(env, "gallery_items?id=eq." + encodeURIComponent(id), {
    title: title, description: description, updated_at: new Date().toISOString()
  });

  const file = getFile(form, "image");
  if (file && file.size) {
    if (item.type === "zip-batch" || item.type === "zip") return json({ error: "ZIP batches cannot be replaced with an image." }, 400);
    const extension = imageExtension(file);
    if (!extension || file.size > IMAGE_MAX_BYTES) return json({ error: "Choose a supported image no larger than 8 MB." }, 400);
    const oldFiles = await getFiles(env, id);
    const path = "images/" + crypto.randomUUID() + "." + extension;
    await uploadObject(env, path, file, file.type);
    try {
      if (oldFiles[0]) {
        await patchRows(env, "gallery_files?id=eq." + encodeURIComponent(oldFiles[0].id), {
          filename: file.name || path.split("/").pop(),
          storage_path: path, file_size: file.size, content_type: file.type
        });
      } else {
        await insertRow(env, "gallery_files", {
          item_id: id, filename: file.name || path.split("/").pop(),
          storage_path: path, file_size: file.size, content_type: file.type, sort_order: 0
        });
      }
      await deleteObjects(env, oldFiles.map(row => row.storage_path));
    } catch (error) {
      try { await deleteObjects(env, [path]); } catch {}
      throw error;
    }
  }
  const refreshed = await getItem(env, id);
  return json({ ok: true, item: await formatItem(env, refreshed || item) }, 200);
}

async function handleDelete(request, env) {
  const form = await request.formData();
  const id = cleanText(form.get("id"), 100);
  if (!id) return json({ error: "Missing gallery item ID." }, 400);
  const item = await getItem(env, id);
  if (!item) return json({ error: "Gallery item not found." }, 404);
  const files = await getFiles(env, id);
  await deleteObjects(env, files.map(row => row.storage_path));
  await supabaseDb(env, "gallery_items?id=eq." + encodeURIComponent(id), {
    method: "DELETE",
    headers: supabaseHeaders(env, { "Prefer": "return=minimal" })
  });
  return json({ ok: true }, 200);
}

async function migrateLegacyLogos(env) {
  const manifestUrl = "https://raw.githubusercontent.com/vogzorf/OperaVTT/main/pen/logos.json";
  const manifestResponse = await fetch(manifestUrl, { headers: { "Cache-Control": "no-cache" } });
  if (!manifestResponse.ok) throw new Error("Could not read the existing logo manifest from GitHub.");
  const manifest = await manifestResponse.json();
  if (!Array.isArray(manifest)) throw new Error("The existing logo manifest is invalid.");

  let migrated = 0;
  let skipped = 0;
  for (const logo of manifest) {
    if (!logo || !logo.id || !String(logo.src || "").endsWith(".webp")) continue;
    const existing = await supabaseDb(env,
      "gallery_logos?select=id&id=eq." + encodeURIComponent(logo.id) + "&limit=1");
    if (Array.isArray(existing) && existing[0]) {
      skipped++;
      continue;
    }
    const filename = String(logo.src).split("/").pop();
    if (!/^[a-f0-9-]+\.webp$/i.test(filename)) continue;
    const sourceUrl = "https://raw.githubusercontent.com/vogzorf/OperaVTT/main/pen/logos/" + encodeURIComponent(filename);
    const source = await fetch(sourceUrl);
    if (!source.ok) throw new Error("Could not download existing logo " + filename + ".");
    const blob = await source.blob();
    const path = "logos/" + filename;
    await uploadObject(env, path, blob, "image/webp");
    try {
      await insertRow(env, "gallery_logos", {
        id: logo.id,
        storage_path: path,
        created_at: logo.uploadedAt || new Date().toISOString()
      });
      migrated++;
    } catch (error) {
      try { await deleteObjects(env, [path]); } catch {}
      throw error;
    }
  }
  return { ok: true, migrated: migrated, alreadyPresent: skipped, totalInManifest: manifest.length };
}

async function handleLogoUpload(request, env) {
  const form = await request.formData();
  const file = getFile(form, "image");
  if (!file || !file.size) return json({ error: "Logo image required." }, 400);
  const extension = imageExtension(file);
  if (!extension || file.size > IMAGE_MAX_BYTES) return json({ error: "Choose a supported image no larger than 8 MB." }, 400);
  const id = crypto.randomUUID();
  const path = "logos/" + id + "." + extension;
  await uploadObject(env, path, file, file.type);
  try {
    const row = await insertRow(env, "gallery_logos", { storage_path: path });
    return json({ ok: true, logo: { id: row.id, src: publicUrl(env, path), uploadedAt: row.created_at } }, 200);
  } catch (error) {
    try { await deleteObjects(env, [path]); } catch {}
    throw error;
  }
}

async function handleLogoDelete(request, env) {
  const form = await request.formData();
  const id = cleanText(form.get("id"), 100);
  if (!id) return json({ error: "Missing logo ID." }, 400);
  const rows = await supabaseDb(env, "gallery_logos?select=*&id=eq." + encodeURIComponent(id) + "&limit=1");
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return json({ error: "Logo not found." }, 404);
  await deleteObjects(env, [row.storage_path]);
  await supabaseDb(env, "gallery_logos?id=eq." + encodeURIComponent(id), {
    method: "DELETE",
    headers: supabaseHeaders(env, { "Prefer": "return=minimal" })
  });
  return json({ ok: true }, 200);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403, ALLOWED_ORIGIN);
    if (request.method === "OPTIONS") return cors(origin || ALLOWED_ORIGIN);
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    if (request.method === "GET" && path === "/gallery") {
      try { return json(await listGallery(env), 200, origin || ALLOWED_ORIGIN); }
      catch (error) { return json({ error: error.message || "Could not load gallery." }, 500, origin || ALLOWED_ORIGIN); }
    }
    if (request.method === "GET" && path === "/logos") {
      try { return json(await listLogos(env), 200, origin || ALLOWED_ORIGIN); }
      catch (error) { return json({ error: error.message || "Could not load logos." }, 500, origin || ALLOWED_ORIGIN); }
    }

    if (request.method !== "POST") return json({ error: "Not found." }, 404, origin || ALLOWED_ORIGIN);
    if (!(await requireOwner(request, env))) return json({ error: "Owner token not accepted." }, 401, origin || ALLOWED_ORIGIN);

    try {
      if (path === "/upload") return await handleUpload(request, env);
      if (path === "/zip-upload") return await handleZipUpload(request, env);
      if (path === "/edit") return await handleEdit(request, env);
      if (path === "/delete") return await handleDelete(request, env);
      if (path === "/migrate-logos") return json(await migrateLegacyLogos(env), 200);
      if (path === "/logo-upload") return await handleLogoUpload(request, env);
      if (path === "/logo-delete") return await handleLogoDelete(request, env);
      return json({ error: "Not found." }, 404, origin || ALLOWED_ORIGIN);
    } catch (error) {
      return json({ error: error && error.message ? error.message : "Unexpected server error." }, 500, origin || ALLOWED_ORIGIN);
    }
  }
};
