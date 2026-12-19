// Partagé par les fonctions Vercel (fichier préfixé _ : pas une route).
// Clé publique (anon), la même que config.js : lecture seule grâce aux règles RLS.
const SUPABASE_URL = "https://nemtfbdcfyqmrvcolffy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lbXRmYmRjZnlxbXJ2Y29sZmZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg4NjE2MzIsImV4cCI6MjEwNDQzNzYzMn0.fxQv2R4Ky4TbqSUFNvgFvaD1PQi6ZG-uP6yndHQZuRI";

async function fetchRows(query) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/" + query, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
  });
  if (!r.ok) return [];
  return r.json();
}

async function fetchProduct(id, fields) {
  if (!/^\d+$/.test(String(id || ""))) return null;
  const url = SUPABASE_URL + "/rest/v1/products?select=" + fields + "&id=eq." + id;
  const r = await fetch(url, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
  });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows && rows[0] ? rows[0] : null;
}

function firstImage(p) {
  if (p.image) return p.image;
  let gal = p.gallery;
  if (typeof gal === "string") {
    try { gal = JSON.parse(gal); } catch (e) { gal = []; }
  }
  if (Array.isArray(gal)) {
    const withImg = gal.find((v) => v && v.image);
    if (withImg) return withImg.image;
  }
  return "";
}

module.exports = { fetchProduct, fetchRows, firstImage };
