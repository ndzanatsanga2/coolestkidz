// /sitemap.xml — pages publiques + une entrée par article (pour Google)
const { fetchRows } = require("./_shared");

const PAGES = ["", "homme.html", "femme.html", "sous-marques.html", "publicite.html", "apropos.html", "contact.html"];

module.exports = async (req, res) => {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "coolestkidz.vercel.app";
  const origin = "https://" + host;
  let products = [];
  let subs = [];
  try {
    [products, subs] = await Promise.all([fetchRows("products?select=id"), fetchRows("sub_brands?select=id")]);
  } catch (e) {
    console.error(e);
  }
  const urls = PAGES.map((p) => origin + "/" + p)
    .concat(subs.map((s) => origin + "/sous-marque/" + Number(s.id)))
    .concat(products.map((p) => origin + "/p/" + Number(p.id)));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => "  <url><loc>" + u.replace(/&/g, "&amp;") + "</loc></url>").join("\n") + "\n</urlset>\n";
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
};
