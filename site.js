/* Three small jobs.
   1) Shows the phone call-to-action bar only once the hero buttons scroll away.
   2) Renders metrics.json into each [data-test] panel. With no script, from file://, or before a
      test is published, the panel keeps its static text (the finished numbers, kept the same as metrics.json).
   3) On a phone, shows the compare table's first three rows and a See all button. */
(function () {
  "use strict";
  var bar = document.querySelector(".mobile-cta"), cta = document.querySelector(".cta-row, .page-hero");
  if (bar && cta && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js-cta");
    new IntersectionObserver(function (e) { bar.classList.toggle("show", !e[0].isIntersecting && e[0].boundingClientRect.top < 0); }).observe(cta);
  }

  // the compare table on a phone: three rows, then "See all" (the stacked table ran about 3,000 px)
  var cmp = document.querySelector(".cmp-wrap");
  if (cmp) {
    var n = cmp.querySelectorAll("tbody tr").length;
    if (n > 3) {
      var more = document.createElement("button");
      more.type = "button"; more.className = "btn cmp-all"; more.textContent = "See all " + n + " rows";
      more.setAttribute("aria-expanded", "false");
      more.onclick = function () { cmp.classList.remove("cmp-short"); more.setAttribute("aria-expanded", "true"); more.remove(); };
      cmp.classList.add("cmp-short"); cmp.appendChild(more);
    }
  }

  var panels = document.querySelectorAll("[data-test]");
  if (!panels.length || !window.fetch) return;
  fetch("metrics.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (m) {
      var tests = m.tests || {};
      for (var i = 0; i < panels.length; i++) {
        var t = tests[panels[i].getAttribute("data-test")];
        if (t) render(panels[i], t);
      }
      var rh = tests.rehearsal, jt = document.querySelector("[data-metrics-jobs]");
      if (jt && rh && live(rh) && rh.jobs && rh.jobs.length) renderJobs(jt, rh.jobs);
    })
    .catch(function () { /* file:// or offline: the pending text stays */ });

  function live(t) { return t.status === "published" && t.publish_ok === true; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function isNum(v) { return typeof v === "number" && isFinite(v); }
  function fmt(v, unit) {
    if (unit === "percent") return (Math.round(v * 10) / 10) + "%";
    if (unit === "usd") return "$" + Math.round(v).toLocaleString("en-US");
    if (unit === "cents") return v + "¢";
    return String(v);
  }
  function part(box, name) { return box.querySelector('[data-m="' + name + '"]'); }

  function render(box, t) {
    if (t.title) part(box, "title").textContent = t.title;
    if (t.subtitle) part(box, "sub").textContent = t.subtitle;
    var st = part(box, "status");
    if (t.status === "withdrawn") { st.textContent = "Withdrawn"; return; }
    if (!live(t)) { if (t.status_text) st.textContent = t.status_text; return; }
    st.textContent = "Published" + (t.updated ? " " + t.updated : "");
    st.classList.add("ok");

    var rows = part(box, "rows");
    rows.textContent = "";
    if (t.headline) { var h = el("li", "headline"); h.appendChild(el("span", "lbl", t.headline)); rows.appendChild(h); }
    (t.metrics || []).forEach(function (x) {
      var ok = x.status === "published" && isNum(x.value);
      var li = el("li"), lbl = el("span", "lbl", x.label || x.id);
      if (x.note) lbl.appendChild(el("small", null, x.note));
      li.appendChild(lbl);
      var share = isNum(x.of) && x.of > 0 && x.unit !== "percent" && x.show_pct !== false ? " (" + fmt(Math.round(x.value / x.of * 1000) / 10, "percent") + ")" : "";
      li.appendChild(el("span", ok ? "val" : "val pending", ok ? fmt(x.value, x.unit) + (isNum(x.of) ? " of " + x.of : "") + share : "Pending"));
      rows.appendChild(li);
    });

    var foot = part(box, "foot");
    foot.textContent = "";
    if (t.basis) foot.appendChild(el("p", null, t.basis));
    if (isNum(t.test_set_uses) && t.test_set_uses > 1) foot.appendChild(el("p", null, "This held-back set has been run " + t.test_set_uses + " times, so it is partly a practice set."));
    (t.caveats || []).forEach(function (c) { foot.appendChild(el("p", null, c)); });
    var links = el("p"), a = el("a", null, "Raw numbers file"); a.href = "metrics.json"; links.appendChild(a);
    if (t.report_url) { links.appendChild(document.createTextNode(" | ")); var b = el("a", null, "The full test page"); b.href = t.report_url; links.appendChild(b); }
    foot.appendChild(links);
  }

  function renderJobs(holder, jobs) {
    var body = holder.querySelector("tbody");
    body.textContent = "";
    jobs.forEach(function (j) {
      var tr = el("tr");
      [j.id || "", j.type || "",
       isNum(j.owner_total) ? fmt(j.owner_total, "usd") : "",
       isNum(j.at_todays_prices) ? fmt(j.at_todays_prices, "usd") : "",
       (j.drafts || []).map(function (d) { return isNum(d) ? fmt(d, "usd") : "failed"; }).join(", "),
       (j.off_by_pct || []).map(function (d) { return isNum(d) ? (d > 0 ? "+" : "") + fmt(d, "percent") : ""; }).join(", "),
       (j.lines_missed || []).join(", ") || "none",
       j.notes_ref || ""
      ].forEach(function (c, i) { tr.appendChild(el("td", i >= 2 && i <= 5 ? "num" : null, c)); });
      body.appendChild(tr);
    });
    var cap = document.querySelector("[data-jobs-state]");
    if (cap) cap.textContent = "Rows from the setup rehearsal, a simulated owner, one per held-back job.";
  }
})();
