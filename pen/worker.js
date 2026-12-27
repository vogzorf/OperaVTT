const OWNER = "vogzorf";
const REPO = "OperaVTT";
const BRANCH = "main";
const ALLOWED_ORIGIN = "https://opera.slungus.net";
const MAX_BYTES = 8 * 1024 * 1024;

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function toBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function github(path, init = {}, env) {
  return fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`, {
    ...init,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403, headers);
    if (request.method !== "POST" || new URL(request.url).pathname !== "/upload") {
      return json({ error: "Not found." }, 404, headers);
    }
    if (!env.ADMIN_TOKEN || !env.GITHUB_TOKEN) {
      return json({ error: "Upload service is not configured." }, 503, headers);
    }
    if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_TOKEN}`) {
      return json({ error: "Authentication failed." }, 401, headers);
    }

    let form;
    try { form = await request.formData(); }
    catch { return json({ error: "Invalid upload." }, 400, headers); }

    const file = form.get("image");
    if (!(file instanceof File)) return json({ error: "Choose an image first." }, 400, headers);
    if (file.size < 1 || file.size > MAX_BYTES) {
      return json({ error: "Images must be smaller than 8 MB." }, 413, headers);
    }

    const types = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/avif": "avif"
    };
    const ext = types[file.type];
    if (!ext) return json({ error: "Use a JPG, PNG, WebP, GIF or AVIF image." }, 415, headers);

    const id = crypto.randomUUID();
    const filename = `${id}.${ext}`;
    const imagePath = `pen/images/${filename}`;
    const imageBytes = new Uint8Array(await file.arrayBuffer());

    const imageResult = await github(imagePath, {
      method: "PUT",
      body: JSON.stringify({
        message: `Add Pig's Pen image ${filename}`,
        content: toBase64(imageBytes),
        branch: BRANCH
      })
    }, env);
    if (!imageResult.ok) {
      return json({ error: "GitHub could not store the image. Check the upload service permissions." }, 502, headers);
    }

    const indexPath = "pen/gallery.json";
    const indexResult = await github(indexPath, {}, env);
    let entries = [];
    let indexSha;
    if (indexResult.ok) {
      const current = await indexResult.json();
      indexSha = current.sha;
      try {
        const decoded = atob(current.content.replace(/\s/g, ""));
        entries = JSON.parse(decodeURIComponent(Array.from(decoded, c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
        if (!Array.isArray(entries)) entries = [];
      } catch { entries = []; }
    } else if (indexResult.status !== 404) {
      return json({ error: "Image saved, but the gallery index could not be read." }, 502, headers);
    }

    const cleanText = (value, limit) => String(value || "").replace(/[<>]/g, "").slice(0, limit);
    const title = cleanText(form.get("title"), 120) || file.name.replace(/[<>"]/g, "").slice(0, 120) || "Untitled image";
    const body = cleanText(form.get("body"), 5000);
    entries.push({
      id,
      src: `./images/${filename}`,
      name: title,
      title,
      body,
      uploadedAt: new Date().toISOString()
    });

    const indexBody = {
      message: "Update Pig's Pen gallery",
      content: toBase64(new TextEncoder().encode(JSON.stringify(entries, null, 2) + "\n")),
      branch: BRANCH
    };
    if (indexSha) indexBody.sha = indexSha;

    const saveIndex = await github(indexPath, {
      method: "PUT",
      body: JSON.stringify(indexBody)
    }, env);
    if (!saveIndex.ok) {
      return json({ error: "The image was stored, but the gallery index update failed. Please retry or contact the site owner." }, 502, headers);
    }

    return json({ ok: true, src: `./images/${filename}` }, 200, headers);
  }
};
