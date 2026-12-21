// COOLESTKIDZ — site public
(function () {
  "use strict";

  document.documentElement.classList.add("ck-js");
  var cfg = window.COOLESTKIDZ_CONFIG || {};
  var LIST_FIELDS = "id,name,category,price,featured,sub_brand_id,sort_order";
  var LIST_FIELDS_NO_SORT = "id,name,category,price,featured,sub_brand_id";

  // ---------- Utilitaires ----------
  var _client = null;
  function getClient() {
    if (_client) return _client;
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) return null;
    _client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    return _client;
  }

  function formatPrice(n) {
    return new Intl.NumberFormat("fr-FR").format(n || 0) + " FCFA";
  }

  // Échappe aussi les guillemets : sûr dans le texte ET dans les attributs
  function escapeHtml(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // N'accepte que des adresses d'image sûres (data:image, http(s), chemin local)
  function safeImg(src) {
    var s = String(src || "").trim();
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s)) return s;
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z0-9_\-./]+$/i.test(s) && s.indexOf("..") === -1) return s;
    return "";
  }

  function normalizeCategory(cat) {
    var c = (cat || "").toLowerCase();
    if (c.indexOf("uni") !== -1 || c.indexOf("mixte") !== -1 || c.indexOf("both") !== -1) return "Unisexe";
    if (c.indexOf("femme") !== -1 || c.indexOf("women") !== -1 || c.indexOf("woman") !== -1) return "Femme";
    if (c.indexOf("enfant") !== -1 || c.indexOf("kids") !== -1 || c.indexOf("kid") !== -1) return "Femme";
    return "Homme";
  }
  function matchesShopCategory(productCat, shopCat) {
    var n = normalizeCategory(productCat);
    if (n === "Unisexe") return shopCat === "Homme" || shopCat === "Femme";
    return n === shopCat;
  }
  function displayCategory(cat) { return normalizeCategory(cat); }

  function qs(name) { return new URLSearchParams(location.search).get(name); }

  // Anciennes adresses (produit.html?id=, sous-marque.html?id=) : indique à Google
  // l'adresse de référence, pour éviter les « pages en double ».
  function setCanonical(pathname) {
    var href = location.origin + pathname;
    var link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = href;
  }
  function setNoindex() {
    var m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex";
    document.head.appendChild(m);
  }

  // Petit message de confirmation en bas de l'écran
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "ck-toast"; toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }
  // Fondu des photos : visibles dès qu'elles sont chargées
  function markLoaded(root) {
    (root || document).querySelectorAll("img").forEach(function (img) {
      if (img.complete && img.naturalWidth) img.classList.add("is-loaded");
    });
  }
  document.addEventListener("load", function (e) {
    if (e.target && e.target.tagName === "IMG") e.target.classList.add("is-loaded");
  }, true);

  function productImageUrl(p) { return "/img/" + p.id + ".jpg"; }
  // Version réduite de la photo (redimensionnée par Vercel) ; si le service ne répond
  // pas, l'image d'origine est utilisée automatiquement (voir data-fallback plus bas).
  function thumbUrl(p, w) {
    return "/_vercel/image?url=" + encodeURIComponent(productImageUrl(p)) + "&w=" + w + "&q=75";
  }
  function thumbImg(p, w, attrs) {
    return '<img src="' + thumbUrl(p, w) + '" data-fallback="' + productImageUrl(p) + '"' + (attrs || "") + ">";
  }
  document.addEventListener("error", function (e) {
    var img = e.target;
    if (img && img.tagName === "IMG" && img.dataset && img.dataset.fallback && img.getAttribute("src") !== img.dataset.fallback) {
      img.src = img.dataset.fallback;
    }
  }, true);
  function productUrl(p) { return "p/" + p.id; }

  async function fetchProducts(client, build) {
    var res = await build(client.from("products").select(LIST_FIELDS)).order("sort_order", { ascending: true }).order("id", { ascending: false });
    if (res.error && /sort_order/i.test(res.error.message || "")) {
      res = await build(client.from("products").select(LIST_FIELDS_NO_SORT)).order("id", { ascending: false });
    }
    if (res.error) throw res.error;
    return res.data || [];
  }

  // ---------- En-tête & menu ----------
  var header = document.getElementById("header");
  if (header) {
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 10); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  var menuBtn = document.getElementById("menuToggle");
  var navMobile = document.getElementById("navMobile");
  if (menuBtn && navMobile) {
    var setMenu = function (open) {
      navMobile.classList.toggle("open", open);
      menuBtn.classList.toggle("open", open);
      document.body.classList.toggle("menu-open", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    };
    menuBtn.addEventListener("click", function () { setMenu(!navMobile.classList.contains("open")); });
    navMobile.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
    window.addEventListener("resize", function () { if (window.innerWidth > 900) setMenu(false); });
  }

  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // ---------- Liens vers une section (ex. « Publicité » → campagnes.html, ou index.html#campagnes) ----------
  // Le contenu chargé ensuite (bandeau, articles) pousse les sections vers le bas :
  // on se réaligne sur la section visée tant que le visiteur n'a pas défilé lui-même.
  var userScrolled = false;
  ["wheel", "touchmove", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { userScrolled = true; }, { passive: true });
  });
  function hashTarget() {
    var id = decodeURIComponent((location.hash || "").slice(1));
    return id ? document.getElementById(id) : null;
  }
  function alignToHash(smooth) {
    var t = hashTarget();
    if (!t || userScrolled) return;
    t.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }
  window.__ckAlignHash = function () { alignToHash(false); };
  window.addEventListener("load", function () { alignToHash(false); });
  // Sur l'accueil, les liens « index.html#… » défilent sans recharger la page
  var onHome = /(^\/$|\/index\.html$)/.test(location.pathname);
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="index.html#"], a[href^="#"]');
    if (!a || !onHome || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var id = a.getAttribute("href").split("#")[1];
    var t = id && document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    history.pushState(null, "", "#" + id);
    userScrolled = false;
    t.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ---------- WhatsApp (numéros réglables depuis l'admin) ----------
  var waConfig = {
    wa1: { number: "237690100325", label: "Commandes" },
    wa2: { number: "237695149577", label: "Service client" }
  };
  function formatWa(num) {
    var d = String(num).replace(/\D/g, "");
    var m = /^(237)(\d)(\d{2})(\d{3})(\d{3})$/.exec(d);
    return m ? "+" + m[1] + " " + m[2] + m[3] + " " + m[4] + " " + m[5] : "+" + d;
  }
  var waLoaded = null;
  function loadWaConfig(client) {
    if (waLoaded) return waLoaded;
    waLoaded = (async function () {
      if (!client) return;
      try {
        var res = await client.from("site_settings").select("key,value").in("key", ["wa1_number", "wa1_label", "wa2_number", "wa2_label"]);
        if (res.error || !res.data) return;
        res.data.forEach(function (row) {
          if (!row.value) return;
          var digits = String(row.value).replace(/\D/g, "");
          if (row.key === "wa1_number" && digits.length >= 8) waConfig.wa1.number = digits;
          if (row.key === "wa1_label") waConfig.wa1.label = row.value;
          if (row.key === "wa2_number" && digits.length >= 8) waConfig.wa2.number = digits;
          if (row.key === "wa2_label") waConfig.wa2.label = row.value;
        });
      } catch (e) { console.error(e); }
      // Met à jour tous les liens WhatsApp de la page
      document.querySelectorAll("[data-wa]").forEach(function (a) {
        var w = a.getAttribute("data-wa") === "2" ? waConfig.wa2 : waConfig.wa1;
        a.href = "https://wa.me/" + w.number;
        if (a.hasAttribute("data-wa-text")) a.textContent = formatWa(w.number);
      });
      var ann = document.querySelector(".announce [data-wa]");
      if (ann) ann.textContent = formatWa(waConfig.wa1.number);
    })();
    return waLoaded;
  }
  loadWaConfig(getClient());

  // ---------- Sous-marques ----------
  var subBrandMeta = {};
  var subLoaded = null;
  function loadSubBrandMap(client) {
    if (subLoaded) return subLoaded;
    subLoaded = (async function () {
      if (!client) return;
      try {
        var res = await client.from("sub_brands").select("id,name,category");
        if (res.error || !res.data) return;
        res.data.forEach(function (s) { subBrandMeta[s.id] = s; });
        window.__subBrandMeta = subBrandMeta;
      } catch (e) { console.error(e); }
    })();
    return subLoaded;
  }
  function subBrandName(id) { return (subBrandMeta[id] && subBrandMeta[id].name) || "Sous-marque"; }
  function subBrandMatchesShop(subId, shopCat) {
    var meta = subBrandMeta[subId];
    if (!subId || !meta || !meta.category) return true;
    var c = String(meta.category).toLowerCase();
    if (c === "unisexe" || c === "mixte" || c === "both") return true;
    if (shopCat === "Homme") return c.indexOf("homme") !== -1 || c.indexOf("men") !== -1;
    if (shopCat === "Femme") return c.indexOf("femme") !== -1 || c.indexOf("women") !== -1;
    return true;
  }

  // ---------- Carte article ----------
  // Image et nom ouvrent la fiche ; le nom de la sous-marque ouvre sa page.
  function productCard(p, opts) {
    opts = opts || {};
    var name = escapeHtml(p.name);
    var href = productUrl(p);
    var brand = p.sub_brand_id
      ? '<a class="product-sub" href="sous-marque/' + Number(p.sub_brand_id) + '">' + escapeHtml(subBrandName(p.sub_brand_id)) + "</a>"
      : '<span class="product-sub">COOLESTKIDZ</span>';
    var badgeText = opts.badge != null ? opts.badge : (p.featured ? "Sélection" : "");
    var badge = badgeText ? '<span class="product-badge">' + escapeHtml(badgeText) + "</span>" : "";
    return (
      '<article class="product-card">' +
        '<a class="product-img" href="' + href + '" aria-label="' + name + '">' +
          thumbImg(p, 640, ' alt="' + name + '" loading="lazy" decoding="async" width="400" height="500"') +
          badge +
        "</a>" +
        '<div class="product-info">' +
          brand +
          '<h3><a href="' + href + '">' + name + "</a></h3>" +
          '<div class="price">' + formatPrice(p.price) + "</div>" +
        "</div>" +
      "</article>"
    );
  }
  function renderGrid(el, list, emptyHtml, opts) {
    el.innerHTML = list.length
      ? list.map(function (p) { return productCard(p, opts); }).join("")
      : '<div class="empty">' + emptyHtml + "</div>";
    // Cascade d'apparition (une carte après l'autre)
    el.querySelectorAll(".product-card").forEach(function (c, i) { c.style.setProperty("--i", Math.min(i, 12)); });
    markLoaded(el);
  }

  // Tous les articles, du plus récent au plus ancien (requête partagée par la page)
  var newestLoaded = null;
  function loadNewest(client) {
    if (newestLoaded) return newestLoaded;
    newestLoaded = (async function () {
      var res = await client.from("products").select(LIST_FIELDS_NO_SORT)
        .order("created_at", { ascending: false }).order("id", { ascending: false });
      if (res.error) {
        res = await client.from("products").select(LIST_FIELDS_NO_SORT).order("id", { ascending: false });
      }
      if (res.error) throw res.error;
      return res.data || [];
    })();
    return newestLoaded;
  }

  // ---------- Pièces en avant : les 4 derniers articles ajoutés (automatique) ----------
  var FEATURED_COUNT = 4;
  var featured = document.getElementById("featuredGrid");
  if (featured) {
    (async function () {
      var client = getClient();
      if (!client) { featured.innerHTML = '<div class="empty">Boutique momentanément indisponible.</div>'; return; }
      try {
        await loadSubBrandMap(client);
        var list = (await loadNewest(client)).slice(0, FEATURED_COUNT);
        renderGrid(featured, list, "Aucun article pour le moment.", { badge: "Nouveau" });
        alignToHash(false);
      } catch (e) {
        console.error(e);
        featured.innerHTML = '<div class="empty">Impossible de charger les articles. Réessayez dans un instant.</div>';
      }
    })();
  }

  // ---------- Bandeau défilant : toutes les pièces, photos seules ----------
  var lookTrack = document.getElementById("lookbookTrack");
  if (lookTrack) {
    (async function () {
      var client = getClient();
      var section = document.getElementById("lookbook");
      if (!client) { if (section) section.hidden = true; return; }
      try {
        var all = await loadNewest(client);
        if (!all.length) { if (section) section.hidden = true; return; }
        var itemHtml = function (p, i, copy) {
          return '<button type="button" class="lookbook-item" data-index="' + i + '"' +
            (copy ? ' aria-hidden="true" tabindex="-1"' : ' aria-label="Agrandir la photo : ' + escapeHtml(p.name) + '"') + ">" +
            thumbImg(p, 384, ' alt=""' + (i > 7 || copy ? ' loading="lazy"' : "") + ' decoding="async" width="240" height="300"') +
            "</button>";
        };
        // La liste est affichée deux fois à la suite pour un défilement sans fin
        lookTrack.innerHTML =
          all.map(function (p, i) { return itemHtml(p, i, false); }).join("") +
          all.map(function (p, i) { return itemHtml(p, i, true); }).join("");
        lookTrack.style.setProperty("--lookbook-duration", Math.max(30, all.length * 4) + "s");
        alignToHash(false);

        // Fenêtre photo (pop-up)
        var lbx = document.getElementById("imgLightbox");
        var lbxImg = document.getElementById("imgLightboxImg");
        var current = 0;
        var show = function (i) {
          current = (i + all.length) % all.length;
          var p = all[current];
          lbxImg.src = thumbUrl(p, 1080);
          lbxImg.dataset.fallback = productImageUrl(p);
          lbxImg.alt = p.name || "";
        };
        var open = function (i) {
          show(i);
          lbx.hidden = false;
          document.body.style.overflow = "hidden";
          document.getElementById("imgLightboxClose").focus();
        };
        var close = function () {
          lbx.hidden = true;
          document.body.style.overflow = "";
          lbxImg.removeAttribute("src");
        };
        lookTrack.addEventListener("click", function (e) {
          var b = e.target.closest(".lookbook-item");
          if (b) open(Number(b.getAttribute("data-index")));
        });
        document.getElementById("imgLightboxClose").addEventListener("click", close);
        document.getElementById("imgLightboxPrev").addEventListener("click", function () { show(current - 1); });
        document.getElementById("imgLightboxNext").addEventListener("click", function () { show(current + 1); });
        lbx.addEventListener("click", function (e) { if (e.target === lbx || e.target.classList.contains("img-lightbox-frame")) close(); });
        document.addEventListener("keydown", function (e) {
          if (lbx.hidden) return;
          if (e.key === "Escape") close();
          if (e.key === "ArrowLeft") show(current - 1);
          if (e.key === "ArrowRight") show(current + 1);
        });
        // Balayage du doigt dans la fenêtre photo
        var x0 = null;
        lbx.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
        lbx.addEventListener("touchend", function (e) {
          if (x0 == null) return;
          var dx = e.changedTouches[0].clientX - x0;
          if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1));
          x0 = null;
        }, { passive: true });
      } catch (e) {
        console.error(e);
        if (section) section.hidden = true;
      }
    })();
  }

  // ---------- Boutique Homme / Femme ----------
  var grid = document.getElementById("productsGrid");
  if (grid && grid.dataset.category) {
    var shopCat = grid.dataset.category;
    var chipsEl = document.getElementById("filterChips");
    var countEl = document.getElementById("resultCount");
    var sortEl = document.getElementById("sortSelect");
    var allItems = [];
    var activeLine = "all";

    var applyShop = function () {
      var list = allItems.filter(function (p) {
        if (activeLine === "all") return true;
        if (activeLine === "main") return !p.sub_brand_id;
        return String(p.sub_brand_id) === activeLine;
      });
      var mode = sortEl ? sortEl.value : "default";
      if (mode === "price-asc") list = list.slice().sort(function (a, b) { return (a.price || 0) - (b.price || 0); });
      if (mode === "price-desc") list = list.slice().sort(function (a, b) { return (b.price || 0) - (a.price || 0); });
      if (mode === "new") list = list.slice().sort(function (a, b) { return b.id - a.id; });
      if (countEl) countEl.textContent = list.length + (list.length > 1 ? " articles" : " article");
      renderGrid(grid, list, "Aucun article dans cette sélection.");
    };

    (async function () {
      var client = getClient();
      if (!client) { grid.innerHTML = '<div class="empty">Boutique momentanément indisponible.</div>'; return; }
      try {
        await loadSubBrandMap(client);
        var data = await fetchProducts(client, function (q) { return q; });
        // Vue Homme/Femme : ligne principale + sous-marques ciblées
        allItems = data.filter(function (p) {
          if (!matchesShopCategory(p.category, shopCat)) return false;
          if (p.sub_brand_id && !subBrandMatchesShop(p.sub_brand_id, shopCat)) return false;
          return true;
        });
        if (chipsEl) {
          var lines = [];
          if (allItems.some(function (p) { return !p.sub_brand_id; })) lines.push({ key: "main", label: "COOLESTKIDZ" });
          var seen = {};
          allItems.forEach(function (p) {
            if (p.sub_brand_id && !seen[p.sub_brand_id]) {
              seen[p.sub_brand_id] = true;
              lines.push({ key: String(p.sub_brand_id), label: subBrandName(p.sub_brand_id) });
            }
          });
          if (lines.length > 1) {
            chipsEl.innerHTML = ['<button type="button" class="chip active" data-line="all" aria-pressed="true">Tout voir</button>']
              .concat(lines.map(function (l) {
                return '<button type="button" class="chip" data-line="' + escapeHtml(l.key) + '" aria-pressed="false">' + escapeHtml(l.label) + "</button>";
              })).join("");
            chipsEl.addEventListener("click", function (e) {
              var b = e.target.closest(".chip");
              if (!b) return;
              activeLine = b.getAttribute("data-line");
              chipsEl.querySelectorAll(".chip").forEach(function (c) {
                var on = c === b;
                c.classList.toggle("active", on);
                c.setAttribute("aria-pressed", on ? "true" : "false");
              });
              applyShop();
            });
          }
        }
        if (sortEl) sortEl.addEventListener("change", applyShop);
        applyShop();
      } catch (e) {
        console.error(e);
        grid.innerHTML = '<div class="empty">Impossible de charger les articles. Réessayez dans un instant.</div>';
      }
    })();
  }

  // ---------- Fiche article ----------
  var pdp = document.getElementById("pdp");
  if (pdp) {
    // /produit.html?id=13 ou /p/13 (adresse avec aperçu WhatsApp)
    var id = qs("id") || (location.pathname.match(/\/p\/(\d+)/) || [])[1];
    (async function () {
      var notFound = function () {
        pdp.innerHTML = '<div class="empty">Article introuvable.<br><br><a class="btn btn-outline" href="homme.html">Retour à la boutique</a></div>';
      };
      if (!id || !/^\d+$/.test(String(id))) { setNoindex(); notFound(); return; }
      setCanonical("/p/" + id);
      var client = getClient();
      if (!client) { pdp.innerHTML = '<div class="empty">Boutique momentanément indisponible.</div>'; return; }
      try {
        await Promise.all([loadWaConfig(client), loadSubBrandMap(client)]);
        var res = await client.from("products").select("*").eq("id", id).single();
        if (res.error || !res.data) throw res.error || new Error("not found");
        var data = res.data;
        var cat = displayCategory(data.category);
        var shopPage = cat === "Femme" ? "femme.html" : "homme.html";
        var shopLabel = cat === "Femme" ? "Femme" : "Homme";
        document.title = (data.name || "Article") + " | COOLESTKIDZ";

        var crumbEl = document.getElementById("pdpCrumb");
        if (crumbEl) {
          crumbEl.innerHTML = '<a href="index.html">Accueil</a><span aria-hidden="true">/</span><a href="' + shopPage + '">' + shopLabel + '</a><span aria-hidden="true">/</span><span>' + escapeHtml(data.name) + "</span>";
        }

        var gal = data.gallery;
        if (typeof gal === "string") { try { gal = JSON.parse(gal); } catch (e) { gal = []; } }
        if (!Array.isArray(gal) || !gal.length) {
          gal = data.image ? [{ image: data.image, label: "", price: data.price }] : [];
        }
        gal = gal.filter(function (v) { return v && typeof v === "object"; });
        if (!gal.length) gal = [{ image: "", label: "", price: data.price }];

        var slides = gal.map(function (v, i) {
          var src = safeImg(v.image);
          var pr = v.price != null && v.price !== "" ? Number(v.price) : data.price;
          return (
            '<div class="pdp-slide" data-index="' + i + '" data-price="' + escapeHtml(pr) + '" data-label="' + escapeHtml(v.label || "") + '">' +
              (src ? '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(data.name + (v.label ? ", " + v.label : "")) + '"' + (i ? ' loading="lazy"' : "") + ">"
                   : '<div class="ph">' + escapeHtml(data.name) + "</div>") +
              (v.label ? '<span class="pdp-slide-label">' + escapeHtml(v.label) + "</span>" : "") +
            "</div>"
          );
        }).join("");
        var many = gal.length > 1;
        var thumbs = many
          ? '<div class="pdp-thumbs" role="tablist">' + gal.map(function (v, i) {
              var src = safeImg(v.image);
              return '<button type="button" class="pdp-thumb' + (i === 0 ? " active" : "") + '" data-index="' + i + '" aria-label="Vue ' + (i + 1) + (v.label ? ", " + escapeHtml(v.label) : "") + '">' +
                (src ? '<img src="' + escapeHtml(src) + '" alt="" loading="lazy">' : "") + "</button>";
            }).join("") + "</div>"
          : "";
        var labelled = gal.filter(function (v) { return v.label; }).length > 1;
        var variants = labelled
          ? '<div class="pdp-variants" role="group" aria-label="Variantes">' + gal.map(function (v, i) {
              return v.label ? '<button type="button" class="chip' + (i === 0 ? " active" : "") + '" data-index="' + i + '">' + escapeHtml(v.label) + "</button>" : "";
            }).join("") + "</div>"
          : "";
        var firstPrice = gal[0].price != null && gal[0].price !== "" ? Number(gal[0].price) : data.price;
        var firstLabel = gal[0].label || "";
        var brandHtml = data.sub_brand_id
          ? '<a href="sous-marque/' + Number(data.sub_brand_id) + '">' + escapeHtml(subBrandName(data.sub_brand_id)) + "</a>"
          : "COOLESTKIDZ";

        pdp.innerHTML =
          '<div class="pdp-media">' +
            '<div class="pdp-gallery" id="pdpGallery">' + slides + "</div>" +
            (many ? '<button type="button" class="pdp-arrow prev" aria-label="Vue précédente" disabled>←</button><button type="button" class="pdp-arrow next" aria-label="Vue suivante">→</button>' : "") +
            thumbs +
          "</div>" +
          '<div class="pdp-info">' +
            '<div class="pdp-brand">' + brandHtml + " · " + escapeHtml(cat) + "</div>" +
            "<h1>" + escapeHtml(data.name) + "</h1>" +
            '<div class="price" id="pdpPrice">' + formatPrice(firstPrice) + "</div>" +
            '<p class="pdp-variant-label" id="pdpVariantLabel">' + escapeHtml(firstLabel) + "</p>" +
            variants +
            '<p class="desc">' + escapeHtml(data.description || "Pièce COOLESTKIDZ.") + "</p>" +
            '<div class="pdp-actions">' +
              '<p class="pdp-wa-label">Commander sur WhatsApp</p>' +
              '<div class="pdp-wa-row" id="pdpWaRow">' +
                '<a class="btn btn-dark pdp-wa-btn" id="pdpWa1" href="#" target="_blank" rel="noopener">' + escapeHtml(waConfig.wa1.label) + "</a>" +
                '<a class="btn btn-outline pdp-wa-btn" id="pdpWa2" href="#" target="_blank" rel="noopener">' + escapeHtml(waConfig.wa2.label) + "</a>" +
              "</div>" +
              '<a class="pdp-back" href="' + shopPage + '">← Retour à la collection ' + shopLabel + "</a>" +
            "</div>" +
            '<div class="accordion">' +
              "<details open><summary>Comment commander</summary><ul>" +
                "<li>Choisissez la variante qui vous plaît.</li>" +
                "<li>Touchez « " + escapeHtml(waConfig.wa1.label) + " » ou « " + escapeHtml(waConfig.wa2.label) + " » : le message est déjà prêt.</li>" +
                "<li>Un conseiller confirme la disponibilité, votre taille et les modalités de livraison.</li>" +
              "</ul></details>" +
              "<details><summary>Taille et conseil</summary><p>Indiquez votre taille habituelle dans le message : notre équipe vous oriente vers la bonne coupe avant de valider la commande.</p></details>" +
              '<details><summary>Partager</summary><p><button type="button" class="link-arrow" id="pdpShare">Copier le lien de l&#39;article</button></p></details>' +
            "</div>" +
          "</div>";

        var shareUrl = location.origin + "/p/" + data.id;
        var priceEl = document.getElementById("pdpPrice");
        var labEl = document.getElementById("pdpVariantLabel");
        var wa1 = document.getElementById("pdpWa1");
        var wa2 = document.getElementById("pdpWa2");
        function updateVariant(price, label) {
          if (priceEl.textContent && priceEl.textContent !== formatPrice(price)) {
            priceEl.classList.remove("flash"); void priceEl.offsetWidth; priceEl.classList.add("flash");
          }
          priceEl.textContent = formatPrice(price);
          labEl.textContent = label || "";
          var msg = "Bonjour COOLESTKIDZ 👋\n\nJe suis intéressé(e) par cet article :\n" + data.name +
            (label ? "\nVariante : " + label : "") + "\nPrix : " + formatPrice(price) +
            "\n\nLien de l'article :\n" + shareUrl;
          var q = encodeURIComponent(msg);
          wa1.href = "https://wa.me/" + waConfig.wa1.number + "?text=" + q;
          wa2.href = "https://wa.me/" + waConfig.wa2.number + "?text=" + q;
        }
        updateVariant(firstPrice, firstLabel);

        var shareBtn = document.getElementById("pdpShare");
        if (shareBtn) {
          shareBtn.addEventListener("click", async function () {
            try {
              if (navigator.share) await navigator.share({ title: data.name, url: shareUrl });
              else { await navigator.clipboard.writeText(shareUrl); shareBtn.textContent = "Lien copié ✓"; toast("Lien de l'article copié"); }
            } catch (e) { /* partage annulé */ }
          });
        }

        var galleryEl = document.getElementById("pdpGallery");
        if (galleryEl && many) {
          var slidesEls = galleryEl.querySelectorAll(".pdp-slide");
          var prev = pdp.querySelector(".pdp-arrow.prev");
          var next = pdp.querySelector(".pdp-arrow.next");
          var current = 0;
          var goTo = function (i) {
            i = Math.max(0, Math.min(slidesEls.length - 1, i));
            galleryEl.scrollTo({ left: slidesEls[i].offsetLeft - galleryEl.offsetLeft, behavior: "smooth" });
          };
          var sync = function () {
            var w = galleryEl.clientWidth || 1;
            var i = Math.round(galleryEl.scrollLeft / w);
            if (i === current) return;
            current = i;
            var sl = slidesEls[i];
            if (!sl) return;
            updateVariant(Number(sl.getAttribute("data-price")) || data.price, sl.getAttribute("data-label") || "");
            pdp.querySelectorAll(".pdp-thumb, .pdp-variants .chip").forEach(function (b) {
              b.classList.toggle("active", Number(b.getAttribute("data-index")) === i);
            });
            if (prev) prev.disabled = i === 0;
            if (next) next.disabled = i === slidesEls.length - 1;
          };
          galleryEl.addEventListener("scroll", function () { window.requestAnimationFrame(sync); }, { passive: true });
          if (prev) prev.addEventListener("click", function () { goTo(current - 1); });
          if (next) next.addEventListener("click", function () { goTo(current + 1); });
          pdp.addEventListener("click", function (e) {
            var b = e.target.closest(".pdp-thumb, .pdp-variants .chip");
            if (b) goTo(Number(b.getAttribute("data-index")));
          });
        }

        // Vous aimerez aussi : même collection, autres articles
        var relSec = document.getElementById("related");
        var relGrid = document.getElementById("relatedGrid");
        if (relSec && relGrid) {
          try {
            var all = await fetchProducts(client, function (q) { return q.neq("id", data.id); });
            var rel = all.filter(function (p) { return matchesShopCategory(p.category, shopLabel); }).slice(0, 4);
            if (rel.length) { renderGrid(relGrid, rel, ""); relSec.hidden = false; }
          } catch (e) { console.error(e); }
        }
      } catch (e) {
        console.error(e);
        setNoindex();
        notFound();
      }
    })();
  }

  // ---------- Liste des sous-marques ----------
  var sbGridEl = document.getElementById("subbrandsGrid");
  if (sbGridEl) {
    (async function () {
      var client = getClient();
      if (!client) { sbGridEl.innerHTML = '<div class="empty">Momentanément indisponible.</div>'; return; }
      try {
        var res = await client.from("sub_brands").select("*").order("id");
        if (res.error) throw res.error;
        var list = res.data || [];
        if (!list.length) { sbGridEl.innerHTML = '<div class="empty">Aucune sous-marque pour le moment.</div>'; return; }
        var isFull = location.pathname.indexOf("sous-marques") !== -1;
        var shown = isFull ? list : list.slice(0, 4);
        sbGridEl.innerHTML = shown.map(function (s) {
          var logo = safeImg(s.logo);
          var img = logo
            ? '<img src="' + escapeHtml(logo) + '" alt="' + escapeHtml(s.name) + '" loading="lazy">'
            : '<div class="ph">' + escapeHtml(s.name || "?") + "</div>";
          return (
            '<a class="sb-card" href="sous-marque/' + Number(s.id) + '">' +
              '<div class="sb-card-img">' + img + "</div>" +
              '<div class="sb-card-body">' +
                "<h3>" + escapeHtml(s.name) + "</h3>" +
                (s.description ? "<p>" + escapeHtml(s.description) + "</p>" : "") +
                '<span class="sb-card-cta">Voir les articles →</span>' +
              "</div>" +
            "</a>"
          );
        }).join("");
      } catch (e) {
        console.error(e);
        sbGridEl.innerHTML = '<div class="empty">Impossible de charger les sous-marques.</div>';
      }
    })();
  }

  // ---------- Page d'une sous-marque ----------
  var sbTitle = document.getElementById("sbTitle");
  if (sbTitle) {
    var sbIdRaw = qs("id") || (location.pathname.match(/\/sous-marque\/(\d+)/) || [])[1];
    var sbId = sbIdRaw ? Number(sbIdRaw) : NaN;
    var pgrid = document.getElementById("productsGrid");
    (async function () {
      var client = getClient();
      if (sbIdRaw && !isNaN(sbId)) setCanonical("/sous-marque/" + sbId);
      else setNoindex();
      if (!client || !sbIdRaw || isNaN(sbId)) {
        if (pgrid) pgrid.innerHTML = '<div class="empty">Sous-marque introuvable.</div>';
        return;
      }
      try {
        await loadSubBrandMap(client);
        var res = await client.from("sub_brands").select("*").eq("id", sbId).single();
        if (res.error || !res.data) throw res.error || new Error("not found");
        var sb = res.data;
        sbTitle.textContent = sb.name;
        var crumb = document.getElementById("sbCrumb");
        if (crumb) crumb.textContent = sb.name;
        var descEl = document.getElementById("sbDesc");
        if (descEl) descEl.textContent = sb.description || "";
        var siteEl = document.getElementById("sbSite");
        if (siteEl && sb.website && /^https?:\/\//i.test(sb.website)) {
          siteEl.innerHTML = '<a class="link-arrow" href="' + escapeHtml(sb.website) + '" target="_blank" rel="noopener">Site officiel</a>';
          siteEl.hidden = false;
        }
        document.title = sb.name + " | COOLESTKIDZ";
        var list = await fetchProducts(client, function (q) { return q.eq("sub_brand_id", sbId); });
        var titleEl = document.querySelector(".sb-products-title");
        if (titleEl) titleEl.textContent = list.length ? list.length + (list.length > 1 ? " articles" : " article") : "Articles de cette ligne";
        if (pgrid) renderGrid(pgrid, list, "Aucun article dans cette ligne pour le moment.");
      } catch (e) {
        console.error(e);
        if (pgrid) pgrid.innerHTML = '<div class="empty">Impossible de charger cette sous-marque.</div>';
      }
    })();
  }

  // ---------- Formulaire de contact → WhatsApp ----------
  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = contactForm.elements;
      var name = (f.name.value || "").trim();
      var message = (f.message.value || "").trim();
      var note = document.getElementById("contactNote");
      [f.name, f.message].forEach(function (el) { el.style.borderColor = ""; });
      if (!name || !message) {
        if (!name) f.name.style.borderColor = "var(--red)";
        if (!message) f.message.style.borderColor = "var(--red)";
        if (note) note.textContent = "Merci d'indiquer votre nom et votre message.";
        return;
      }
      await loadWaConfig(getClient());
      var email = (f.email.value || "").trim();
      var subject = f.subject ? f.subject.value : "";
      var text = "Bonjour COOLESTKIDZ 👋\n\n" +
        (subject ? "Sujet : " + subject + "\n" : "") +
        "Nom : " + name + "\n" + (email ? "Email : " + email + "\n" : "") +
        "\n" + message;
      window.open("https://wa.me/" + waConfig.wa1.number + "?text=" + encodeURIComponent(text), "_blank", "noopener");
      if (note) note.textContent = "WhatsApp s'est ouvert avec votre message, il ne reste qu'à l'envoyer.";
      toast("WhatsApp est ouvert avec votre message");
    });
  }

  // Images des collections (réglables dans l'admin) : servies directement par
  // /cat/homme.jpg et /cat/femme.jpg (voir api/cat-image.js), sans remplacement en JS.

  // ---------- Micro-interactions ----------
  // Filet de sécurité : toute photo déjà chargée est rendue visible
  window.addEventListener("load", function () { markLoaded(document); });
  setTimeout(function () { markLoaded(document); }, 4000);

  // Apparition douce au défilement (titres de section, engagements, vidéos).
  // Seuls les éléments encore sous l'écran sont concernés : rien ne clignote au chargement.
  if ("IntersectionObserver" in window && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); revealIO.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    document.querySelectorAll(".section-head, .service, .film-item, .about-text, .about-visual, .contact-grid > *").forEach(function (el, i) {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add("reveal");
      el.style.transitionDelay = (el.classList.contains("service") || el.classList.contains("film-item") ? (i % 3) * 90 : 0) + "ms";
      revealIO.observe(el);
    });
  }

  // Bouton « Haut de page »
  (function () {
    var b = document.createElement("button");
    b.type = "button"; b.className = "to-top"; b.setAttribute("aria-label", "Haut de page"); b.textContent = "↑";
    document.body.appendChild(b);
    var onS = function () { b.classList.toggle("show", window.scrollY > window.innerHeight * 1.5); };
    window.addEventListener("scroll", onS, { passive: true }); onS();
    b.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  })();

  // ---------- Vidéos publicitaires ----------
  var lb = document.getElementById("videoLightbox");
  var player = document.getElementById("videoLightboxPlayer");
  function openLightbox(v) {
    if (!lb || !player) return;
    var source = v.querySelector("source");
    player.src = (source && source.src) || v.currentSrc || "";
    player.muted = false;
    player.loop = true;
    player.controls = true;
    player.currentTime = 0;
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    player.play().catch(function () {});
    var c = document.getElementById("videoLightboxClose");
    if (c) c.focus();
  }
  // Vidéos : démarrent seules dès que la section approche de l'écran, puis tournent
  // en boucle muette continue, sans contrôles ni pause. Elles ne se téléchargent
  // qu'à ce moment-là (économise les données mobiles).
  var brandVideos = Array.prototype.slice.call(document.querySelectorAll(".brand-video"));
  function startVideo(v) {
    if (!v.dataset.started) {
      v.dataset.started = "1";
      v.autoplay = true;
      v.preload = "auto";
    }
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () {});
  }
  // Relance toute vidéo démarrée qui serait à l'arrêt (refus du navigateur,
  // mode économie d'énergie, réseau lent, retour sur l'onglet…)
  function resumeVideos() {
    brandVideos.forEach(function (v) {
      if (v.dataset.started && v.paused && !v.dataset.allowPause) startVideo(v);
    });
  }
  var videoObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          en.target.dataset.visible = en.isIntersecting ? "1" : "";
        });
        // Dès que la section arrive à l'écran, toutes ses vidéos démarrent
        // (y compris celles encore cachées à droite du carrousel sur mobile)
        if (entries.some(function (en) { return en.isIntersecting; })) {
          brandVideos.forEach(function (v) { v.dataset.visible = "1"; startVideo(v); });
        }
      }, { rootMargin: "400px 0px" })
    : null;
  if (brandVideos.length) {
    setInterval(function () {
      if (document.hidden) return;
      brandVideos.forEach(function (v) {
        if (v.dataset.started && v.dataset.visible && v.paused && !v.dataset.allowPause) startVideo(v);
      });
    }, 1500);
    // Le premier contact avec l'écran débloque la lecture sur les téléphones qui la refusent
    ["touchstart", "touchend", "pointerdown", "click", "keydown", "scroll"].forEach(function (ev) {
      window.addEventListener(ev, resumeVideos, { passive: true });
    });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) resumeVideos(); });
    window.addEventListener("pageshow", resumeVideos);
  }
  brandVideos.forEach(function (v) {
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute("muted", "");
    v.loop = true;
    v.controls = false;
    v.setAttribute("playsinline", "");
    v.setAttribute("webkit-playsinline", "");
    ["loadedmetadata", "loadeddata", "canplay", "stalled", "suspend"].forEach(function (ev) {
      v.addEventListener(ev, function () { if (v.dataset.started && v.paused) startVideo(v); });
    });
    v.addEventListener("pause", function () { if (!v.dataset.allowPause && v.dataset.started) startVideo(v); });
    v.addEventListener("ended", function () { v.currentTime = 0; startVideo(v); });
    if (videoObserver) videoObserver.observe(v);
    else startVideo(v);
    var item = v.closest(".film-item") || v;
    item.addEventListener("click", function (e) { e.preventDefault(); openLightbox(v); });
    item.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(v); }
    });
  });
  if (lb && player) {
    var closeLb = function () {
      lb.hidden = true;
      player.pause();
      player.removeAttribute("src");
      player.load();
      document.body.style.overflow = "";
    };
    var closeBtn = document.getElementById("videoLightboxClose");
    if (closeBtn) closeBtn.addEventListener("click", closeLb);
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !lb.hidden) closeLb(); });
  }
})();
