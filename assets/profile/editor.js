/* The one Edit screen (/profile/manage/). Every part of the profile is a row with its own "Show on profile" switch (saved at
   once) and, where the member can change it, an editor for its content. Talks only to this origin's own APIs. All text is
   inserted with textContent. */
(function () {
  "use strict";
  var root = document.getElementById("profile-editor");
  if (!root || !window.fetch) { return; }
  var S = { card: null, content: null, photos: [], open: {}, saving: false };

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
  function api(method, url, body) {
    var init = { method: method, credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } };
    if (body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    return fetch(url, init).then(function (res) {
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
  function showSwitch(key, title) {
    return toggle("ed-show-" + key, "Show " + title + " on your profile", !!S.card.show[key], false, function (v) {
      var body = {}; body["show_" + key] = v;
      return saveCard(body, v ? title + " is now shown" : title + " is now hidden");
    });
  }

  /* ---------- content editors ---------- */
  function field(id, label, control, help) {
    return el("div", { "class": "app-field" }, [el("label", { for: id, text: label }), control, help ? el("p", { "class": "ed-help", text: help }) : null]);
  }
  function textInput(id, value, max, type) { var i = el("input", { id: id, type: type || "text", maxlength: max, autocomplete: "off" }); i.value = value || ""; return i; }
  function area(id, value, rows) { var a = el("textarea", { id: id, rows: rows || 5 }); a.value = value || ""; return a; }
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

  function textEditor(key, label, max, type, help) {
    return function () {
      var input = textInput("ed-" + key, S.content[key], max, type);
      return form([field("ed-" + key, label, input, help)], "Save", function () { var b = {}; b[key] = input.value; return postContent(b); });
    };
  }
  function listEditor(key, label, help) {
    return function () {
      var input = area("ed-" + key, S.content[key].join("\n"), Math.min(12, Math.max(4, S.content[key].length + 1)));
      return form([field("ed-" + key, label, input, help || "One per line.")], "Save", function () { var b = {}; b[key] = lines(input.value); return postContent(b); });
    };
  }
  function headlineEditor() {
    var name = textInput("ed-name", S.content.name, 120), head = textInput("ed-headline", S.content.headline, 120);
    return form([field("ed-name", "Name", name), field("ed-headline", "Headline", head, "The line under your name.")], "Save", function () {
      var body = {};
      if (name.value !== S.content.name) { body.name = name.value; }
      if (head.value !== S.content.headline) { body.headline = head.value; }
      return postContent(body);
    });
  }
  function educationEditor() {
    var ed = area("ed-education", S.content.education.join("\n"), 5), cert = area("ed-certifications", S.content.certifications.join("\n"), 4);
    return form([field("ed-education", "Education", ed, "One per line."), field("ed-certifications", "Certifications", cert, "One per line.")], "Save", function () {
      return postContent({ education: lines(ed.value), certifications: lines(cert.value) });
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
      var key = "x" + x.id;
      return disclosure(key, x.title + (x.company ? " — " + x.company : ""), function () { return entryForm(x); });
    });
    items.push(disclosure("xnew", "Add a position", function () { return entryForm(null); }));
    return el("div", { "class": "ed-stack" }, items);
  }

  function directionEditor() {
    var select = el("select", { id: "ed-direction" }, [el("option", { value: "", text: "Not set" })].concat(S.content.options.career_direction.map(function (o) { return el("option", { value: o.value, text: o.label }); })));
    select.value = S.content.career_direction;
    return form([field("ed-direction", "Career direction", select)], "Save", function () { return postContent({ career_direction: select.value }); });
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
  function capabilityEditor() {
    var caps = S.card.capabilities;
    if (!caps.length) { return el("p", { "class": "ed-help", text: "Rithavo works these out from your background. There are none to choose yet; until then your first skills appear around your photo." }); }
    return el("div", { "class": "ed-stack" }, [el("p", { "class": "ed-help", text: "Tick the ones to show. Each saves at once." })].concat(caps.map(function (cap) {
      var input = el("input", { type: "checkbox", id: "ed-cap-" + cap.id, checked: cap.selected });
      input.addEventListener("change", function () {
        var ids = S.card.capabilities.filter(function (c) { return c.id === cap.id ? input.checked : c.selected; }).map(function (c) { return c.id; });
        saveCard({ capability_ids: ids }).then(function (ok) { if (!ok) { input.checked = !input.checked; } });
      });
      return el("label", { "class": "ed-check", for: "ed-cap-" + cap.id }, [input, cap.name]);
    })));
  }
  function photoEditor() {
    var kids = [];
    if (S.photos.length) {
      kids.push(el("div", { "class": "ed-photos", role: "radiogroup", "aria-label": "Profile photograph" }, S.photos.map(function (p, i) {
        var b = el("button", { type: "button", "class": "ed-photo", role: "radio", "aria-checked": p.selected ? "true" : "false", disabled: !p.selectable, "aria-label": "Photograph " + (i + 1) + (p.selectable ? "" : ", not confirmed") },
          [p.selectable ? el("img", { src: "/api/my-photos/" + p.id + "/image", alt: "" }) : null, el("span", { text: p.selectable ? (p.selected ? "In use" : "Use this") : "Not confirmed" })]);
        b.addEventListener("click", function () {
          api("POST", "/api/my-photo", { photo_id: p.id }).then(function (res) {
            if (res.status === 200 && res.data) { S.photos = res.data.photos; toast("Photograph selected"); reloadCard(); return; }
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
    kids.push(el("p", { "class": "ed-help", text: "You can choose among photographs you have already confirmed. Uploading a new one isn't available here yet." }));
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
  function parts() {
    var c = S.content, card = S.card;
    var chosen = card.capabilities.filter(function (x) { return x.selected; });
    function label(list, value) { var hit = list.filter(function (o) { return o.value === value; })[0]; return hit ? hit.label : ""; }
    return [
      { key: "photo", title: "Photo", summary: card.has_selected_photo ? "Your confirmed photograph" : "No photograph chosen", edit: photoEditor },
      { key: "headline", title: "Name and headline", summary: [c.name, c.headline].filter(Boolean).join(" — "), edit: headlineEditor },
      { key: "location", show: true, title: "Location", summary: c.location || "Nothing added yet", edit: textEditor("location", "Location", 120) },
      { key: "years", show: true, title: "Years of experience", summary: c.years_of_experience || "Nothing added yet", edit: textEditor("years_of_experience", "Years of experience", 12) },
      { key: "current_role", show: true, title: "Current role", summary: c.current_role || "Nothing added yet", edit: textEditor("current_role", "Current role", 160) },
      { key: "experience", show: true, title: "Experience", summary: count(c.experience.length, "position"), edit: experienceEditor },
      { key: "education", show: true, title: "Education", summary: count(c.education.length + c.certifications.length, "entry", "entries"), edit: educationEditor },
      { key: "skills", show: true, title: "Skills", summary: count(c.skills.length, "skill"), edit: listEditor("skills", "Skills", "One per line, up to " + c.max_skills + ".") },
      { key: "industries", show: true, title: "Industries", summary: c.industries.join(", ") || "Nothing added yet", edit: listEditor("industries", "Industries") },
      { key: "capabilities", show: true, title: "Capabilities", summary: chosen.length ? chosen.map(function (x) { return x.name; }).join(", ") : "None chosen", edit: capabilityEditor },
      { key: "career_direction", show: true, title: "Career direction", summary: label(c.options.career_direction, c.career_direction) || "Not set", edit: directionEditor },
      { key: "professional_intent", show: true, title: "Open to", summary: c.professional_intent.map(function (v) { return label(c.options.professional_intent, v); }).join(", ") || "Nothing chosen", edit: intentEditor }
    ];
  }
  function row(part) {
    return el("section", { "class": "card ed-row", "aria-labelledby": "ed-h-" + part.key }, [
      el("div", { "class": "ed-row__head" }, [
        el("div", { "class": "ed-row__text" }, [el("h2", { id: "ed-h-" + part.key, text: part.title }), el("p", { text: part.summary })]),
        part.show ? showSwitch(part.key, part.title) : el("span", { "class": "ed-always", text: "Always shown" })]),
      disclosure(part.key, "Edit", part.edit)
    ]);
  }
  function visibility() {
    var blocked = !S.card.can_make_discoverable;
    return el("section", { "class": "card ed-row ed-row--lead", "aria-labelledby": "ed-h-vis" }, [el("div", { "class": "ed-row__head" }, [
      el("div", { "class": "ed-row__text" }, [el("h2", { id: "ed-h-vis", text: "Show my profile to members" }),
        el("p", { text: blocked ? "This needs a confirmed profile photograph first." : "While this is off, only you can see your profile." })]),
      toggle("ed-visible", "Show my profile to signed-in members", S.card.is_discoverable, blocked, function (v) { return saveCard({ is_discoverable: v }, v ? "Members can now see your profile" : "Only you can see your profile now"); })])]);
  }
  function contactEditor() {
    var email = textInput("ed-email", S.card.contact_email, 254, "email"), phone = textInput("ed-phone", S.card.contact_phone, 32, "tel");
    var save = el("button", { type: "button", "class": "btn btn-primary", text: "Save" });
    save.addEventListener("click", function () { saveCard({ contact_email: email.value, contact_phone: phone.value }); });
    return el("div", { "class": "ed-stack" }, [field("ed-email", "Contact email", email), field("ed-phone", "Contact phone", phone),
      el("p", { "class": "ed-help", text: "Never shown on your profile. Shared only when you choose Share Card with someone who follows you back." }), el("div", {}, [save])]);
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
      disclosure("contact", "Contact details (private)", contactEditor),
      disclosure("tools", "Records for the career tools (private)", toolRecords),
      el("p", { "class": "ed-links" }, [el("a", { "class": "ph-link", href: "/profile/edit?classic=1", text: "Résumé upload and Professional DNA" }), el("a", { "class": "ph-link", href: "/c/manage?view=business", text: "Business page" })])
    ]);
    clear(root);
    [visibility()].concat(parts().map(row), [more]).forEach(function (n) { root.appendChild(n); });
    root.setAttribute("aria-busy", "false");
    window.scrollTo(0, y);
  }
  function reloadCard() { return api("GET", "/api/my-public-profile").then(function (r) { if (r.status === 200 && r.data) { S.card = r.data; redraw(); } }); }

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
    if (r[1].status !== 200 || !r[1].data) { fail(r[1].status === 404 ? 0 : r[1].status); return; }
    S.card = r[0].data; S.content = r[1].data; S.photos = (r[2].status === 200 && r[2].data && r[2].data.photos) || [];
    redraw();
  });
})();
