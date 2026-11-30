/* "My Profile" (/profile/): the signed-in member's one profile screen. It draws the same payload other members receive
   (GET /public-profile/{own slug}), so what is hidden on the Edit screen is absent here too, with the portrait-led hero and
   the orbiting capability balloons. All text is inserted with textContent. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var ICONS = {
    layers: "M12 3l9 5-9 5-9-5 9-5z M3 13l9 5 9-5 M3 17.5l9 5 9-5",
    target: "M12 21a9 9 0 100-18 9 9 0 000 18z M12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z M12 12.8a.8.8 0 100-1.6.8.8 0 000 1.6z",
    users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M2.5 20c0-3.3 2.9-6 6.5-6s6.5 2.7 6.5 6 M16.5 4.4a3.5 3.5 0 010 6.6 M18 14.3c2 .8 3.5 2.7 3.5 5.7",
    chart: "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
    pin: "M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z M12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
    briefcase: "M3 8h18v11H3z M8 8V5.5A1.5 1.5 0 019.5 4h5A1.5 1.5 0 0116 5.5V8 M3 13h18",
    compass: "M12 21a9 9 0 100-18 9 9 0 000 18z M15.8 8.2l-2 5.6-5.6 2 2-5.6z",
    check: "M5 12.5l4.5 4.5L19 7.5",
    edit: "M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4",
    link: "M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1 1 M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1-1"
  };
  var CHIP_ICONS = ["layers", "target", "users", "chart"];
  /* the parts of a profile that have a switch, in page order, with the words used on the Edit screen */
  var PARTS = [["location", "Location"], ["years", "Years of experience"], ["current_role", "Current role"], ["experience", "Experience"], ["education", "Education"],
    ["skills", "Skills"], ["industries", "Industries"], ["capabilities", "Capabilities"], ["career_direction", "Career direction"], ["professional_intent", "Open to"]];
  // A designed personal-branding portrait (a transparent cut-out in the site's own assets) can replace the confirmed photograph in
  // this hero for the member it was made for; the owner API says which one (hero_portrait). The confirmed photograph itself, its
  // status and the trust level are untouched. Members without one keep their own photograph.
  var PORTRAIT_RE = /^\/assets\/profile\/hero\/[a-z0-9-]{1,60}$/;
  var root = document.getElementById("my-profile");
  if (!root || !window.fetch) { return; }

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
    return [el("div", { "class": "ph-orbit", "aria-hidden": "true" }, [el("span", { "class": "ph-orbit__track" })].concat(kids))];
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
  function get(url) {
    return fetch(url, { credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } }).then(function (r) {
      if (r.status !== 200) { return { status: r.status, data: null }; }
      return r.json().then(function (d) { return { status: 200, data: d }; });
    }).catch(function () { return { status: 0, data: null }; });
  }

  // The slug and portrait are remembered after the first successful load so repeat visits can start every request at once and show
  // the hero frame (with the portrait, when there is one) straight away. Nothing else is stored.
  var SLUG_KEY = "rithavo-own-profile-slug", PORTRAIT_KEY = "rithavo-own-profile-portrait", cached = null, cachedPortrait = null;
  try { cached = window.localStorage.getItem(SLUG_KEY); cachedPortrait = window.localStorage.getItem(PORTRAIT_KEY); } catch (e) { cached = null; }
  if (cached && !/^[A-Za-z0-9_-]{8,64}$/.test(cached)) { cached = null; }
  if (cachedPortrait && !PORTRAIT_RE.test(cachedPortrait)) { cachedPortrait = null; }
  function forget() { try { window.localStorage.removeItem(SLUG_KEY); window.localStorage.removeItem(PORTRAIT_KEY); } catch (e) { /* ignore */ } }

  function show(nodes) { while (root.firstChild) { root.removeChild(root.firstChild); } nodes.forEach(function (n) { if (n) { root.appendChild(n); } }); root.setAttribute("aria-busy", "false"); }
  function skeleton() {
    show([el("section", { "class": "ph-hero ph-skeleton", "aria-hidden": "true" }, [
      el("div", { "class": "ph-hero__copy" }, [el("p", { "class": "ph-eyebrow", text: "Hello, I'm" }), el("div", { "class": "ph-skel ph-skel--name" }), el("div", { "class": "ph-skel ph-skel--line" })]),
      el("div", { "class": "ph-hero__portrait" }, [cachedPortrait ? portraitStage(cachedPortrait, "", []) : el("div", { "class": "ph-stage" }, [el("div", { "class": "ph-blob" })])])
    ]), el("p", { "class": "ph-sr", role: "status", text: "Loading your profile" })]);
    root.setAttribute("aria-busy", "true");
  }
  function message(title, text, actions) {
    show([el("section", { "class": "ph-state" }, [el("h1", { text: title }), el("p", { text: text }), el("div", { "class": "ph-actions" }, actions)])]);
  }
  function failed(status) {
    if (status === 401) { window.location.replace("/sign-in/?next=/profile/"); return; }
    if (status === 404) {
      forget();
      message("Set up your profile", "There is no profile on this account yet. Add your details to create it.", [el("a", { "class": "btn btn-primary", href: "/onboarding/", text: "Create your profile" })]);
      return;
    }
    var retry = el("button", { type: "button", "class": "btn btn-primary", text: "Try again" });
    retry.addEventListener("click", function () { window.location.reload(); });
    message("We couldn't load your profile", "Nothing has been changed. Check your connection and try again.", [retry, el("a", { "class": "btn btn-ghost", href: "/profile/edit", text: "Edit your profile" })]);
  }

  function load() {
    skeleton();
    var own = get("/api/my-public-profile");
    var early = cached ? get("/api/public-profile/" + encodeURIComponent(cached)) : null;
    own.then(function (m) {
      if (!m.data || !m.data.slug) { failed(m.status); return null; }
      var slug = m.data.slug, base = "/api/public-profile/" + encodeURIComponent(slug);
      return (early && cached === slug ? early : get(base)).then(function (r) {
        if (!r.data) { forget(); failed(r.status); return null; }
        var d = r.data, mine = m.data;
        var portrait = PORTRAIT_RE.test(mine.hero_portrait || "") ? mine.hero_portrait : null;
        try { window.localStorage.setItem(SLUG_KEY, slug); if (portrait) { window.localStorage.setItem(PORTRAIT_KEY, portrait); } else { window.localStorage.removeItem(PORTRAIT_KEY); } } catch (e) { /* ignore */ }
        if (portrait || !(d.photo && d.photo.present)) { draw(d, mine, null, portrait); return null; }
        // the owner's own confirmed photograph: one request gives both the transparency flag and the image
        return fetch(base + "/photo", { credentials: "same-origin", cache: "no-store" }).then(function (res) {
          if (res.status !== 200) { return null; }
          var alpha = res.headers.get("X-Rithavo-Photo-Alpha") === "1";
          return res.blob().then(function (b) { return { url: URL.createObjectURL(b), alpha: alpha }; });
        }).catch(function () { return null; }).then(function (photo) { draw(d, mine, photo, null); });
      });
    }).catch(function () { failed(0); });
  }

  function hero(d, mine, photo, portrait) {
    var s = d.sections || {};
    // the member's chosen capabilities, or their first skills when none are chosen (the same rule as the public page)
    var chips = orbit((s.capabilities && s.capabilities.length ? s.capabilities : (s.skills || [])).slice(0, 4));
    var stage;
    if (portrait) {
      stage = portraitStage(portrait, d.name, chips);
    } else if (photo) {
      var img = el("img", { "class": "ph-photo", src: photo.url, alt: "Your confirmed photograph" });
      if (photo.alpha) { stage = el("div", { "class": "ph-stage" }, [el("div", { "class": "ph-blob", "aria-hidden": "true" }), el("div", { "class": "ph-ring", "aria-hidden": "true" }), img].concat(chips)); }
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
    if (d.is_verified_mentor) { badges.push(el("span", { "class": "ph-badge" }, [svg("check"), "Mentor"])); }
    var headline = d.headline || s.current_role || "";
    var share = el("button", { type: "button", "class": "btn btn-ghost" }, [svg("link"), "Copy share link"]);
    var note = el("p", { "class": "ph-feedback", role: "status" });
    share.addEventListener("click", function () {
      var url = window.location.origin + "/c/" + mine.slug;
      var manual = function () { note.setAttribute("data-kind", "error"); note.textContent = "Copy this link yourself: " + url; };
      if (!(navigator.clipboard && window.isSecureContext)) { manual(); return; }
      navigator.clipboard.writeText(url).then(function () { note.removeAttribute("data-kind"); note.textContent = mine.is_discoverable ? "Link copied" : "Link copied. Members can't open it until you make your profile visible."; }, manual);
    });
    return el("section", { "class": "ph-hero", "aria-labelledby": "ph-name" }, [
      el("div", { "class": "ph-hero__copy" }, [
        el("p", { "class": "ph-eyebrow", text: "Hello, I'm" }),
        el("h1", { "class": "ph-name", id: "ph-name", text: d.name || "Your profile" }),
        headline ? el("p", { "class": "ph-headline ph-gradtext", text: headline }) : null,
        badges.length ? el("div", { "class": "ph-badges" }, badges) : null,
        el("div", { "class": "ph-actions" }, [el("a", { "class": "btn btn-primary", href: "/profile/edit" }, [svg("edit"), "Edit profile"]), share]),
        note,
        meta.length ? el("div", { "class": "ph-meta" }, meta) : null
      ]),
      el("div", { "class": "ph-hero__portrait" }, [stage])
    ]);
  }

  /* one line that says who can see the page and which parts are switched off */
  function status(mine) {
    var shown = mine.show || {};
    var hidden = PARTS.filter(function (p) { return shown[p[0]] === false; }).map(function (p) { return p[1]; });
    return el("div", { "class": "ph-status", "data-visible": mine.is_discoverable ? "1" : "0" }, [
      el("p", {}, [el("i", { "class": "ph-dot", "aria-hidden": "true" }),
        el("strong", { text: mine.is_discoverable ? "Visible to signed-in members. " : "Only you can see this right now. " }),
        hidden.length ? "Switched off: " + hidden.join(", ") + "." : "Every part is switched on."]),
      el("a", { "class": "ph-link", href: "/profile/edit", text: "Change" })
    ]);
  }
  function section(id, eyebrow, title, body) {
    return el("section", { "class": "ph-section", "aria-labelledby": id }, [el("p", { "class": "ph-eyebrow", text: eyebrow }), el("h2", { "class": "ph-section__title", id: id, text: title }), body]);
  }
  function pills(items, icons) { return el("ul", { "class": "ph-pills" }, items.map(function (t, i) { return el("li", { "class": "ph-pill" }, [icons ? svg(CHIP_ICONS[i % 4]) : null, t]); })); }

  function body(d) {
    var s = d.sections || {}, nodes = [];
    var tiles = [["target", "Years of experience", s.years_of_experience], ["briefcase", "Current role", s.current_role],
      ["layers", "Industries", (s.industries || []).join(", ")], ["compass", "Career direction", s.career_direction]]
      .filter(function (t) { return !!t[2]; })
      .map(function (t) { return el("div", { "class": "ph-tile" }, [el("span", { "class": "ph-tile__icon" }, [svg(t[0])]), el("div", {}, [el("p", { "class": "ph-tile__label", text: t[1] }), el("p", { "class": "ph-tile__value", text: t[2] })])]); });
    if (tiles.length) { nodes.push(el("section", { "class": "ph-facts", "aria-label": "Highlights" }, tiles)); }
    if ((s.capabilities || []).length) { nodes.push(section("ph-h-cap", "About my work", "What I work on", pills(s.capabilities, true))); }
    if ((s.professional_intent || []).length) { nodes.push(section("ph-h-open", "Services and collaboration", "How I can collaborate", pills(s.professional_intent, true))); }
    var duo = [];
    if ((s.experience || []).length) {
      duo.push(section("ph-h-xp", "Experience", "My professional journey", el("ol", { "class": "ph-timeline" }, s.experience.map(function (x) {
        var where = [x.company, x.location].filter(Boolean).join(" • ");
        return el("li", { "class": "ph-timeline__item" }, [
          el("h3", { text: x.title }), where ? el("p", { "class": "ph-timeline__who", text: where }) : null, x.period ? el("p", { "class": "ph-timeline__period", text: x.period }) : null,
          (x.highlights || []).length ? el("ul", {}, x.highlights.map(function (h) { return el("li", { text: h }); })) : null]);
      }))));
    }
    if ((s.education || []).length) {
      duo.push(section("ph-h-ed", "Education and certifications", "Learning and credentials", el("ul", { "class": "ph-edu" }, s.education.map(function (e) { return el("li", {}, [svg("check"), el("span", { text: e })]); }))));
    }
    if (duo.length) { nodes.push(el("div", { "class": "ph-duo" + (duo.length === 1 ? " ph-duo--one" : "") }, duo)); }
    if ((s.skills || []).length) { nodes.push(section("ph-h-sk", "Toolkit", "Skills", pills(s.skills, false))); }
    return nodes;
  }

  /* sections rise in as they scroll into view; skipped for reduced motion */
  function motion() {
    if (!("IntersectionObserver" in window) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) { return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("ph-in", e.isIntersecting); }); }, { rootMargin: "0px 0px 10% 0px" });
    root.querySelectorAll(".ph-tile, .ph-section, .ph-status").forEach(function (n, i) { n.style.setProperty("--i", String(i % 4)); n.classList.add("ph-rv"); io.observe(n); });
  }

  function draw(d, mine, photo, portrait) {
    var top = hero(d, mine, photo, portrait);
    show([top, status(mine)].concat(body(d)));
    fitOrbit(top);
    motion();
  }

  load();
})();
