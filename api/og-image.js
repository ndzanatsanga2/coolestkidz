// /img/:id.jpg — photo principale d'un article servie comme vraie image :
// vignettes de la boutique (mises en cache par Vercel) et aperçus WhatsApp.
const { fetchProduct, firstImage } = require("./_shared");

module.exports = async (req, res) => {
  try {
    const p = await fetchProduct(req.query.id, "image,gallery");
    const src = p ? firstImage(p) : "";
    const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(src);
    if (m) {
      res.setHeader("Content-Type", m[1]);
      // Cache court : une photo changée dans l'admin apparaît en quelques minutes
      res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=86400");
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.status(200).send(Buffer.from(m[2], "base64"));
    }
    if (/^https?:\/\//i.test(src)) {
      res.setHeader("Cache-Control", "public, s-maxage=3600");
      return res.redirect(302, src);
    }
  } catch (e) {
    console.error(e);
  }
  res.setHeader("Cache-Control", "public, s-maxage=300");
  return res.redirect(302, "/logo.png");
};
