/* The one Edit screen (/profile/manage/). Its rows follow the profile page from top to bottom. Each row has its own
   "Show on profile" switch (saved at once) and an editor for its content, and the bar on top says how complete the profile is.
   Talks only to this origin's own APIs. All text is inserted with textContent. */
(function () {
  "use strict";
  var root = document.getElementById("profile-editor"), progressHost = document.getElementById("ed-progress");
  if (!root || !window.fetch) { return; }
  var S = { card: null, content: null, photos: [], open: {}, saving: false };
  var SUBTITLES = ["Founder.", "Entrepreneur.", "Builder.", "Designer.", "Developer.", "Consultant.", "Mentor.", "Student."];

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v === null || v === undefined) { return; }
      if (k === "text") { n.textContent = v; } else { n.setAttribute(k, v === true ? "" : String(v)); }
    });
    (kids || []).forEach(function (c) { if (c) { n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); } });
    return n;
  }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  // Loading is asked once more after a temporary failure (no connection, or the server still starting) before an error is
  // shown. Only reading is repeated, never a save.
  var TEMPORARY = { 502: true, 503: true, 504: true };
  function fetchTwice(url, init) {
    function again() { return new Promise(function (done) { window.setTimeout(done, 800); }).then(function () { return fetch(url, init); }); }
    return fetch(url, init).then(function (r) { return TEMPORARY[r.status] ? again() : r; }, again);
  }
  function api(method, url, body) {
    var init = { method: method, credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } };
    if (body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    return (method === "GET" ? fetchTwice : fetch)(url, init).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { status: res.status, data: data }; });
    }).catch(function () { return { status: 0, data: null }; });
  }
  function problem(res) {
    if (res.data && typeof res.data.detail === "string") { return res.data.detail; }
    return res.status === 429 ? "You're going a little fast. Please wait a minute and try again." : "We couldn't save that. Please try again.";
  }
  var toastTimer = null;
  function toast(text, kind) {
    var host = document.getElementById("ed-toast");
    host.textContent = text; host.setAttribute("data-kind", kind || "ok"); host.setAttribute("data-show", "1");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { host.removeAttribute("data-show"); }, 4200);
  }

  /* ---------- switches: saved the moment they are flipped ---------- */
  function saveCard(body, done) {
    return api("POST", "/api/my-public-profile", body).then(function (res) {
      if (res.status === 200 && res.data) { S.card = res.data; toast(done || "Saved"); return true; }
      toast(problem(res), "error"); return false;
    });
  }
  function toggle(id, label, on, disabled, onFlip) {
    var input = el("input", { type: "checkbox", role: "switch", id: id, "class": "ed-switch__input", checked: on, disabled: disabled });
    var state = el("span", { "class": "ed-switch__state", text: on ? "Shown" : "Hidden" });
    input.addEventListener("change", function () {
      var wanted = input.checked;
      input.disabled = true;
      onFlip(wanted).then(function (ok) { input.disabled = false; if (!ok) { input.checked = !wanted; } state.textContent = input.checked ? "Shown" : "Hidden"; });
    });
    return el("label", { "class": "ed-switch", for: id }, [el("span", { "class": "ph-sr", text: label }), state, input, el("span", { "class": "ed-switch__track", "aria-hidden": "true" })]);
  }
  /* a switch is kept either with the page settings ("card") or with the new parts ("extras") */
  function showSwitch(part) {
    var key = part.show[1], onCard = part.show[0] === "card";
    return toggle("ed-show-" + key, "Show " + part.title + " on your profile", !!(onCard ? S.card.show[key] : S.content.extras.show[key]), false, function (v) {
      var said = part.title + (v ? " is now shown" : " is now hidden");
      if (onCard) { var body = {}; body["show_" + key] = v; return saveCard(body, said); }
      var show = {}; show[key] = v;
      return api("POST", "/api/my-profile-extras", { show: show }).then(function (res) {
        if (res.status === 200 && res.data) { S.content = res.data; toast(said); return true; }
        toast(problem(res), "error"); return false;
      });
    });
  }

  /* ---------- form pieces ---------- */
  function field(id, label, control, help) {
    return el("div", { "class": "app-field" }, [el("label", { for: id, text: label }), control, help ? el("p", { "class": "ed-help", text: help }) : null]);
  }
  function textInput(id, value, max, type, placeholder) { var i = el("input", { id: id, type: type || "text", maxlength: max, autocomplete: "off", placeholder: placeholder }); i.value = value || ""; return i; }
  function area(id, value, rows, placeholder, max) { var a = el("textarea", { id: id, rows: rows || 5, placeholder: placeholder, maxlength: max }); a.value = value || ""; return a; }
  function lines(text) { return text.split("\n").map(function (x) { return x.trim(); }).filter(Boolean); }

  /* a form that posts, shows its own error, and redraws from the server's answer */
  function form(controls, submitLabel, send, extra) {
    var msg = el("p", { "class": "ed-error", role: "alert" });
    var save = el("button", { type: "submit", "class": "btn btn-primary", text: submitLabel || "Save" });
    var f = el("form", { "class": "ed-form", novalidate: true }, controls.concat([el("div", { "class": "ed-form__actions" }, [save].concat(extra || [])), msg]));
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (S.saving) { return; }
      S.saving = true; save.setAttribute("aria-busy", "true"); msg.textContent = "";
      send().then(function (res) {
        S.saving = false; save.removeAttribute("aria-busy");
        if (res.status === 200 && res.data) { S.content = res.data; toast("Saved"); redraw(); return; }
        msg.textContent = problem(res);
      });
    });
    return f;
  }
  function postContent(body) { return api("POST", "/api/my-profile-content", body); }
  function postExtras(body) { return api("POST", "/api/my-profile-extras", body); }
  /* two saves one after the other; the first refusal is the answer */
  function chain(first, second) { return first.then(function (res) { return res.status === 200 ? second() : res; }); }

  function textEditor(key, label, max, help, placeholder) {
    return function () {
      var input = textInput("ed-" + key, S.content[key], max, "text", placeholder);
      return form([field("ed-" + key, label, input, help)], "Save", function () { var b = {}; b[key] = input.value; return postContent(b); });
    };
  }

  /* ---------- the hero ---------- */
  function heroEditor() {
    var c = S.content, x = c.extras;
    var name = textInput("ed-name", c.name, 120);
    var subtitle = textInput("ed-subtitle", x.subtitle || c.headline.slice(0, 80), 80, "text", "Founder. Entrepreneur. Builder.");
    var chips = el("div", { "class": "ed-chips", role: "group", "aria-label": "Add a word to your subtitle" }, SUBTITLES.map(function (word) {
      var b = el("button", { type: "button", "class": "ed-chip", text: word });
      b.addEventListener("click", function () { var next = (subtitle.value.trim() + " " + word).trim(); if (next.length <= 80) { subtitle.value = next; } });
      return b;
    }));
    var intro = area("ed-intro", x.intro, 3, "Turning ideas into meaningful products and business opportunities.", 200);
    return form([field("ed-name", "Name (your title)", name), field("ed-subtitle", "Subtitle", subtitle, "Write your own, or tap words to add them."), chips,
      field("ed-intro", "Short headline", intro, "What you are capable of, in up to 200 characters.")], "Save", function () {
      var content = {};
      if (name.value !== c.name) { content.name = name.value; }
      if (subtitle.value !== c.headline) { content.headline = subtitle.value; }
      return chain(Object.keys(content).length ? postContent(content) : Promise.resolve({ status: 200 }), function () { return postExtras({ subtitle: subtitle.value, intro: intro.value }); });
    });
  }
  /* a fixed number of short boxes */
  function slots(key, count, max, prefix, placeholders, help) {
    return function () {
      var current = S.content.extras[key];
      var inputs = [];
      for (var i = 0; i < count; i++) { inputs.push(textInput("ed-" + key + "-" + i, current[i], max, "text", placeholders[i])); }
      var nodes = inputs.map(function (input, i) {
        return field(input.id, prefix.label + " " + (i + 1), prefix.lead ? el("div", { "class": "ed-prefix" }, [el("span", { text: prefix.lead }), input]) : input);
      });
      return form([el("p", { "class": "ed-help", text: help })].concat(nodes), "Save", function () {
        var b = {}; b[key] = inputs.map(function (i) { return i.value.trim(); }).filter(Boolean); return postExtras(b);
      });
    };
  }
  /* a list of small records, each with its own boxes, an add button and a remove button */
  function records(key, noun, most, fields, help) {
    return function () {
      var host = el("div", { "class": "ed-stack" }), groups = [], serial = 0;
      var add = el("button", { type: "button", "class": "btn btn-ghost", text: "Add " + noun });
      function group(value) {
        var n = serial++, inputs = {};
        var parts = fields.map(function (f) {
          var id = "ed-" + key + "-" + n + "-" + f.name;
          inputs[f.name] = f.rows ? area(id, value[f.name], f.rows, f.placeholder, f.max) : textInput(id, value[f.name], f.max, "text", f.placeholder);
          return field(id, f.label, inputs[f.name]);
        });
        var remove = el("button", { type: "button", "class": "btn btn-ghost", text: "Remove" });
        var node = el("div", { "class": "ed-group" }, parts.concat([remove]));
        var entry = { node: node, inputs: inputs };
        remove.addEventListener("click", function () { groups.splice(groups.indexOf(entry), 1); host.removeChild(node); add.disabled = false; });
        groups.push(entry); host.appendChild(node); add.disabled = groups.length >= most;
        return entry;
      }
      (S.content.extras[key].length ? S.content.extras[key] : [{}]).forEach(group);
      add.addEventListener("click", function () { var e = group({}); var first = e.node.querySelector("input, textarea"); if (first) { first.focus(); } });
      return form([el("p", { "class": "ed-help", text: help }), host, el("div", {}, [add])], "Save", function () {
        var b = {}; b[key] = groups.map(function (g) { var r = {}; fields.forEach(function (f) { r[f.name] = g.inputs[f.name].value; }); return r; }); return postExtras(b);
      });
    };
  }

  function industryEditor() {
    var c = S.content;
    var all = area("ed-industries", c.industries.join("\n"), 5, "Payroll\nHealthcare\nTravel");
    var picks = [0, 1].map(function (i) { return textInput("ed-main-" + i, c.extras.main_industries[i], 100, "text", c.industries[i] || ""); });
    return form([field("ed-industries", "Industries you have worked in", all, "One per line. The box on your profile shows how many."),
      field("ed-main-0", "Main industry 1", picks[0]), field("ed-main-1", "Main industry 2", picks[1], "Type them as written above. Left empty, the first two are used.")], "Save", function () {
      return chain(postContent({ industries: lines(all.value) }), function () { return postExtras({ main_industries: picks.map(function (p) { return p.value.trim(); }).filter(Boolean) }); });
    });
  }
  function projectCountEditor() {
    var more = textInput("ed-more", String(S.content.extras.more_projects || ""), 3, "number", "0");
    return form([el("p", { "class": "ed-help", text: "Counted for you: each company in your experience, plus each project in your Projects section." }),
      field("ed-more", "Other projects handled", more, "Projects you mention in your positions that aren't listed in Projects.")], "Save", function () {
      return postExtras({ more_projects: Math.max(0, Math.min(999, parseInt(more.value, 10) || 0)) });
    });
  }
  function aboutEditor() {
    var input = area("ed-about", S.content.extras.about, 12, "Who you are, what you have done and what keeps you curious.");
    var counter = el("p", { "class": "ed-help", "aria-live": "polite" });
    function count() { var n = input.value.trim() ? input.value.trim().split(/\s+/).length : 0; counter.textContent = n + " of 1,000 words"; }
    input.addEventListener("input", count); count();
    return form([field("ed-about", "About me", input), counter], "Save", function () { return postExtras({ about: input.value }); });
  }
  function workEditor() {
    var input = area("ed-work_on", S.content.extras.work_on.join("\n"), 8, "Product strategy\nProcess optimisation\nTeam leadership\nHealthcare");
    var fill = el("button", { type: "button", "class": "btn btn-ghost", text: "Start from my skills" });
    fill.addEventListener("click", function () { input.value = S.content.skills.slice(0, 16).join("\n"); input.focus(); });
    return form([field("ed-work_on", "Skills and departments you can handle", input, "One per line, up to 16. Each becomes a pill.")], "Save",
      function () { return postExtras({ work_on: lines(input.value) }); }, S.content.skills.length ? [fill] : []);
  }
  function educationEditor() {
    var ed = area("ed-education", S.content.education.join("\n"), 5), cert = area("ed-certifications", S.content.certifications.join("\n"), 4);
    return form([field("ed-education", "Education", ed, "One per line."), field("ed-certifications", "Certifications", cert, "One per line.")], "Save", function () {
      return postContent({ education: lines(ed.value), certifications: lines(cert.value) });
    });
  }
  function contactLinksEditor() {
    var x = S.content.extras;
    var linkedin = textInput("ed-linkedin", x.linkedin, 200, "url", "linkedin.com/in/your-name");
    var email = textInput("ed-public_email", x.public_email, 254, "email", "you@example.com");
    var host = el("div", { "class": "ed-stack" }), groups = [];
    var add = el("button", { type: "button", "class": "btn btn-ghost", text: "Add another profile" });
    function group(value) {
      var n = groups.length + "-" + Date.now();
      var label = textInput("ed-link-label-" + n, value.label, 30, "text", "Portfolio, GitHub, Instagram");
      var url = textInput("ed-link-url-" + n, value.url, 200, "url", "https://");
      var remove = el("button", { type: "button", "class": "btn btn-ghost", text: "Remove" });
      var node = el("div", { "class": "ed-group" }, [field(label.id, "Name", label), field(url.id, "Address", url), remove]);
      var entry = { label: label, url: url };
      remove.addEventListener("click", function () { groups.splice(groups.indexOf(entry), 1); host.removeChild(node); add.disabled = false; });
      groups.push(entry); host.appendChild(node); add.disabled = groups.length >= 4;
    }
    x.links.forEach(group);
    add.addEventListener("click", function () { group({}); });
    return form([el("p", { "class": "ed-help", text: "Whatever you enter here is shown on your profile to everyone who can see it." }),
      field("ed-linkedin", "LinkedIn", linkedin), field("ed-public_email", "Email to show", email, "People can open it and copy it."), host, el("div", {}, [add])], "Save", function () {
      return postExtras({ linkedin: linkedin.value, public_email: email.value, links: groups.map(function (g) { return { label: g.label.value, url: g.url.value }; }) });
    });
  }

  function dateInput(id, value) { return textInput(id, value, 40, !value || /^\d{4}-\d{2}$/.test(value) ? "month" : "text"); }
  function entryForm(entry) {
    var e = entry || { title: "", company: "", employment_type: "", location: "", work_arrangement: "", start_date: "", end_date: "", is_current: false, description: "", skills: "" };
    var p = "ed-x" + (entry ? entry.id : "new") + "-";
    var f = { title: textInput(p + "title", e.title, 200), company: textInput(p + "company", e.company, 200), location: textInput(p + "location", e.location, 160),
      employment_type: textInput(p + "type", e.employment_type, 80), work_arrangement: textInput(p + "arr", e.work_arrangement, 80),
      start_date: dateInput(p + "start", e.start_date), end_date: dateInput(p + "end", e.end_date), description: area(p + "desc", e.description, 5), skills: textInput(p + "skills", e.skills, 1000) };
    var current = el("input", { type: "checkbox", id: p + "current", checked: e.is_current });
    var extra = [];
    if (entry) {
      var remove = el("button", { type: "button", "class": "btn btn-ghost", text: "Remove" });
      remove.addEventListener("click", function () {
        if (!window.confirm("Remove \"" + e.title + "\" from your profile? This can't be undone.")) { return; }
        api("POST", "/api/my-experience", { action: "delete", entry_id: entry.id }).then(function (res) {
          if (res.status === 200 && res.data) { S.content = res.data; toast("Removed"); redraw(); return; }
          toast(problem(res), "error");
        });
      });
      extra.push(remove);
    }
    return form([field(p + "title", "Job title", f.title), field(p + "company", "Company", f.company), field(p + "location", "Location", f.location),
      el("div", { "class": "ed-two" }, [field(p + "start", "Start", f.start_date), field(p + "end", "End", f.end_date)]),
      el("label", { "class": "ed-check", for: p + "current" }, [current, "I work here now"]),
      field(p + "desc", "What you did", f.description, "The first two lines appear on your profile."),
      el("div", { "class": "ed-two" }, [field(p + "type", "Employment type", f.employment_type), field(p + "arr", "Work arrangement", f.work_arrangement)]),
      field(p + "skills", "Skills used", f.skills)], entry ? "Save position" : "Add position", function () {
      var body = { action: "save", is_current: current.checked };
      Object.keys(f).forEach(function (k) { body[k] = f[k].value; });
      if (entry) { body.entry_id = entry.id; }
      return api("POST", "/api/my-experience", body);
    }, extra);
  }
  function experienceEditor() {
    var items = S.content.experience.map(function (x) {
      return disclosure("x" + x.id, x.title + (x.company ? " — " + x.company : ""), function () { return entryForm(x); });
    });
    items.push(disclosure("xnew", "Add a position", function () { return entryForm(null); }));
    return el("div", { "class": "ed-stack" }, items);
  }

  function intentEditor() {
    var boxes = S.content.options.professional_intent.map(function (o) {
      var input = el("input", { type: "checkbox", id: "ed-intent-" + o.value, value: o.value, checked: S.content.professional_intent.indexOf(o.value) >= 0 });
      return { input: input, node: el("label", { "class": "ed-check", for: "ed-intent-" + o.value }, [input, o.label]) };
    });
    return form(boxes.map(function (b) { return b.node; }), "Save", function () {
      return postContent({ professional_intent: boxes.filter(function (b) { return b.input.checked; }).map(function (b) { return b.input.value; }) });
    });
  }
  function photoEditor() {
    var kids = [];
    if (S.photos.length) {
      kids.push(el("div", { "class": "ed-photos", role: "radiogroup", "aria-label": "Profile photograph" }, S.photos.map(function (p, i) {
        var b = el("button", { type: "button", "class": "ed-photo", role: "radio", "aria-checked": p.selected ? "true" : "false", disabled: !p.selectable, "aria-label": "Photograph " + (i + 1) + (p.selectable ? "" : ", not confirmed") },
          [p.selectable ? el("img", { src: "/api/my-photos/" + p.id + "/image", alt: "" }) : null, el("span", { text: p.selectable ? (p.selected ? "In use" : "Use this") : "Not confirmed" })]);
        b.addEventListener("click", function () {
          api("POST", "/api/my-photo", { photo_id: p.id }).then(function (res) {
            if (res.status === 200 && res.data) { S.photos = res.data.photos; toast("Photograph selected"); reload(); return; }
            toast(problem(res), "error");
          });
        });
        return b;
      })));
      [["photo_focus_x", "Crop: left to right", S.card.photo_focus.x], ["photo_focus_y", "Crop: top to bottom", S.card.photo_focus.y]].forEach(function (f) {
        var range = el("input", { type: "range", id: "ed-" + f[0], min: 0, max: 100 }); range.value = f[2];
        range.addEventListener("change", function () { var b = {}; b[f[0]] = parseInt(range.value, 10); saveCard(b); });
        kids.push(field("ed-" + f[0], f[1], range));
      });
    }
    kids.push(el("p", { "class": "ed-help", text: "You can choose among photographs you have already confirmed. Uploading a new one is coming next." }));
    return el("div", { "class": "ed-stack" }, kids);
  }

  /* ---------- the page ---------- */
  /* a section that opens in place; which ones are open survives a redraw */
  function disclosure(key, label, build) {
    var d = el("details", { "class": "ed-more", open: !!S.open[key] });
    var host = el("div", { "class": "ed-more__body" });
    d.appendChild(el("summary", { text: label })); d.appendChild(host);
    function fill() { if (!host.firstChild) { host.appendChild(build()); } }
    if (S.open[key]) { fill(); }
    d.addEventListener("toggle", function () { S.open[key] = d.open; if (d.open) { fill(); } });
    return d;
  }
  function count(n, one, many) { return n ? n + " " + (n === 1 ? one : (many || one + "s")) : "Nothing added yet"; }
  function listed(items) { return items.length ? items.join(", ") : "Nothing added yet"; }
  function names(items) { return listed(items.map(function (i) { return i.name; })); }
  function parts() {
    var c = S.content, x = c.extras, card = S.card;
    function label(list, value) { var hit = list.filter(function (o) { return o.value === value; })[0]; return hit ? hit.label : ""; }
    var links = (x.linkedin ? 1 : 0) + (x.public_email ? 1 : 0) + x.links.length;
    return [
      { key: "photo", title: "Photo", summary: card.has_selected_photo ? "Your confirmed photograph" : "No photograph chosen", edit: photoEditor },
      { key: "hero", title: "Name, subtitle and short headline", summary: [c.name, x.subtitle || c.headline].filter(Boolean).join(" — "), edit: heroEditor },
      { key: "highlights", title: "Three highlighted skills", summary: x.highlights.length ? listed(x.highlights) : "Using your first skills", edit: slots("highlights", 3, 40, { label: "Skill" }, ["Product strategy", "Team leadership", "Mentoring"], "These circle your photo.") },
      { key: "location", show: ["card", "location"], title: "Location", summary: c.location || "Nothing added yet", edit: textEditor("location", "Location", 120, null, "Pune, India") },
      { key: "intent", show: ["card", "professional_intent"], title: "Open to", summary: c.professional_intent.map(function (v) { return label(c.options.professional_intent, v); }).join(", ") || "Nothing chosen", edit: intentEditor },
      { key: "years", show: ["card", "years"], title: "Years of experience", summary: c.years_of_experience || "Nothing added yet", edit: textEditor("years_of_experience", "Years of experience", 12, null, "12+") },
      { key: "industries", show: ["card", "industries"], title: "Industry domains", summary: listed(c.industries), edit: industryEditor },
      { key: "projects_count", show: ["extras", "projects_count"], title: "Projects handled", summary: c.projects_handled ? String(c.projects_handled) : "Nothing to count yet", edit: projectCountEditor },
      { key: "about", show: ["extras", "about"], title: "About me", summary: x.about || "Nothing added yet", edit: aboutEditor },
      { key: "hobbies", show: ["extras", "hobbies"], title: "Hobbies", summary: names(x.hobbies), edit: records("hobbies", "a hobby", 6, [{ name: "name", label: "Hobby", max: 40, placeholder: "Cooking" }, { name: "note", label: "In a few words", max: 80, placeholder: "Experimenting with flavours" }], "Shown beside About me.") },
      { key: "work_on", show: ["card", "skills"], title: "What I work on", summary: x.work_on.length ? listed(x.work_on) : "Showing your first skills", edit: workEditor },
      { key: "experience", show: ["card", "experience"], title: "Experience", summary: count(c.experience.length, "position"), edit: experienceEditor },
      { key: "education", show: ["card", "education"], title: "Education and certifications", summary: count(c.education.length + c.certifications.length, "entry", "entries"), edit: educationEditor },
      { key: "projects", show: ["extras", "projects"], title: "Projects", summary: names(x.projects), edit: records("projects", "a project", 12, [
        { name: "name", label: "Name of the project", max: 100, placeholder: "Sales Development Engine" },
        { name: "problem", label: "Problem statement", max: 500, rows: 3, placeholder: "SDRs were unable to track the progress of their leads." },
        { name: "built", label: "How it was built", max: 800, rows: 4, placeholder: "Built on our CRM and rolled out to the team." },
        { name: "result", label: "What it resulted in and how it helped", max: 500, rows: 3, placeholder: "Business growth and less manual follow-up." }], "The first project is marked Featured.") },
      { key: "collaborate", show: ["extras", "collaborate"], title: "How I can collaborate", summary: x.collaborate.length ? "I can " + x.collaborate.join("; I can ") : "Nothing added yet",
        edit: slots("collaborate", 6, 90, { label: "Box", lead: "I can" }, ["strategise sales and growth", "help with team leadership and mentorship", "help with process and operations optimisation", "", "", ""], "Finish each sentence with something you do.") },
      { key: "contact", show: ["extras", "contact"], title: "Let's work together", summary: links ? count(links, "contact link") : "Nothing added yet", edit: contactLinksEditor }
    ];
  }
  function row(part) {
    return el("section", { "class": "card ed-row", id: part.key, "aria-labelledby": "ed-h-" + part.key }, [
      el("div", { "class": "ed-row__head" }, [
        el("div", { "class": "ed-row__text" }, [el("h2", { id: "ed-h-" + part.key, text: part.title }), el("p", { text: part.summary })]),
        part.show ? showSwitch(part) : el("span", { "class": "ed-always", text: "Always shown" })]),
      disclosure(part.key, "Edit", part.edit)
    ]);
  }
  function openRow(key) {
    var node = document.getElementById(key), d = node && node.querySelector("details.ed-more");
    if (!d) { return; }
    d.open = true; S.open[key] = true;
    node.scrollIntoView({ block: "start" });
    var s = d.querySelector("summary"); if (s) { s.focus({ preventScroll: true }); }
  }
  var ROW_OF = { subtitle: "hero", intro: "hero" };
  function progress() {
    var done = S.content.completion;
    clear(progressHost);
    var meter = el("div", { "class": "ph-meter", role: "progressbar", "aria-label": "Profile completion", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(done.percent) }, [el("i")]);
    meter.style.setProperty("--ph-done", done.percent + "%");
    var todo = done.missing.map(function (m) {
      var b = el("button", { type: "button", "class": "ed-chip", text: "Add " + m.label.toLowerCase() });
      b.addEventListener("click", function () { openRow(ROW_OF[m.key] || m.key); });
      return b;
    });
    progressHost.appendChild(el("div", { "class": "ph-status", "data-visible": "1" }, [
      el("p", {}, [el("strong", { text: "Profile " + done.percent + "% complete." }), done.missing.length ? done.done + " of " + done.total + " parts filled." : "Every part is filled."]),
      meter, todo.length ? el("div", { "class": "ed-chips" }, todo) : null]));
  }
  function visibility() {
    var blocked = !S.card.can_make_discoverable;
    return el("section", { "class": "card ed-row ed-row--lead", "aria-labelledby": "ed-h-vis" }, [el("div", { "class": "ed-row__head" }, [
      el("div", { "class": "ed-row__text" }, [el("h2", { id: "ed-h-vis", text: "Show my profile to members" }),
        el("p", { text: blocked ? "This needs a confirmed profile photograph first." : "While this is off, only you can see your profile." })]),
      toggle("ed-visible", "Show my profile to signed-in members", S.card.is_discoverable, blocked, function (v) { return saveCard({ is_discoverable: v }, v ? "Members can now see your profile" : "Only you can see your profile now"); })])]);
  }
  function privateContactEditor() {
    var email = textInput("ed-email", S.card.contact_email, 254, "email"), phone = textInput("ed-phone", S.card.contact_phone, 32, "tel");
    var save = el("button", { type: "button", "class": "btn btn-primary", text: "Save" });
    save.addEventListener("click", function () { saveCard({ contact_email: email.value, contact_phone: phone.value }); });
    return el("div", { "class": "ed-stack" }, [field("ed-email", "Contact email", email), field("ed-phone", "Contact phone", phone),
      el("p", { "class": "ed-help", text: "Never shown on your profile. Shared only when you choose Share Card with someone who follows you back." }), el("div", {}, [save])]);
  }
  /* details the profile page doesn't show, which the career tools still use */
  function backgroundEditor() {
    var role = textInput("ed-current_role", S.content.current_role, 160), skills = area("ed-skills", S.content.skills.join("\n"), 8);
    return form([field("ed-current_role", "Current role", role), field("ed-skills", "Full skills list", skills, "One per line. Used for suggestions on this screen and by the career tools.")], "Save", function () {
      var body = {};
      if (role.value !== S.content.current_role) { body.current_role = role.value; }
      if (lines(skills.value).join("\n") !== S.content.skills.join("\n")) { body.skills = lines(skills.value); }
      return postContent(body);
    });
  }

  /* private records the career tools read; they live in this service's own tables, not on the profile */
  function toolRecords() {
    var host = el("div", { "class": "ed-stack" }, [el("p", { "class": "ed-help", text: "Career Intelligence and Application Diagnostic read these records. They are not shown on your profile." })]);
    [["education", "Education", [["degree", "Degree", true], ["institution", "Institution", true], ["field", "Field of study"], ["start_date", "Start date", false, "month"], ["end_date", "End date", false, "month"]],
      function (r) { return r.degree + (r.field ? ", " + r.field : "") + " — " + r.institution; }],
     ["experience", "Experience", [["company", "Company", true], ["role", "Role", true], ["start_date", "Start date", false, "month"], ["end_date", "End date", false, "month"], ["industry", "Industry"], ["function", "Function"], ["responsibilities", "Responsibilities", false, "area"], ["achievements", "Achievements", false, "area"]],
      function (r) { return r.role + " at " + r.company; }]].forEach(function (kind) {
      var path = "/api/" + kind[0], list = el("ul", { "class": "app-list" });
      function refresh() {
        api("GET", path).then(function (res) {
          clear(list);
          if (res.status !== 200 || !res.data) { list.appendChild(el("li", { "class": "ed-help", text: "Couldn't load these records." })); return; }
          if (!res.data.length) { list.appendChild(el("li", { "class": "ed-help", text: "None added yet." })); return; }
          res.data.forEach(function (r) {
            var remove = el("button", { type: "button", "class": "btn btn-ghost", text: "Remove" });
            remove.addEventListener("click", function () { if (window.confirm("Remove this record? This can't be undone.")) { api("DELETE", path + "/" + encodeURIComponent(r.id)).then(refresh); } });
            list.appendChild(el("li", { "class": "card app-list-row ed-record" }, [el("div", {}, [el("strong", { text: kind[3](r) }), el("div", { "class": "meta", text: (r.start_date || "?") + " – " + (r.end_date || "present") })]), remove]));
          });
        });
      }
      function addForm() {
        var inputs = kind[2].map(function (f) {
          var id = "ed-t-" + kind[0] + "-" + f[0];
          var input = f[3] === "area" ? el("textarea", { id: id, name: f[0], rows: 4 }) : el("input", { id: id, name: f[0], type: f[3] || "text", required: !!f[2] });
          return field(id, f[1], input);
        });
        var f = el("form", { "class": "ed-form" }, inputs.concat([el("div", {}, [el("button", { type: "submit", "class": "btn btn-primary", text: "Save record" })])]));
        f.addEventListener("submit", function (ev) {
          ev.preventDefault();
          fetch(path, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(f)).toString() })
            .then(function (res) { if (res.ok) { f.reset(); toast("Saved"); refresh(); } else { toast("We couldn't save that record.", "error"); } })
            .catch(function () { toast("We couldn't save that record.", "error"); });
        });
        return f;
      }
      refresh();
      host.appendChild(el("h3", { text: kind[1] })); host.appendChild(list);
      host.appendChild(disclosure("tool-" + kind[0], "Add " + kind[1].toLowerCase(), addForm));
    });
    return host;
  }

  function redraw() {
    var y = window.scrollY;
    var more = el("section", { "class": "card ed-row", "aria-label": "More" }, [
      disclosure("background", "Current role and full skills list (private)", backgroundEditor),
      disclosure("private-contact", "Contact details for Share Card (private)", privateContactEditor),
      disclosure("tools", "Records for the career tools (private)", toolRecords),
      el("p", { "class": "ed-links" }, [el("a", { "class": "ph-link", href: "/profile/edit?classic=1", text: "Résumé upload and Professional DNA" }), el("a", { "class": "ph-link", href: "/c/manage?view=business", text: "Business page" })])
    ]);
    progress();
    clear(root);
    [visibility()].concat(parts().map(row), [more]).forEach(function (n) { root.appendChild(n); });
    root.setAttribute("aria-busy", "false");
    window.scrollTo(0, y);
  }
  function reload() {
    return Promise.all([api("GET", "/api/my-public-profile"), api("GET", "/api/my-profile-content")]).then(function (r) {
      if (r[0].status === 200 && r[0].data) { S.card = r[0].data; }
      if (r[1].status === 200 && r[1].data) { S.content = r[1].data; }
      redraw();
    });
  }

  function fail(status) {
    if (status === 401) { window.location.replace("/sign-in/?next=/profile/manage/"); return; }
    clear(root);
    var retry = el("button", { type: "button", "class": "btn btn-primary", text: "Try again" });
    retry.addEventListener("click", function () { window.location.reload(); });
    root.appendChild(el("section", { "class": "ph-state" }, status === 404
      ? [el("h2", { text: "Set up your profile" }), el("p", { text: "There is no profile on this account yet." }), el("a", { "class": "btn btn-primary", href: "/onboarding/", text: "Create your profile" })]
      : [el("h2", { text: "We couldn't load your profile" }), el("p", { text: "Nothing has been changed. Check your connection and try again." }), el("div", { "class": "ph-actions" }, [retry, el("a", { "class": "btn btn-ghost", href: "/profile/edit?classic=1", text: "Open the previous editor" })])]));
    root.setAttribute("aria-busy", "false");
  }

  Promise.all([api("GET", "/api/my-public-profile"), api("GET", "/api/my-profile-content"), api("GET", "/api/my-photos")]).then(function (r) {
    if (r[0].status !== 200 || !r[0].data) { fail(r[0].status); return; }
    if (r[1].status !== 200 || !r[1].data || !r[1].data.extras) { fail(r[1].status === 404 || r[1].status === 200 ? 0 : r[1].status); return; }
    S.card = r[0].data; S.content = r[1].data; S.photos = (r[2].status === 200 && r[2].data && r[2].data.photos) || [];
    redraw();
    if (window.location.hash.length > 1) { openRow(window.location.hash.slice(1)); }
  });
})();
