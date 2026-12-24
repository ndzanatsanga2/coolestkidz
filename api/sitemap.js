// /sitemap.xml — pages publiques + une entrée par article (pour Google)
const { fetchRows } = require("./_shared");

const PAGES = ["", "homme.html", "femme.html", "sous-marques.html", "campagnes.html", "apropos.html", "contact.html"];

module.exports = async (req, res) => {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "coolestkidz.vercel.app";
  const origin = "https://" + host;
  let products = [];
  let subs = [];
  try {
    [products, subs] = await Promise.all([fetchRows("products?select=id,name,created_at&order=created_at.desc"), fetchRows("sub_brands?select=id")]);
  } catch (e) {
    console.error(e);
  }
  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const last = products[0] && products[0].created_at ? String(products[0].created_at).slice(0, 10) : null;
  const entries = PAGES.map((p) => ({ loc: origin + "/" + p, lastmod: p === "" || /homme|femme/.test(p) ? last : null }))
    .concat(subs.map((s) => ({ loc: origin + "/sous-marque/" + Number(s.id) })))
    .concat(products.map((p) => ({
      loc: origin + "/p/" + Number(p.id),
      lastmod: p.created_at ? String(p.created_at).slice(0, 10) : null,
      image: origin + "/img/" + Number(p.id) + ".jpg",
      title: p.name,
    })));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    entries.map((e) => "  <url><loc>" + esc(e.loc) + "</loc>" +
      (e.lastmod ? "<lastmod>" + e.lastmod + "</lastmod>" : "") +
      (e.image ? "<image:image><image:loc>" + esc(e.image) + "</image:loc><image:title>" + esc(e.title) + "</image:title></image:image>" : "") +
      "</url>").join("\n") + "\n</urlset>\n";
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
};
