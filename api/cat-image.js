// /cat/homme.jpg et /cat/femme.jpg — photos des collections choisies dans l'admin
// (site_settings), servies directement : la page d'accueil les affiche dès l'ouverture.
// Sans photo choisie dans l'admin : les images d'origine du site.
const { fetchRows } = require("./_shared");

const KEYS = { homme: "cat_homme_image", femme: "cat_femme_image" };

module.exports = async (req, res) => {
  const k = String(req.query.k || "");
  const key = KEYS[k];
  if (!key) return res.status(404).send("Not found");
  try {
    const rows = await fetchRows("site_settings?select=value&key=eq." + key);
    const src = rows && rows[0] ? String(rows[0].value || "") : "";
    const m = /^data:(image\/(?:png|jpe?g|webp|gif));base64,(.+)$/i.exec(src);
    if (m) {
      res.setHeader("Content-Type", m[1]);
      // Cache court : une photo changée dans l'admin apparaît en quelques minutes
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=86400");
      return res.status(200).send(Buffer.from(m[2], "base64"));
    }
    if (/^https?:\/\//i.test(src)) {
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
      return res.redirect(302, src);
    }
  } catch (e) {
    console.error(e);
  }
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
  return res.redirect(302, "/" + k + "-card.jpg");
};
