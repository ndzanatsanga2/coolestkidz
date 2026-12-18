// CoolestKidz — shared frontend
(function () {
  function getClient() {
    var cfg = window.COOLESTKIDZ_CONFIG || {};
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) return null;
    return window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  }

  function formatPrice(n) {
    return new Intl.NumberFormat("fr-FR").format(n || 0) + " FCFA";
  }

  function escapeHtml(t) {
    var d = document.createElement("div");
    d.textContent = t || "";
    return d.innerHTML;
  }

  function normalizeCategory(cat) {
    var c = (cat || "").toLowerCase();
    if (c.indexOf("uni") !== -1 || c.indexOf("mixte") !== -1 || c.indexOf("both") !== -1) {
      return "Unisexe";
    }
    if (c.indexOf("femme") !== -1 || c.indexOf("women") !== -1 || c.indexOf("woman") !== -1) {
      return "Femme";
    }
    if (c.indexOf("enfant") !== -1 || c.indexOf("kids") !== -1 || c.indexOf("kid") !== -1) {
      return "Femme";
    }
    return "Homme";
  }

  function matchesShopCategory(productCat, shopCat) {
    var n = normalizeCategory(productCat);
    if (n === "Unisexe") return shopCat === "Homme" || shopCat === "Femme";
    return n === shopCat;
  }

  function displayCategory(cat) {
    var n = normalizeCategory(cat);
    if (n === "Unisexe") return "Unisexe";
    return n;
  }

  function qs(name) {
    return new URLSearchParams(location.search).get(name);
  }

  var header = document.getElementById("header");
  if (header) {
    window.addEventListener("scroll", function () {
      header.classList.toggle("scrolled", window.scrollY > 30);
    }, { passive: true });
  }

  var menuBtn = document.getElementById("menuToggle");
  var navMobile = document.getElementById("navMobile");
  if (menuBtn && navMobile) {
    var backdrop = document.getElementById("navBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("button");
      backdrop.type = "button";
      backdrop.id = "navBackdrop";
      backdrop.className = "nav-backdrop";
      backdrop.setAttribute("aria-label", "Fermer le menu");
      document.body.appendChild(backdrop);
    }
    function closeMenu() {
      navMobile.classList.remove("open");
      backdrop.classList.remove("open");
      document.body.style.overflow = "";
    }
    function openMenu() {
      navMobile.classList.add("open");
      backdrop.classList.add("open");
      document.body.style.overflow = "hidden";
    }
    menuBtn.addEventListener("click", function () {
      if (navMobile.classList.contains("open")) closeMenu();
      else openMenu();
    });
    backdrop.addEventListener("click", closeMenu);
    navMobile.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", closeMenu);
    });
  }


  var waConfig = {
    wa1: { number: "237690100325", label: "Commandes" },
    wa2: { number: "237695149577", label: "Service client" }
  };

  async function loadWaConfig(client) {
    if (!client) return;
    try {
      var res = await client.from("site_settings").select("key,value").in("key", [
        "wa1_number", "wa1_label", "wa2_number", "wa2_label"
      ]);
      if (res.error || !res.data) return;
      res.data.forEach(function (row) {
        if (!row.value) return;
        if (row.key === "wa1_number") waConfig.wa1.number = String(row.value).replace(/\D/g, "");
        if (row.key === "wa1_label") waConfig.wa1.label = row.value;
        if (row.key === "wa2_number") waConfig.wa2.number = String(row.value).replace(/\D/g, "");
        if (row.key === "wa2_label") waConfig.wa2.label = row.value;
      });
    } catch (e) {
      console.error(e);
    }
  }

  var subBrandMap = {};

  async function loadSubBrandMap(client) {
    if (!client) return;
    try {
      var res = await client.from("sub_brands").select("id,name,category");
      if (res.error || !res.data) return;
      subBrandMap = {};
      window.__subBrandMeta = {};
      res.data.forEach(function (s) {
        subBrandMap[s.id] = s.name;
        window.__subBrandMeta[s.id] = s;
      });
    } catch (e) {
      console.error(e);
    }
  }

  function subBrandMatchesShop(subId, shopCat) {
    if (!subId || !window.__subBrandMeta) return true;
    var meta = window.__subBrandMeta[subId];
    if (!meta || !meta.category) return true;
    var c = String(meta.category).toLowerCase();
    if (c === "unisexe" || c === "mixte" || c === "both") return true;
    if (shopCat === "Homme") return c.indexOf("homme") !== -1 || c.indexOf("men") !== -1;
    if (shopCat === "Femme") return c.indexOf("femme") !== -1 || c.indexOf("women") !== -1;
    return true;
  }

  function productCard(p) {
    var cat = displayCategory(p.category);
    var img = p.image
      ? '<img src="' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.name) + '" loading="lazy">'
      : '<div class="ph">' + escapeHtml(p.name) + "</div>";
    var badge = p.featured ? '<span class="product-badge">Nouveau</span>' : "";
    var brandLabel = p.sub_brand_id
      ? (subBrandMap[p.sub_brand_id] || "Sous-marque")
      : "CoolestKidz";
    // Sous-marque : lien vers la page de la ligne ; sinon fiche article
    var href = p.sub_brand_id
      ? "sous-marque.html?id=" + p.sub_brand_id
      : "p/" + p.id;
    var titleHtml =
      '<div class="product-sub">' + escapeHtml(brandLabel) + "</div>" +
      "<h3>" + escapeHtml(p.name) + "</h3>";
    return (
      '<a class="product-card" href="' + href + '">' +
      '<div class="product-img">' + img + badge + "</div>" +
      '<div class="product-info">' +
      '<div class="cat">' + escapeHtml(cat) + "</div>" +
      titleHtml +
      '<div class="price">' + formatPrice(p.price) + "</div>" +
      "</div></a>"
    );
  }

  var featured = document.getElementById("featuredGrid");
  if (featured) {
    (async function () {
      var client = getClient();
      if (!client) {
        featured.innerHTML = '<div class="empty">Configuration requise.</div>';
        return;
      }
      try {
        await loadSubBrandMap(client);
        // À la une : uniquement les articles cochés « Mettre en avant »
        var res = await client
          .from("products")
          .select("*")
          .eq("featured", true)
          .order("sort_order", { ascending: true })
          .order("id", { ascending: false });
        if (res.error && /sort_order/i.test(res.error.message || "")) {
          res = await client.from("products").select("*").eq("featured", true).order("id", { ascending: false });
        }
        if (res.error) throw res.error;
        var list = res.data || [];
        featured.innerHTML = list.length
          ? list.map(productCard).join("")
          : '<div class="empty">Aucun article mis en avant pour le moment.</div>';
      } catch (e) {
        console.error(e);
        featured.innerHTML = '<div class="empty">Impossible de charger.</div>';
      }
    })();
  }

  var grid = document.getElementById("productsGrid");
  if (grid && grid.dataset.category) {
    var cat = grid.dataset.category;
    (async function () {
      var client = getClient();
      if (!client) {
        grid.innerHTML = '<div class="empty">Configuration requise.</div>';
        return;
      }
      try {
        await loadSubBrandMap(client);
        var res = await client.from("products").select("*").order("sort_order", { ascending: true }).order("id", { ascending: false });
        if (res.error && /sort_order/i.test(res.error.message || "")) {
          res = await client.from("products").select("*").order("id", { ascending: false });
        }
        if (res.error) throw res.error;
        // Vue globale Homme/Femme : principale + sous-marques ciblées
        var list = (res.data || []).filter(function (p) {
          if (!matchesShopCategory(p.category, cat)) return false;
          if (p.sub_brand_id && !subBrandMatchesShop(p.sub_brand_id, cat)) return false;
          return true;
        });
        grid.innerHTML = list.length
          ? list.map(productCard).join("")
          : '<div class="empty">Aucun article dans cette collection.</div>';
      } catch (e) {
        console.error(e);
        grid.innerHTML = '<div class="empty">Impossible de charger.</div>';
      }
    })();
  }

  var pdp = document.getElementById("pdp");
  if (pdp) {
    // /produit.html?id=13 ou /p/13 (adresse avec aperçu WhatsApp)
    var id = qs("id") || (location.pathname.match(/\/p\/(\d+)/) || [])[1];
    (async function () {
      if (!id) {
        pdp.innerHTML = '<div class="empty">Article introuvable.</div>';
        return;
      }
      var client = getClient();
      if (!client) {
        pdp.innerHTML = '<div class="empty">Configuration requise.</div>';
        return;
      }
      try {
        await loadWaConfig(client);
        var res = await client.from("products").select("*").eq("id", id).single();
        if (res.error || !res.data) throw res.error || new Error("not found");
        var data = res.data;
        var cat = displayCategory(data.category);
        document.title = (data.name || "Article") + " — CoolestKidz";
        var gal = data.gallery;
        if (typeof gal === "string") {
          try { gal = JSON.parse(gal); } catch (e) { gal = []; }
        }
        if (!Array.isArray(gal) || !gal.length) {
          gal = data.image
            ? [{ image: data.image, label: "", price: data.price }]
            : [];
        }
        var slides = gal.map(function (v) {
          var src = v.image || "";
          var lab = v.label
            ? '<span class="pdp-slide-label">' + escapeHtml(v.label) + "</span>"
            : "";
          var pr = v.price != null ? v.price : data.price;
          return (
            '<div class="pdp-slide" data-price="' + pr + '" data-label="' + escapeHtml(v.label || "") + '">' +
            (src
              ? '<img src="' + escapeHtml(src) + '" alt="">'
              : '<div class="ph">' + escapeHtml(data.name) + "</div>") +
            lab +
            "</div>"
          );
        }).join("");
        if (!slides) {
          slides =
            '<div class="pdp-slide" data-price="' +
            data.price +
            '"><div class="ph">' +
            escapeHtml(data.name) +
            "</div></div>";
        }
        var firstPrice = gal[0] && gal[0].price != null ? gal[0].price : data.price;
        var firstLabel = gal[0] && gal[0].label ? gal[0].label : "";
        pdp.innerHTML =
          '<div class="pdp-media">' +
          '<div class="pdp-gallery" id="pdpGallery">' +
          slides +
          "</div>" +
          (gal.length > 1
            ? '<p class="pdp-swipe-hint">← Glisser pour voir les variantes →</p>'
            : "") +
          "</div>" +
          '<div class="pdp-info">' +
          '<div class="cat">' +
          escapeHtml(cat) +
          "</div>" +
          "<h1>" +
          escapeHtml(data.name) +
          "</h1>" +
          '<div class="price" id="pdpPrice">' +
          formatPrice(firstPrice) +
          "</div>" +
          '<p class="pdp-variant-label" id="pdpVariantLabel">' +
          escapeHtml(firstLabel) +
          "</p>" +
          '<p class="desc">' +
          escapeHtml(data.description || "Pièce CoolestKidz — qualité premium.") +
          "</p>" +
          '<div class="pdp-actions">' +
          '<p class="pdp-wa-label">Commander via WhatsApp — choisissez un contact</p>' +
          '<div class="pdp-wa-row" id="pdpWaRow">' +
          '<a class="btn btn-red pdp-wa-btn" id="pdpWa1" href="#" target="_blank" rel="noopener">' +
          escapeHtml(waConfig.wa1.label) + '</a>' +
          '<a class="btn btn-red pdp-wa-btn" id="pdpWa2" href="#" target="_blank" rel="noopener">' +
          escapeHtml(waConfig.wa2.label) + '</a>' +
          "</div>" +
          '<a class="btn btn-outline-dark" href="' +
          (cat === "Femme" ? "femme.html" : "homme.html") +
          '">Retour</a>' +
          "</div></div>";

        function updatePdpVariant(price, label) {
          var priceEl = document.getElementById("pdpPrice");
          var labEl = document.getElementById("pdpVariantLabel");
          if (priceEl) priceEl.textContent = formatPrice(price);
          if (labEl) labEl.textContent = label || "";
          var msg =
            "Bonjour CoolestKidz 👋\n\nJe suis intéressé(e) par cet article :\n" +
            data.name +
            (label ? "\nVariante : " + label : "") +
            "\nPrix : " +
            formatPrice(price) +
            "\n\nLien de l'article :\n" +
            (location.origin + "/p/" + data.id);
          var q = encodeURIComponent(msg);
          var wa1 = document.getElementById("pdpWa1");
          var wa2 = document.getElementById("pdpWa2");
          if (wa1) {
            wa1.href = "https://wa.me/" + waConfig.wa1.number + "?text=" + q;
            wa1.textContent = waConfig.wa1.label;
          }
          if (wa2) {
            wa2.href = "https://wa.me/" + waConfig.wa2.number + "?text=" + q;
            wa2.textContent = waConfig.wa2.label;
          }
        }
        updatePdpVariant(firstPrice, firstLabel);

        var galleryEl = document.getElementById("pdpGallery");
        if (galleryEl && gal.length > 1) {
          var slidesEls = galleryEl.querySelectorAll(".pdp-slide");
          function syncFromScroll() {
            var mid = galleryEl.scrollLeft + galleryEl.clientWidth / 2;
            var best = slidesEls[0];
            var bestDist = Infinity;
            slidesEls.forEach(function (sl) {
              var center = sl.offsetLeft + sl.offsetWidth / 2;
              var d = Math.abs(center - mid);
              if (d < bestDist) {
                bestDist = d;
                best = sl;
              }
            });
            if (best) {
              updatePdpVariant(
                Number(best.getAttribute("data-price")) || data.price,
                best.getAttribute("data-label") || ""
              );
            }
          }
          galleryEl.addEventListener("scroll", syncFromScroll, {
            passive: true,
          });
        }
      } catch (e) {
        console.error(e);
        pdp.innerHTML = '<div class="empty">Article introuvable.</div>';
      }
    })();
  }

  var sbGridEl = document.getElementById("subbrandsGrid");
  if (sbGridEl) {
    (async function () {
      var client = getClient();
      if (!client) {
        sbGridEl.innerHTML = '<div class="empty">Configuration requise.</div>';
        return;
      }
      try {
        var res = await client.from("sub_brands").select("*").order("id");
        if (res.error) throw res.error;
        var list = res.data || [];
        if (!list.length) {
          sbGridEl.innerHTML = '<div class="empty">Aucune sous-marque pour le moment.</div>';
          return;
        }
        var isFull = location.pathname.indexOf("sous-marques") !== -1;
        var shown = isFull ? list : list.slice(0, 4);
        sbGridEl.innerHTML = shown
          .map(function (s) {
            var logo = s.logo
              ? '<div class="sb-card-img"><img src="' + escapeHtml(s.logo) + '" alt="' + escapeHtml(s.name) + '"></div>'
              : '<div class="sb-card-img"><div class="ph">' + escapeHtml((s.name || "?")[0]) + "</div></div>";
            return (
              '<a class="sb-card" href="sous-marque.html?id=' + s.id + '">' +
              logo +
              '<div class="sb-card-body">' +
              "<h3>" + escapeHtml(s.name) + "</h3>" +
              "<p>" + escapeHtml(s.description || "") + "</p>" +
              '<span class="sb-card-cta">Voir les articles →</span>' +
              "</div></a>"
            );
          })
          .join("");
      } catch (e) {
        console.error(e);
        sbGridEl.innerHTML = '<div class="empty">Impossible de charger.</div>';
      }
    })();
  }

  var sbTitle = document.getElementById("sbTitle");
  if (sbTitle) {
    var sbIdRaw = qs("id");
    var sbId = sbIdRaw ? Number(sbIdRaw) : NaN;
    var pgrid = document.getElementById("productsGrid");
    (async function () {
      var client = getClient();
      if (!client || !sbIdRaw || isNaN(sbId)) {
        if (pgrid) pgrid.innerHTML = '<div class="empty">Sous-marque introuvable.</div>';
        return;
      }
      try {
        var res = await client.from("sub_brands").select("*").eq("id", sbId).single();
        if (res.error || !res.data) throw res.error || new Error("not found");
        var sb = res.data;
        sbTitle.textContent = sb.name;
        var descEl = document.getElementById("sbDesc");
        if (descEl) descEl.textContent = sb.description || "";
        document.title = sb.name + " — CoolestKidz";
        var res2 = await client
          .from("products")
          .select("*")
          .eq("sub_brand_id", sbId)
          .order("id", { ascending: false });
        if (res2.error) throw res2.error;
        var list = res2.data || [];
        var titleEl = document.querySelector(".sb-products-title");
        if (titleEl) {
          titleEl.textContent =
            list.length
              ? "Articles de cette ligne (" + list.length + ")"
              : "Articles de cette ligne";
        }
        if (pgrid) {
          pgrid.innerHTML = list.length
            ? list.map(function (p) {
                // Sur la page sous-marque : ouvrir la fiche article
                var card = productCard(p);
                return card.replace(
                  /href="sous-marque\.html\?id=\d+"/,
                  'href="p/' + p.id + '"'
                );
              }).join("")
            : '<div class="empty">Aucun article lié à cette sous-marque pour le moment.<br><small>Dans l’admin → Sous-marques → Ouvrir → « + Article ».</small></div>';
        }
      } catch (e) {
        console.error(e);
        if (pgrid) pgrid.innerHTML = '<div class="empty">Impossible de charger cette sous-marque.</div>';
      }
    })();
  }

  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = contactForm.querySelector('button[type="submit"]');
      if (btn) {
        var t = btn.textContent;
        btn.textContent = "Message envoyé";
        btn.disabled = true;
        setTimeout(function () {
          btn.textContent = t;
          btn.disabled = false;
          contactForm.reset();
        }, 2500);
      }
    });
  }


  // Images cartes Homme / Femme (admin configurable)
  (async function () {
    var hommeBg = document.getElementById("catHommeBg");
    var femmeBg = document.getElementById("catFemmeBg");
    if (!hommeBg && !femmeBg) return;
    var client = getClient();
    if (!client) return;
    try {
      var res = await client.from("site_settings").select("key,value").in("key", [
        "cat_homme_image",
        "cat_femme_image"
      ]);
      if (res.error || !res.data) return;
      res.data.forEach(function (row) {
        if (!row.value) return;
        if (row.key === "cat_homme_image" && hommeBg) {
          hommeBg.style.backgroundImage = "url('" + row.value + "')";
        }
        if (row.key === "cat_femme_image" && femmeBg) {
          femmeBg.style.backgroundImage = "url('" + row.value + "')";
        }
      });
    } catch (e) {
      console.error(e);
    }
  })();

  // Brand videos: boucle muette sans contrôles / sans pause
  document.querySelectorAll(".brand-video").forEach(function (v) {
    v.muted = true;
    v.loop = true;
    v.controls = false;
    v.setAttribute("playsinline", "");
    var tryPlay = function () {
      v.play().catch(function () {});
    };
    v.addEventListener("loadeddata", tryPlay);
    v.addEventListener("pause", function () {
      // Empêche l'arrêt : reprend immédiatement
      if (!v.dataset.allowPause) tryPlay();
    });
    tryPlay();
    v.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var lb = document.getElementById("videoLightbox");
      var player = document.getElementById("videoLightboxPlayer");
      if (!lb || !player) return;
      var src = "";
      var source = v.querySelector("source");
      if (source && source.src) src = source.src;
      else if (v.currentSrc) src = v.currentSrc;
      player.src = src;
      player.muted = false;
      player.loop = true;
      player.controls = true;
      player.currentTime = 0;
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      player.play().catch(function () {});
    });
  });

  (function () {
    var lb = document.getElementById("videoLightbox");
    var player = document.getElementById("videoLightboxPlayer");
    var closeBtn = document.getElementById("videoLightboxClose");
    if (!lb || !player) return;
    function closeLb() {
      lb.hidden = true;
      player.pause();
      player.removeAttribute("src");
      player.load();
      document.body.style.overflow = "";
    }
    if (closeBtn) closeBtn.addEventListener("click", closeLb);
    lb.addEventListener("click", function (e) {
      if (e.target === lb) closeLb();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !lb.hidden) closeLb();
    });
  })();
})();
