/* The profile page itself, drawn once and used by both "My Profile" (/profile/) and the shared page (/c/{slug}), so the two
   always match. Input is the payload members receive (GET /public-profile/{slug}); a part with nothing to show, or switched
   off, is simply not in it. All text is inserted with textContent; links are only the https addresses the service validated. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var ICONS = {
    calendar: "M4 6h16v15H4z M4 10h16 M8 3v5 M16 3v5 M8 14h.01 M12 14h.01 M16 14h.01 M8 17.5h.01 M12 17.5h.01",
    layers: "M12 3l9 5-9 5-9-5 9-5z M3 13l9 5 9-5 M3 17.5l9 5 9-5",
    cube: "M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z M4 7.4l8 4.6 8-4.6 M12 12v9.2",
    target: "M12 21a9 9 0 100-18 9 9 0 000 18z M12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z M12 12.8a.8.8 0 100-1.6.8.8 0 000 1.6z",
    users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M2.5 20c0-3.3 2.9-6 6.5-6s6.5 2.7 6.5 6 M16.5 4.4a3.5 3.5 0 010 6.6 M18 14.3c2 .8 3.5 2.7 3.5 5.7",
    chart: "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
    trend: "M3 17l6-6 4 4 8-8 M15 7h6v6",
    doc: "M6 3h9l4 4v14H6z M15 3v4h4 M9 12h7 M9 16h7",
    route: "M6 19a2 2 0 100-4 2 2 0 000 4z M18 9a2 2 0 100-4 2 2 0 000 4z M8 17h7a3 3 0 000-6H9a3 3 0 010-6h7",
    send: "M21 3L10 14 M21 3l-7 18-4-7-7-4z",
    pin: "M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z M12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
    check: "M5 12.5l4.5 4.5L19 7.5",
    play: "M8 5l11 7-11 7z",
    cap: "M2 9l10-5 10 5-10 5z M6 11.5V16c3.5 2.7 8.5 2.7 12 0v-4.5 M22 9v6",
    bowl: "M3 11h18a9 9 0 01-18 0z M8 21h8 M9 7c0-1.5 1.5-1.5 1.5-3 M13.5 7c0-1.5 1.5-1.5 1.5-3",
    mountain: "M2 20l7-12 4 6 3-4 6 10z",
    camera: "M3 8h4l2-3h6l2 3h4v12H3z M12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z",
    book: "M4 5.5C7 4 10 4.5 12 6.5c2-2 5-2.5 8-1V19c-3-1.500-6-1-8 1-2-2-5-2.500-8-1z M12 6.5V20",
    music: "M9 18V5l11-2v13 M9 18a3 3 0 11-6 0 3 3 0 016 0z M20 16a3 3 0 11-6 0 3 3 0 016 0z",
    run: "M14 5a1.500 1.500 0 100-3 1.500 1.500 0 000 3z M7 21l4-6-3-3 3-5 4 3 4 1 M12 15l4 3-1 4",
    star: "M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7z",
    mail: "M3 5h18v14H3z M3 6l9 7 9-7",
    linkedin: "M5 9v11 M5 4.5v.2 M10 20V9 M10 13c0-2.5 1.800-4 4-4s4 1.500 4 4.500V20",
    link: "M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1 1 M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1-1",
    share: "M18 8a3 3 0 100-6 3 3 0 000 6z M6 15a3 3 0 100-6 3 3 0 000 6z M18 22a3 3 0 100-6 3 3 0 000 6z M8.6 13.5l6.8 4 M15.4 6.5l-6.8 4",
    left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", close: "M6 6l12 12 M18 6L6 18", copy: "M9 9h11v11H9z M5 15H4V4h11v1", plus: "M12 5v14 M5 12h14"
  };
  var CHIP_ICONS = ["layers", "target", "users"];
  var PILL_ICONS = ["doc", "route", "layers", "chart", "send", "target", "users", "trend"];
  var COLLAB_ICONS = ["layers", "chart", "users", "trend", "target", "route"];
  var HOBBY_ICONS = [[/cook|bak|food|recipe/i, "bowl"], [/travel|trek|hik|mountain|explor/i, "mountain"], [/photo|camera|film/i, "camera"],
    [/read|book|writ/i, "book"], [/music|sing|guitar|piano/i, "music"], [/run|fitness|gym|sport|cricket|football|cycl|yoga|swim/i, "run"]];
  var ABOUT_PREVIEW = 700, POSITIONS_FIRST = 3;

  function svg(name) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.8"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    var p = document.createElementNS(NS, "path"); p.setAttribute("d", ICONS[name] || ICONS.star); s.appendChild(p);
    return s;
  }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v === null || v === undefined) { return; }
      if (k === "text") { n.textContent = v; } else { n.setAttribute(k, v === true ? "" : String(v)); }
    });
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined && c !== false) { n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); } });
    return n;
  }
  function button(cls, label, icon, onClick) {
    var b = el("button", { type: "button", "class": cls }, [icon ? svg(icon) : null, label ? el("span", { text: label }) : null]);
    if (onClick) { b.addEventListener("click", onClick); }
    return b;
  }
  function safeUrl(url) { return typeof url === "string" && url.indexOf("https://") === 0 ? url : null; }
  function outside(url, cls, label, kids) { return el("a", { "class": cls, href: url, target: "_blank", rel: "noopener noreferrer nofollow", "aria-label": label }, kids); }
  function copy(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) { navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); }); }
    else { done(false); }
  }

  /* ---------- dialogs ---------- */
  function dialog(host, title, body) {
    var d = el("dialog", { "class": "sc-dialog", "aria-label": title });
    var close = button("sc-dialog__close", "", "close", function () { d.close(); });
    close.setAttribute("aria-label", "Close");
    d.appendChild(el("div", { "class": "sc-dialog__in" }, [el("div", { "class": "sc-dialog__head" }, [el("h3", { text: title }), close])].concat(body)));
    d.addEventListener("click", function (e) { if (e.target === d) { d.close(); } });
    d.addEventListener("close", function () { if (d.parentNode) { d.parentNode.removeChild(d); } });
    host.appendChild(d);
    if (d.showModal) { d.showModal(); } else { d.setAttribute("open", ""); }
    return d;
  }
  function emailRow(email) {
    var note = el("p", { "class": "sc-note", role: "status" });
    return el("div", { "class": "sc-contact" }, [el("span", { "class": "sc-contact__icon" }, [svg("mail")]), el("span", { "class": "sc-contact__text", text: email }),
      button("sc-btn sc-btn--ghost sc-btn--sm", "Copy", "copy", function () { copy(email, function (ok) { note.textContent = ok ? "Email copied" : "Select the address and copy it yourself."; }); }), note]);
  }
  function contactPanel(host, name, contact) {
    var c = contact || {}, rows = [];
    if (c.public_email) { rows.push(emailRow(c.public_email)); }
    var links = (safeUrl(c.linkedin) ? [{ label: "LinkedIn", url: c.linkedin, icon: "linkedin" }] : []).concat((c.links || []).filter(function (l) { return safeUrl(l.url); }));
    links.forEach(function (l) { rows.push(outside(l.url, "sc-contact sc-contact--link", null, [el("span", { "class": "sc-contact__icon" }, [svg(l.icon || "link")]), el("span", { "class": "sc-contact__text", text: l.label || l.url })])); });
    if (!rows.length) { rows.push(el("p", { "class": "sc-note", text: name + " hasn't added contact links yet." })); }
    dialog(host, "Connect with " + name, rows);
  }

  /* ---------- hero ---------- */
  function orbit(names) {
    if (!names.length) { return []; }
    var kids = names.map(function (name, i) {
      var chip = el("div", { "class": "sc-chip" }, [svg(CHIP_ICONS[i % CHIP_ICONS.length]), el("span", { text: name })]);
      chip.style.setProperty("--a", Math.round(i * 360 / names.length) + "deg");
      return chip;
    });
    return [el("div", { "class": "sc-orbit", "aria-hidden": "true" }, [el("span", { "class": "sc-orbit__track" })].concat(kids))];
  }
  function stage(d, s, o) {
    // the member's three highlighted skills; until they choose, their first capabilities or skills
    var chosen = s.highlights && s.highlights.length ? s.highlights : (s.capabilities && s.capabilities.length ? s.capabilities : (s.work_on || s.skills || []));
    var chips = orbit(chosen.slice(0, 3));
    var blob = el("div", { "class": "sc-blob", "aria-hidden": "true" }), ring = el("div", { "class": "sc-ring", "aria-hidden": "true" });
    if (o.portrait) {
      var cut = el("img", { "class": "sc-photo", src: o.portrait + "-800.webp", srcset: o.portrait + "-480.webp 480w, " + o.portrait + "-800.webp 800w", sizes: "(max-width: 860px) 80vw, 460px", alt: "Portrait of " + (d.name || "this member"), width: "800", height: "1200", decoding: "async", fetchpriority: "high" });
      return el("div", { "class": "sc-stage" }, [blob, ring, cut].concat(chips));
    }
    if (o.photo) {
      var img = el("img", { "class": "sc-photo", src: o.photo.url, alt: "Photograph of " + (d.name || "this member") });
      if (o.photo.alpha) { return el("div", { "class": "sc-stage" }, [blob, ring, img].concat(chips)); }
      var framed = el("div", { "class": "sc-stage sc-stage--framed" }, [blob, el("div", { "class": "sc-frame" }, [img])].concat(chips));
      var f = d.photo && d.photo.focus;
      if (f) { framed.style.setProperty("--sc-fx", f.x + "%"); framed.style.setProperty("--sc-fy", f.y + "%"); }
      return framed;
    }
    var initial = el("div", { "class": "sc-initial", "aria-hidden": "true", text: (d.name || "R").trim().charAt(0).toUpperCase() });
    var add = o.owner ? el("a", { "class": "sc-btn sc-btn--primary sc-btn--sm sc-addphoto", href: "/profile/manage/#photo" }, [svg("camera"), el("span", { text: "Add your photo" })]) : null;
    return el("div", { "class": "sc-stage sc-stage--initial" }, [initial, add].concat(chips));
  }

  function head(id, eyebrow, title, note) {
    return el("div", { "class": "sc-head" }, [el("div", {}, [el("p", { "class": "sc-eyebrow", text: eyebrow }), el("h2", { "class": "sc-title", id: id, text: title })]),
      note ? el("p", { "class": "sc-head__note", text: note }) : null]);
  }
  function section(id, labelled, kids, cls) { return el("section", { "class": "sc-section" + (cls ? " " + cls : ""), id: id, "aria-labelledby": labelled }, kids); }
  /* the owner sees where an empty part would go, with the way to fill it */
  function placeholder(key, title, text) {
    return el("a", { "class": "sc-empty", href: "/profile/manage/#" + key }, [el("span", { "class": "sc-empty__icon" }, [svg("plus")]), el("span", {}, [el("strong", { text: title }), el("span", { text: text })])]);
  }

  /* ---------- the page ---------- */
  function build(host, d, o) {
    var s = d.sections || {}, owner = !!o.owner, name = d.name || "Rithavo member", first = name.trim().split(/\s+/)[0];
    var missing = o.missing || {}; // owner only: parts that are switched on and still empty
    var nodes = [], links = [["sc-home", "Home"]];
    var connect = function () { contactPanel(host, first, s.contact); };

    /* hero */
    var subtitle = s.subtitle || d.headline || s.current_role || "";
    var badges = [];
    if (d.trust && d.trust.label && d.trust.label !== "Unverified") { badges.push(el("span", { "class": "sc-badge" }, [svg("check"), d.trust.label])); }
    if (d.is_verified_mentor) { badges.push(el("span", { "class": "sc-badge" }, [svg("check"), "Mentor"])); }
    var meta = [];
    if (s.location) { meta.push(el("span", {}, [svg("pin"), s.location])); }
    if ((s.professional_intent || []).length) { meta.push(el("span", {}, [el("i", { "class": "sc-dot", "aria-hidden": "true" }), "Open to " + s.professional_intent.join(", ")])); }
    var actions = el("div", { "class": "sc-actions", "data-action-surface": "" }, o.actions ? o.actions : [
      button("sc-btn sc-btn--primary", "Connect", "users", connect),
      s.projects ? el("a", { "class": "sc-btn sc-btn--ghost", href: "#sc-work" }, [svg("play"), el("span", { text: "View my work" })]) : null,
      el("div", { "class": "sc-slot", id: "pf-actions" })]);
    nodes.push(el("section", { "class": "sc-hero", id: "sc-home", "aria-labelledby": "sc-name" }, [
      el("div", { "class": "sc-hero__copy" }, [el("p", { "class": "sc-eyebrow", text: "Hello, I'm" }), el("h1", { "class": "sc-name", id: "sc-name", text: name }),
        subtitle ? el("p", { "class": "sc-subtitle", text: subtitle }) : null,
        s.intro ? el("p", { "class": "sc-intro", text: s.intro }) : (missing.intro ? placeholder("hero", "Add a short headline", "One or two lines on what you can do.") : null),
        badges.length ? el("div", { "class": "sc-badges" }, badges) : null, actions, meta.length ? el("div", { "class": "sc-meta" }, meta) : null].concat(o.notes || [])),
      el("div", { "class": "sc-hero__portrait" }, [stage(d, s, o)])]));
    if (o.afterHero) { nodes = nodes.concat(o.afterHero); }

    /* the three boxes */
    function box(icon, value, label, extra) {
      return el("div", { "class": "sc-box" }, [el("span", { "class": "sc-box__icon" }, [svg(icon)]), el("div", {}, [el("p", { "class": "sc-box__value", text: value }), el("p", { "class": "sc-box__label", text: label }), extra ? el("p", { "class": "sc-box__extra", text: extra }) : null])]);
    }
    var boxes = [];
    if (s.years_of_experience) { boxes.push(box("calendar", s.years_of_experience, "Years of experience")); }
    if (s.industry_focus) { boxes.push(box("layers", String(s.industry_focus.count), s.industry_focus.count === 1 ? "Industry domain" : "Industry domains", s.industry_focus.main.join(" · "))); }
    if (s.projects_handled) { boxes.push(box("cube", String(s.projects_handled), "Projects handled")); }
    if (boxes.length) { nodes.push(el("section", { "class": "sc-boxes", "aria-label": "Highlights" }, boxes)); }

    /* about me and hobbies */
    var hobbies = (s.hobbies || []).map(function (h) {
      var icon = "star";
      HOBBY_ICONS.some(function (pair) { if (pair[0].test(h.name)) { icon = pair[1]; return true; } return false; });
      return el("li", { "class": "sc-hobby" }, [el("span", { "class": "sc-hobby__icon" }, [svg(icon)]), el("span", {}, [el("strong", { text: h.name }), h.note ? el("span", { text: h.note }) : null])]);
    });
    if (s.about || hobbies.length || missing.about || missing.hobbies) {
      var col = [];
      if (s.about) {
        var text = el("div", { "class": "sc-about__text" }, s.about.split(/\n{2,}/).map(function (p) { return el("p", { text: p }); }));
        col.push(text);
        if (s.about.length > ABOUT_PREVIEW) {
          text.classList.add("sc-clamp");
          var more = button("sc-more", "Read more", null, function () { var open = text.classList.toggle("sc-clamp") === false; more.firstChild.textContent = open ? "Show less" : "Read more"; more.setAttribute("aria-expanded", open ? "true" : "false"); });
          more.setAttribute("aria-expanded", "false");
          col.push(more);
        }
      } else if (missing.about) { col.push(placeholder("about", "Add About me", "Your story, in up to 1,000 words.")); }
      var side = hobbies.length ? el("ul", { "class": "sc-hobbies", "aria-label": "Hobbies" }, hobbies) : (missing.hobbies ? placeholder("hobbies", "Add hobbies", "Cooking, travel, photography and more.") : null);
      nodes.push(section("sc-about", "sc-h-about", [el("div", { "class": "sc-about" + (side ? "" : " sc-about--one") }, [el("div", {}, [head("sc-h-about", "About me", "Who I am")].concat(col)), side])]));
      links.push(["sc-about", "About"]);
    }

    /* what I work on */
    var work = s.work_on && s.work_on.length ? s.work_on : (s.skills || []).slice(0, 10);
    if (work.length || missing.work_on) {
      nodes.push(section("sc-expertise", "sc-h-work", [head("sc-h-work", "Expertise", "What I work on", "The skills and departments I can handle."),
        work.length ? el("ul", { "class": "sc-pills" }, work.map(function (w, i) { return el("li", { "class": "sc-pill" }, [svg(PILL_ICONS[i % PILL_ICONS.length]), el("span", { text: w })]); })) : null,
        missing.work_on ? placeholder("work_on", work.length ? "Choose your pills" : "Add what you work on", work.length ? "These are your first skills. Pick the ones to show." : "Skills and departments you handle.") : null]));
      links.push(["sc-expertise", "Expertise"]);
    }

    /* experience beside education */
    var duo = [];
    if ((s.experience || []).length) {
      var items = s.experience.map(function (x, i) {
        var where = [x.company, x.period].filter(Boolean).join("  •  ");
        var li = el("li", { "class": "sc-time__item" }, [el("h3", { text: x.title }), where ? el("p", { "class": "sc-time__who", text: where }) : null,
          x.location ? el("p", { "class": "sc-time__place", text: x.location }) : null].concat((x.highlights || []).map(function (h) { return el("p", { "class": "sc-time__point", text: h }); })));
        if (i >= POSITIONS_FIRST) { li.hidden = true; }
        return li;
      });
      var list = el("ol", { "class": "sc-time" }, items);
      var kids = [head("sc-h-xp", "Experience", "My professional journey"), list];
      if (items.length > POSITIONS_FIRST) {
        var all = button("sc-btn sc-btn--ghost sc-btn--sm", "Show all " + items.length + " positions", null, function () {
          var open = all.getAttribute("aria-expanded") !== "true";
          items.forEach(function (li, i) { if (i >= POSITIONS_FIRST) { li.hidden = !open; li.classList.add("sc-in"); } });
          all.setAttribute("aria-expanded", open ? "true" : "false");
          all.firstChild.textContent = open ? "Show fewer" : "Show all " + items.length + " positions";
        });
        all.setAttribute("aria-expanded", "false");
        kids.push(all);
      }
      duo.push(section("sc-experience", "sc-h-xp", kids));
      links.push(["sc-experience", "Experience"]);
    } else if (missing.experience) { duo.push(section("sc-experience", "sc-h-xp", [head("sc-h-xp", "Experience", "My professional journey"), placeholder("experience", "Add your experience", "Positions, companies and what you did.")])); }
    if ((s.education || []).length) {
      duo.push(section("sc-education", "sc-h-ed", [head("sc-h-ed", "Education and certifications", "Learning and credentials"),
        el("ul", { "class": "sc-edu" }, s.education.map(function (e, i) { return el("li", { "class": "sc-edu__item" }, [el("span", { "class": "sc-edu__icon" }, [svg(i ? "star" : "cap")]), el("span", { text: e })]); }))]));
    } else if (missing.education) { duo.push(section("sc-education", "sc-h-ed", [head("sc-h-ed", "Education and certifications", "Learning and credentials"), placeholder("education", "Add education", "Degrees and certifications.")])); }
    if (duo.length) { nodes.push(el("div", { "class": "sc-duo" + (duo.length === 1 ? " sc-duo--one" : "") }, duo)); }

    /* projects */
    if ((s.projects || []).length || missing.projects) {
      var cards = (s.projects || []).map(function (p, i) {
        var open = function () {
          var parts = [["The problem", p.problem], ["How it was built", p.built], ["What it resulted in", p.result]].filter(function (x) { return x[1]; });
          dialog(host, p.name, parts.length ? parts.map(function (x) { return el("div", { "class": "sc-story" }, [el("h4", { text: x[0] }), el("p", { text: x[1] })]); }) : [el("p", { "class": "sc-note", text: "No details added yet." })]);
        };
        var card = el("button", { type: "button", "class": "sc-project sc-art-" + (i % 4), "aria-label": "Read about " + p.name }, [
          i === 0 ? el("span", { "class": "sc-project__flag", text: "Featured" }) : null,
          el("span", { "class": "sc-project__body" }, [el("strong", { text: p.name }), (p.result || p.problem) ? el("span", { "class": "sc-project__line", text: p.result || p.problem }) : null]),
          el("span", { "class": "sc-project__go", "aria-hidden": "true" }, [svg("right")])]);
        card.addEventListener("click", open);
        return el("li", {}, [card]);
      });
      var kids2 = [head("sc-h-proj", "Work", "Selected projects", "Open one to see the problem, the build and the result.")];
      if (cards.length) {
        var rail = el("ul", { "class": "sc-rail" }, cards);
        var step = function (dir) { rail.scrollBy({ left: dir * Math.max(260, rail.clientWidth * 0.7), behavior: "smooth" }); };
        var prev = button("sc-arrow", "", "left", function () { step(-1); }), next = button("sc-arrow", "", "right", function () { step(1); });
        prev.setAttribute("aria-label", "Earlier projects"); next.setAttribute("aria-label", "More projects");
        var nav = el("div", { "class": "sc-arrows" }, [prev, next]);
        var fit = function () { nav.hidden = rail.scrollWidth <= rail.clientWidth + 4; };
        kids2.push(rail, nav);
        window.setTimeout(fit, 60); window.addEventListener("resize", fit);
      } else { kids2.push(placeholder("projects", "Add your first project", "Name, problem, how you built it and the result.")); }
      nodes.push(section("sc-work", "sc-h-proj", kids2));
      links.push(["sc-work", "Work"]);
    }

    /* how I can collaborate */
    if ((s.collaborate || []).length || missing.collaborate) {
      nodes.push(section("sc-collab", "sc-h-collab", [head("sc-h-collab", "Services and collaboration", "How I can collaborate", "Open to meaningful projects, advisory and collaboration."),
        (s.collaborate || []).length ? el("ul", { "class": "sc-collab" }, s.collaborate.map(function (c, i) { return el("li", { "class": "sc-collab__card" }, [el("span", { "class": "sc-collab__icon" }, [svg(COLLAB_ICONS[i % COLLAB_ICONS.length])]), el("span", { text: "I can " + c })]); }))
          : placeholder("collaborate", "Add how you can collaborate", "For example: I can help with team leadership.")]));
    }

    /* let's work together */
    var c = s.contact || {};
    if (s.contact || o.share || missing.contact) {
      var icons = [];
      if (safeUrl(c.linkedin)) { icons.push(outside(c.linkedin, "sc-round", "LinkedIn", [svg("linkedin")])); }
      if (c.public_email) { var mail = button("sc-round", "", "mail", function () { dialog(host, "Email " + first, [emailRow(c.public_email)]); }); mail.setAttribute("aria-label", "Show email address"); icons.push(mail); }
      (c.links || []).forEach(function (l) { if (safeUrl(l.url)) { icons.push(outside(l.url, "sc-round", l.label || "Link", [svg("link")])); } });
      nodes.push(el("section", { "class": "sc-together", id: "sc-connect", "aria-labelledby": "sc-h-together", "data-action-surface": "" }, [
        el("span", { "class": "sc-together__plane", "aria-hidden": "true" }, [svg("send")]),
        el("div", { "class": "sc-together__copy" }, [el("h2", { id: "sc-h-together", text: "Let's work together" }), el("p", { text: "Open to conversations, collaboration and new opportunities." })]),
        el("div", { "class": "sc-together__side" }, [button("sc-btn sc-btn--solid", "Connect", "users", connect), o.share ? button("sc-btn sc-btn--line", "Share profile", "share", o.share) : null,
          el("div", { "class": "sc-slot", id: "pf-cta-actions" }), icons.length ? el("div", { "class": "sc-rounds" }, icons) : null])]));
      if (missing.contact) { nodes.push(placeholder("contact", "Add your contact links", "LinkedIn, email and other profiles.")); }
      links.push(["sc-connect", "Connect"]);
    }
    return { nodes: nodes, links: links };
  }

  /* sizes the orbit from the stage, leans it toward the pointer, and lets blocks rise in as they scroll into view */
  var sizes = null, reveal = null;
  function animate(host) {
    var stageNode = host.querySelector(".sc-stage");
    if (stageNode) {
      var set = function () { stageNode.style.setProperty("--W", Math.round(stageNode.getBoundingClientRect().width) + "px"); };
      set();
      if (sizes) { sizes.disconnect(); }
      if (window.ResizeObserver) { sizes = new ResizeObserver(set); sizes.observe(stageNode); }
      var hero = stageNode.closest(".sc-hero");
      if (hero && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
        hero.addEventListener("pointermove", function (ev) { var r = hero.getBoundingClientRect(); stageNode.style.setProperty("--px", (((ev.clientX - r.left) / r.width) - 0.5).toFixed(3)); });
        hero.addEventListener("pointerleave", function () { stageNode.style.setProperty("--px", "0"); });
      }
    }
    if (!("IntersectionObserver" in window) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) { return; }
    if (reveal) { reveal.disconnect(); }
    reveal = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("sc-in"); } }); }, { rootMargin: "0px 0px 10% 0px" });
    host.querySelectorAll(".sc-box, .sc-head, .sc-hobby, .sc-pill, .sc-time__item, .sc-edu__item, .sc-rail > li, .sc-collab__card, .sc-together").forEach(function (n) {
      var at = n.parentNode ? Array.prototype.indexOf.call(n.parentNode.children, n) : 0;
      n.style.setProperty("--i", String(Math.min(at, 8)));
      n.classList.add("sc-rv"); reveal.observe(n);
    });
  }

  window.PFShow = { build: build, animate: animate, el: el, svg: svg, copy: copy };
})();
