// /p/:id — fiche article avec aperçu (Open Graph) pour WhatsApp, Instagram, Facebook…
// Sert produit.html en ajoutant titre, description et image de l'article dans <head>.
const fs = require("fs");
const path = require("path");
const { fetchProduct, fetchRows } = require("./_shared");

// Retire les balises d'aperçu génériques de produit.html : on les remplace par celles de l'article.
const TEMPLATE = fs
  .readFileSync(path.join(process.cwd(), "produit.html"), "utf8")
  .replace(/^\s*<meta (property="og:|name="twitter:|name="description")[^>]*>\n/gm, "");

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

module.exports = async (req, res) => {
  const id = String(req.query.id || "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "coolestkidz.vercel.app";
  const origin = "https://" + host;
  let p = null;
  try {
    p = await fetchProduct(id, "id,name,price,description,sub_brand_id,category");
    if (p && p.sub_brand_id) {
      const sb = await fetchRows("sub_brands?select=name&id=eq." + Number(p.sub_brand_id));
      if (sb && sb[0]) p.brandName = sb[0].name;
    }
  } catch (e) {
    console.error(e);
  }

  const price = p ? new Intl.NumberFormat("fr-FR").format(p.price || 0).replace(/\u202f|\u00a0/g, " ") + " FCFA" : "";
  const title = p ? p.name + " · " + price : "COOLESTKIDZ | Mode camerounaise";
  let base = String((p && p.description) || "Pièce COOLESTKIDZ.").replace(/\s+/g, " ").trim();
  if (base.length > 160) base = base.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  const desc = p
    ? base + " Commande sur WhatsApp."
    : "Marque de mode premium née au Cameroun. Collections Homme et Femme.";
  const image = p ? origin + "/img/" + p.id + ".jpg" : origin + "/logo.png";
  const url = origin + "/p/" + (p ? p.id : id);

  const tags = [
    '<base href="/">',
    '<meta property="og:type" content="product">',
    '<meta property="og:locale" content="fr_FR">',
    '<meta property="og:site_name" content="COOLESTKIDZ">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:image" content="' + esc(image) + '">',
    '<meta property="og:url" content="' + esc(url) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="description" content="' + esc(desc) + '">',
  ];
  if (p) {
    tags.push('<link rel="canonical" href="' + esc(url) + '">');
    // Données structurées « Produit » pour Google (nom, photo, prix en FCFA, marque)
    const ld = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      image: [image],
      description: base,
      url: url,
      brand: { "@type": "Brand", name: p.brandName || "COOLESTKIDZ" },
      offers: { "@type": "Offer", url: url, priceCurrency: "XAF", price: Number(p.price) || 0 },
    };
    tags.push('<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>");
    // Fil d'Ariane pour Google : Accueil › Homme / Femme › article
    const isF = /femme|women|woman|enfant|kid/i.test(p.category || "");
    const crumb = {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: origin + "/" },
        { "@type": "ListItem", position: 2, name: isF ? "Femme" : "Homme", item: origin + (isF ? "/femme.html" : "/homme.html") },
        { "@type": "ListItem", position: 3, name: p.name, item: url },
      ],
    };
    tags.push('<script type="application/ld+json">' + JSON.stringify(crumb).replace(/</g, "\\u003c") + "</script>");
  }
  const tagsHtml = tags.join("\n  ");

  let html = TEMPLATE.replace("<head>", "<head>\n  " + tagsHtml);
  if (p) html = html.replace(/<title>[^<]*<\/title>/, "<title>" + esc(p.name) + " | COOLESTKIDZ</title>");

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  res.status(p ? 200 : 404).send(html);
};
