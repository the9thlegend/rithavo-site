/* "My Profile" (/profile/): the signed-in member's one profile screen. The page is drawn by showcase.js from the same payload
   other members receive, so what is switched off on the Edit screen is absent here too. Around it, only the owner sees: who
   can open the page, how complete it is, and where each empty part can be filled. */
(function () {
  "use strict";
  /* the parts that have a switch, with the words used on the Edit screen: [key, words, where the switch is kept] */
  var PARTS = [["location", "Location", "card"], ["professional_intent", "Open to", "card"], ["years", "Years of experience", "card"], ["industries", "Industry domains", "card"],
    ["projects_count", "Projects handled", "extras"], ["about", "About me", "extras"], ["hobbies", "Hobbies", "extras"], ["skills", "What I work on", "card"], ["experience", "Experience", "card"],
    ["education", "Education", "card"], ["projects", "Projects", "extras"], ["collaborate", "How I can collaborate", "extras"], ["contact", "Let's work together", "extras"]];
  // A designed personal-branding portrait (a transparent cut-out in the site's own assets) can replace the confirmed photograph
  // for the member it was made for; the owner API says which one (hero_portrait). The confirmed photograph itself, its status
  // and the trust level are untouched. Members without one keep their own photograph.
  var PORTRAIT_RE = /^\/assets\/profile\/hero\/[a-z0-9-]{1,60}$/;
  var root = document.getElementById("my-profile"), Show = window.PFShow;
  if (!root || !Show || !window.fetch) { return; }
  var el = Show.el, svg = Show.svg;

  // Loading is asked once more after a temporary failure (no connection, or the server still starting) before an error is
  // shown. Only reading is repeated, never a save.
  var TEMPORARY = { 502: true, 503: true, 504: true };
  function fetchTwice(url, init) {
    function again() { return new Promise(function (done) { window.setTimeout(done, 800); }).then(function () { return fetch(url, init); }); }
    return fetch(url, init).then(function (r) { return TEMPORARY[r.status] ? again() : r; }, again);
  }
  function get(url) {
    return fetchTwice(url, { credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } }).then(function (r) {
      if (r.status !== 200) { return { status: r.status, data: null }; }
      return r.json().then(function (d) { return { status: 200, data: d }; });
    }).catch(function () { return { status: 0, data: null }; });
  }

  // The slug is remembered after the first successful load so repeat visits can start every request at once. Nothing else is stored.
  var SLUG_KEY = "rithavo-own-profile-slug", cached = null;
  try { cached = window.localStorage.getItem(SLUG_KEY); } catch (e) { cached = null; }
  if (cached && !/^[A-Za-z0-9_-]{8,64}$/.test(cached)) { cached = null; }
  function remember(slug) { try { if (slug) { window.localStorage.setItem(SLUG_KEY, slug); } else { window.localStorage.removeItem(SLUG_KEY); } } catch (e) { /* ignore */ } }

  function show(nodes) { while (root.firstChild) { root.removeChild(root.firstChild); } nodes.forEach(function (n) { if (n) { root.appendChild(n); } }); root.setAttribute("aria-busy", "false"); }
  function skeleton() {
    show([el("section", { "class": "sc-hero", "aria-hidden": "true" }, [
      el("div", { "class": "sc-hero__copy" }, [el("p", { "class": "sc-eyebrow", text: "Hello, I'm" }), el("div", { "class": "ph-skel ph-skel--name" }), el("div", { "class": "ph-skel ph-skel--line" })]),
      el("div", { "class": "sc-hero__portrait" }, [el("div", { "class": "sc-stage" }, [el("div", { "class": "sc-blob" })])])
    ]), el("p", { "class": "ph-sr", role: "status", text: "Loading your profile" })]);
    root.setAttribute("aria-busy", "true");
  }
  function message(title, text, actions) { show([el("section", { "class": "ph-state" }, [el("h1", { text: title }), el("p", { text: text }), el("div", { "class": "ph-actions" }, actions)])]); }
  function failed(status) {
    if (status === 401) { window.location.replace("/sign-in/?next=/profile/"); return; }
    if (status === 404) {
      remember(null);
      message("Set up your profile", "There is no profile on this account yet. Add your details to create it.", [el("a", { "class": "btn btn-primary", href: "/onboarding/", text: "Create your profile" })]);
      return;
    }
    var retry = el("button", { type: "button", "class": "btn btn-primary", text: "Try again" });
    retry.addEventListener("click", function () { window.location.reload(); });
    message("We couldn't load your profile", "Nothing has been changed. Check your connection and try again.", [retry, el("a", { "class": "btn btn-ghost", href: "/profile/edit", text: "Edit your profile" })]);
  }

  /* who can see the page, how complete it is, and which parts are switched off */
  function status(mine, content) {
    var card = mine.show || {}, extra = (content && content.extras && content.extras.show) || {};
    var hidden = PARTS.filter(function (p) { return (p[2] === "card" ? card : extra)[p[0]] === false; }).map(function (p) { return p[1]; });
    var done = content && content.completion;
    var meter = null;
    if (done) { meter = el("div", { "class": "ph-meter", role: "progressbar", "aria-label": "Profile completion", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(done.percent) }, [el("i")]); meter.style.setProperty("--ph-done", done.percent + "%"); }
    return el("div", { "class": "ph-status", "data-visible": mine.is_discoverable ? "1" : "0" }, [
      done ? el("div", { "class": "ph-status__line" }, [el("p", {}, [el("strong", { text: "Profile " + done.percent + "% complete." }), done.missing.length ? "Still to add: " + done.missing.map(function (m) { return m.label; }).join(", ") + "." : "Every part is filled."]),
        done.missing.length ? el("a", { "class": "ph-link", href: "/profile/manage/", text: "Complete it" }) : null]) : null,
      meter,
      el("div", { "class": "ph-status__line" }, [el("p", {}, [el("i", { "class": "ph-dot", "aria-hidden": "true" }), el("strong", { text: mine.is_discoverable ? "Visible to signed-in members." : "Only you can see this right now." }),
        hidden.length ? "Switched off: " + hidden.join(", ") + "." : "Every part is switched on."]), el("a", { "class": "ph-link", href: "/profile/manage/", text: "Change" })])
    ]);
  }
  /* empty parts that are switched on get a place on the page that leads to their editor */
  function missingParts(mine, content) {
    var out = {};
    if (!content || !content.completion) { return out; }
    var card = mine.show || {}, extra = (content.extras && content.extras.show) || {};
    var switches = { about: extra.about, hobbies: extra.hobbies, work_on: card.skills, experience: card.experience, education: card.education, projects: extra.projects, collaborate: extra.collaborate, contact: extra.contact };
    content.completion.missing.forEach(function (m) { if (switches[m.key] !== false) { out[m.key] = true; } });
    return out;
  }

  function draw(d, mine, content, photo, portrait) {
    var note = el("p", { "class": "ph-feedback", role: "status" });
    function share() {
      var url = window.location.origin + "/c/" + mine.slug;
      Show.copy(url, function (ok) {
        if (ok) { note.removeAttribute("data-kind"); note.textContent = mine.is_discoverable ? "Link copied" : "Link copied. Members can't open it until you make your profile visible."; }
        else { note.setAttribute("data-kind", "error"); note.textContent = "Copy this link yourself: " + url; }
        note.scrollIntoView({ block: "nearest" });
      });
    }
    var shareButton = el("button", { type: "button", "class": "sc-btn sc-btn--ghost" }, [svg("link"), el("span", { text: "Copy share link" })]);
    shareButton.addEventListener("click", share);
    var built = Show.build(root, d, { owner: true, photo: photo, portrait: portrait, share: share, missing: missingParts(mine, content), notes: [note],
      actions: [el("a", { "class": "sc-btn sc-btn--primary", href: "/profile/manage/" }, [svg("users"), el("span", { text: "Edit profile" })]), shareButton], afterHero: [status(mine, content)] });
    show(built.nodes);
    Show.animate(root);
  }

  function load() {
    skeleton();
    var own = get("/api/my-public-profile"), detail = get("/api/my-profile-content");
    var early = cached ? get("/api/public-profile/" + encodeURIComponent(cached)) : null;
    own.then(function (m) {
      if (!m.data || !m.data.slug) { failed(m.status); return null; }
      var slug = m.data.slug, base = "/api/public-profile/" + encodeURIComponent(slug);
      return Promise.all([early && cached === slug ? early : get(base), detail]).then(function (r) {
        if (!r[0].data) { remember(null); failed(r[0].status); return null; }
        var d = r[0].data, mine = m.data, content = r[1].data;
        var portrait = PORTRAIT_RE.test(mine.hero_portrait || "") ? mine.hero_portrait : null;
        remember(slug);
        if (portrait || !(d.photo && d.photo.present)) { draw(d, mine, content, null, portrait); return null; }
        // the owner's own confirmed photograph: one request gives both the transparency flag and the image
        return fetchTwice(base + "/photo", { credentials: "same-origin", cache: "no-store" }).then(function (res) {
          if (res.status !== 200) { return null; }
          var alpha = res.headers.get("X-Rithavo-Photo-Alpha") === "1";
          return res.blob().then(function (b) { return { url: URL.createObjectURL(b), alpha: alpha }; });
        }).catch(function () { return null; }).then(function (photo) { draw(d, mine, content, photo, null); });
      });
    }).catch(function () { failed(0); });
  }

  load();
})();
