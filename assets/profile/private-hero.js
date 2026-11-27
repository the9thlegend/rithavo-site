/* Portrait-led hero for the signed-in private profile (/profile/). It reuses the member's own public-profile payload, so it shows the
   confirmed photograph, name, headline and capabilities exactly as saved. The links to the owner panel are only drawn when the
   management API answers 200; while the feature is off, or on any error, the page stays exactly as it was. Text is inserted with textContent. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var ICONS = {
    layers: "M12 3l9 5-9 5-9-5 9-5z M3 13l9 5 9-5 M3 17.5l9 5 9-5",
    target: "M12 21a9 9 0 100-18 9 9 0 000 18z M12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z M12 12.8a.8.8 0 100-1.6.8.8 0 000 1.6z",
    users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M2.5 20c0-3.3 2.9-6 6.5-6s6.5 2.7 6.5 6 M16.5 4.4a3.5 3.5 0 010 6.6 M18 14.3c2 .8 3.5 2.7 3.5 5.7",
    chart: "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
    pin: "M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z M12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
    check: "M5 12.5l4.5 4.5L19 7.5"
  };
  var CHIP_ICONS = ["layers", "target", "users", "chart"];
  // A designed personal-branding portrait (a transparent cut-out in the site's own assets) can replace the confirmed photograph in
  // this hero for the member it was made for; the owner API says which one (hero_portrait). The confirmed photograph itself, its
  // status and the trust level are untouched, and nothing is requested from the profile service for the portrait: it comes
  // straight from the CDN. Members without one keep their own photograph.
  var PORTRAIT_RE = /^\/assets\/profile\/hero\/[a-z0-9-]{1,60}$/;
  var main = document.querySelector(".app-main");
  if (!main || !window.fetch) { return; }

  function svg(name) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.8"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(NS, "path"); p.setAttribute("d", ICONS[name] || ICONS.check); s.appendChild(p);
    return s;
  }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") { n.textContent = attrs[k]; } else { n.setAttribute(k, attrs[k]); } });
    (kids || []).forEach(function (c) { if (c) { n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); } });
    return n;
  }
  function portraitStage(base, name, chips) {
    var img = el("img", { "class": "ph-photo", src: base + "-800.webp", srcset: base + "-480.webp 480w, " + base + "-800.webp 800w", sizes: "(max-width: 860px) 80vw, 420px", alt: name ? "Portrait of " + name : "Your portrait", width: "800", height: "1200", decoding: "async", fetchpriority: "high" });
    return el("div", { "class": "ph-stage" }, [el("div", { "class": "ph-blob", "aria-hidden": "true" }), el("div", { "class": "ph-ring", "aria-hidden": "true" }), img].concat(chips || []));
  }
  // up to four capabilities, balloons on a turning 3D ring around the portrait; returns [] or [ring] for concat
  function orbit(names) {
    if (!names.length) { return []; }
    var kids = names.map(function (name, i) {
      var chip = el("div", { "class": "ph-chip" }, [svg(CHIP_ICONS[i % CHIP_ICONS.length]), el("span", { text: name })]);
      chip.style.setProperty("--a", Math.round(i * 360 / names.length) + "deg");
      return chip;
    });
    return [el("div", { "class": "ph-orbit" }, [el("span", { "class": "ph-orbit__track", "aria-hidden": "true" })].concat(kids))];
  }
  // the ring is sized from the stage width in pixels, and leans toward the pointer
  function fitOrbit(node) {
    var stage = node.querySelector(".ph-stage");
    if (!stage) { return; }
    var set = function () { stage.style.setProperty("--W", Math.round(stage.getBoundingClientRect().width) + "px"); };
    set();
    if (window.ResizeObserver) { new ResizeObserver(set).observe(stage); }
    node.addEventListener("pointermove", function (ev) { var r = node.getBoundingClientRect(); stage.style.setProperty("--px", (((ev.clientX - r.left) / r.width) - 0.5).toFixed(3)); });
    node.addEventListener("pointerleave", function () { stage.style.setProperty("--px", "0"); });
  }
  function getJson(url) {
    return fetch(url, { credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } }).then(function (r) { return r.status === 200 ? r.json() : null; });
  }

  // The slug and portrait are remembered after the first successful load so repeat visits can start every request at once and show
  // the hero frame (with the portrait, when there is one) straight away. Nothing else is stored.
  var SLUG_KEY = "rithavo-own-profile-slug", PORTRAIT_KEY = "rithavo-own-profile-portrait", cached = null, cachedPortrait = null;
  try { cached = window.localStorage.getItem(SLUG_KEY); cachedPortrait = window.localStorage.getItem(PORTRAIT_KEY); } catch (e) { cached = null; }
  if (cached && !/^[A-Za-z0-9_-]{6,40}$/.test(cached)) { cached = null; }
  if (cachedPortrait && !PORTRAIT_RE.test(cachedPortrait)) { cachedPortrait = null; }
  var skeleton = null;
  if (cached) {
    skeleton = el("section", { "class": "ph-hero ph-skeleton", "aria-hidden": "true" }, [
      el("div", { "class": "ph-hero__copy" }, [el("p", { "class": "ph-eyebrow", text: "Hello, I'm" }), el("div", { "class": "ph-skel ph-skel--name" }), el("div", { "class": "ph-skel ph-skel--line" })]),
      el("div", { "class": "ph-hero__portrait" }, [cachedPortrait ? portraitStage(cachedPortrait, "", []) : el("div", { "class": "ph-stage" }, [el("div", { "class": "ph-blob" })])])
    ]);
    main.insertBefore(skeleton, main.querySelector("p.label") || main.firstChild);
  }
  function dropSkeleton() { if (skeleton && skeleton.parentNode) { skeleton.parentNode.removeChild(skeleton); } skeleton = null; }

  // entry.js already asks for /api/my-public-profile: reuse that one request instead of making a second.
  var own = window.__rithavoOwnProfile ? window.__rithavoOwnProfile.promise : getJson("/api/my-public-profile");
  var slugP = cached ? Promise.resolve(cached) : own.then(function (m) { return m && m.slug ? m.slug : null; });
  slugP.then(function (slug) {
    if (!slug) { dropSkeleton(); return; }
    var base = "/api/public-profile/" + encodeURIComponent(slug);
    return Promise.all([getJson(base), own]).then(function (r) {
      var d = r[0], mine = r[1];
      if (!d || !mine) { try { window.localStorage.removeItem(SLUG_KEY); window.localStorage.removeItem(PORTRAIT_KEY); } catch (e) { /* ignore */ } dropSkeleton(); return; }
      var portrait = PORTRAIT_RE.test(mine.hero_portrait || "") ? mine.hero_portrait : null;
      try { window.localStorage.setItem(SLUG_KEY, slug); if (portrait) { window.localStorage.setItem(PORTRAIT_KEY, portrait); } else { window.localStorage.removeItem(PORTRAIT_KEY); } } catch (e) { /* ignore */ }
      if (portrait) { hero(d, slug, true, true, portrait); return; }
      var hasPhoto = !!(d.photo && d.photo.present);
      if (!hasPhoto) { hero(d, slug, false, false, null); return; }
      // the owner's own confirmed photograph: one request gives both the transparency flag and the image
      return fetch(base + "/photo", { credentials: "same-origin", cache: "no-store" }).catch(function () { return null; }).then(function (res) {
        var ok = res && res.status === 200;
        hero(d, slug, ok, ok && res.headers.get("X-Rithavo-Photo-Alpha") === "1", null);
        if (ok) { res.blob().then(function (b) { var img = main.querySelector(".ph-photo"); if (img) { img.src = URL.createObjectURL(b); } }); }
      });
    });
  }).catch(function () { dropSkeleton(); /* the page works exactly as before */ });

  function hero(d, slug, hasPhoto, alpha, portrait) {
    var s = d.sections || {};
    var names = (s.capabilities && s.capabilities.length ? s.capabilities : (s.skills || [])).slice(0, 4);
    var chips = orbit(names);
    var stage;
    if (portrait) {
      stage = portraitStage(portrait, d.name, chips);
    } else if (hasPhoto) {
      var img = el("img", { "class": "ph-photo", src: "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==", alt: "Your confirmed photograph" });
      if (alpha) { stage = el("div", { "class": "ph-stage" }, [el("div", { "class": "ph-blob", "aria-hidden": "true" }), el("div", { "class": "ph-ring", "aria-hidden": "true" }), img].concat(chips)); }
      else {
        stage = el("div", { "class": "ph-stage ph-stage--framed" }, [el("div", { "class": "ph-blob", "aria-hidden": "true" }), el("div", { "class": "ph-frame" }, [img])].concat(chips));
        var f = d.photo.focus;
        if (f) { stage.style.setProperty("--pf-fx", f.x + "%"); stage.style.setProperty("--pf-fy", f.y + "%"); }
      }
    } else {
      stage = el("div", { "class": "ph-stage ph-stage--initial" }, [el("div", { "class": "ph-initial", "aria-hidden": "true", text: (d.name || "R").trim().charAt(0).toUpperCase() })].concat(chips));
    }
    var meta = [];
    if (s.location) { meta.push(el("span", {}, [svg("pin"), s.location])); }
    if ((s.professional_intent || []).length) { meta.push(el("span", {}, [el("i", { "class": "ph-dot", "aria-hidden": "true" }), "Open to " + s.professional_intent.join(", ")])); }
    var badges = [];
    if (d.trust && d.trust.label && d.trust.label !== "Unverified") { badges.push(el("span", { "class": "ph-badge" }, [svg("check"), d.trust.label])); }
    var headline = d.headline || s.current_role || "";
    var node = el("section", { "class": "ph-hero", "aria-labelledby": "ph-name" }, [
      el("div", { "class": "ph-hero__copy" }, [
        el("p", { "class": "ph-eyebrow", text: "Hello, I'm" }),
        el("h1", { "class": "ph-name", id: "ph-name", text: d.name || "Your profile" }),
        headline ? el("p", { "class": "ph-headline ph-gradtext", text: headline }) : null,
        badges.length ? el("div", { "class": "ph-badges" }, badges) : null,
        el("div", { "class": "ph-actions" }, [
          el("a", { "class": "btn btn-primary", href: "/profile/edit", text: "Edit your profile" }),
          el("a", { "class": "btn btn-ghost", href: "/c/" + slug, text: "View public profile" }),
          el("a", { "class": "btn btn-ghost", href: "/c/manage", text: "Public profile settings" })
        ]),
        meta.length ? el("div", { "class": "ph-meta" }, meta) : null
      ]),
      el("div", { "class": "ph-hero__portrait" }, [stage])
    ]);
    if (skeleton && skeleton.parentNode) { skeleton.parentNode.replaceChild(node, skeleton); skeleton = null; }
    else { main.insertBefore(node, main.querySelector("p.label") || main.firstChild); }
    document.documentElement.classList.add("ph-on");
    fitOrbit(node);
  }
})();
