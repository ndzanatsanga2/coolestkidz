// /sous-marque/:id — page d'une sous-marque avec titre, description et adresse
// canonique propres à la ligne (sinon Google voit des pages identiques).
const fs = require("fs");
const path = require("path");
const { fetchRows } = require("./_shared");

const TEMPLATE = fs
  .readFileSync(path.join(process.cwd(), "sous-marque.html"), "utf8")
  .replace(/^\s*<meta (property="og:|name="twitter:|name="description")[^>]*>\n/gm, "")
  .replace(/^\s*<link rel="canonical"[^>]*>\n/gm, "");

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

module.exports = async (req, res) => {
  const id = String(req.query.id || "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "coolestkidz.vercel.app";
  const origin = "https://" + host;
  let sb = null;
  if (/^\d+$/.test(id)) {
    try {
      const rows = await fetchRows("sub_brands?select=id,name,description&id=eq." + id);
      sb = rows && rows[0] ? rows[0] : null;
    } catch (e) {
      console.error(e);
    }
  }
  let desc = String((sb && sb.description) || "Une ligne de la maison COOLESTKIDZ.").replace(/\s+/g, " ").trim();
  if (desc.length > 160) desc = desc.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  const title = sb ? sb.name + " | COOLESTKIDZ" : "Sous-marque | COOLESTKIDZ";
  const url = origin + "/sous-marque/" + (sb ? sb.id : id);

  const tags = [
    '<base href="/">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="COOLESTKIDZ">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:image" content="' + esc(origin + "/media/og-coolestkidz.jpg") + '">',
    '<meta property="og:locale" content="fr_FR">',
    '<meta property="og:url" content="' + esc(url) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="description" content="' + esc(desc) + '">',
  ];
  if (sb) {
    tags.push('<link rel="canonical" href="' + esc(url) + '">');
    const crumb = {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: origin + "/" },
        { "@type": "ListItem", position: 2, name: "Sous-marques", item: origin + "/sous-marques.html" },
        { "@type": "ListItem", position: 3, name: sb.name, item: url },
      ],
    };
    tags.push('<script type="application/ld+json">' + JSON.stringify(crumb).replace(/</g, "\\u003c") + "</script>");
  }
  else tags.push('<meta name="robots" content="noindex">');

  let html = TEMPLATE.replace("<head>", "<head>\n  " + tags.join("\n  "));
  html = html.replace(/<title>[^<]*<\/title>/, "<title>" + esc(title) + "</title>");
  if (sb) {
    // Nom visible dès le chargement (avant le script)
    html = html.replace('<h1 id="sbTitle">Sous-marque</h1>', '<h1 id="sbTitle">' + esc(sb.name) + "</h1>")
      .replace('<span id="sbCrumb">…</span>', '<span id="sbCrumb">' + esc(sb.name) + "</span>")
      .replace('<p id="sbDesc"></p>', '<p id="sbDesc">' + esc(sb.description || "") + "</p>");
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  res.status(sb ? 200 : 404).send(html);
};
