/* ===================================================================
   jpinv.com — homepage hero behavior.

   Two jobs, and nothing else:
     1. rotate the four slides
     2. fill the live capital-policy panel from
        /compounders/feed/data/hero.json

   The slide markup is in index.html and en/index.html so that the h1 is
   real HTML. This file never writes headings.

   FAILURE IS THE DESIGN PROBLEM HERE. A live panel that renders empty
   is worse than no panel, so the markup ships with real rows already in
   it, written at build time. If the fetch fails, times out, or returns
   something unexpected, those rows stay on screen and the label says
   the date they were written instead of claiming to be live.

   Created August 3, 2026.
   =================================================================== */
(function () {
  "use strict";

  var hero = document.querySelector(".jh");
  if (!hero) return;

  var isEn = /^\/en(\/|$)/.test(location.pathname);
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- 1. Slide rotation ---------------- */

  var slides = [].slice.call(hero.querySelectorAll(".jh-slide"));
  var dotWrap = hero.querySelector(".jh-dots");

  if (slides.length > 1 && dotWrap) {
    var i = 0, timer = null, selectedManually = false;

    slides.forEach(function (s, n) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", (isEn ? "Slide " : "スライド ") + (n + 1));
      b.setAttribute("aria-current", n === 0 ? "true" : "false");
      b.addEventListener("click", function () {
        selectedManually = true;
        go(n);
        stop();
      });
      dotWrap.appendChild(b);
    });
    var dots = [].slice.call(dotWrap.children);

    function go(n) {
      slides[i].classList.remove("is-on");
      slides[i].inert = true;
      dots[i].setAttribute("aria-current", "false");
      i = (n + slides.length) % slides.length;
      slides[i].classList.add("is-on");
      slides[i].inert = false;
      dots[i].setAttribute("aria-current", "true");
    }
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function restart() {
      stop();
      if (reduce || selectedManually || document.hidden || hero.matches(":hover, :focus-within")) return;
      timer = setInterval(function () { go(i + 1); }, 7000);
    }

    restart();
    document.addEventListener("visibilitychange", restart);
    hero.addEventListener("mouseenter", stop);
    hero.addEventListener("mouseleave", restart);
    hero.addEventListener("focusin", stop);
    hero.addEventListener("focusout", function () { setTimeout(restart, 0); });
  }

  /* ---------------- 2. The live panel ---------------- */

  var rowsEl = hero.querySelector(".jh-rows");
  if (!rowsEl) return;
  var labelEl = hero.querySelector(".jh-plabel span");
  var statsEl = hero.querySelector(".jh-stats");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }
  function nf(n) { return Number(n || 0).toLocaleString("en-US"); }
  function shortDate(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? p[1] + "." + p[2] : "";
  }

  var ctrl = new AbortController();
  var giveUp = setTimeout(function () { ctrl.abort(); }, 4000);

  fetch("/compounders/feed/data/hero.json", { signal: ctrl.signal, cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      clearTimeout(giveUp);
      if (!d || !d.rows || !d.rows.length) return;   // keep what is already on screen

      rowsEl.innerHTML = d.rows.slice(0, 6).map(function (r) {
        return '<li><span class="jh-date">' + esc(shortDate(r.date)) + '</span>' +
               '<span class="jh-tag">' + esc(isEn ? r.label_en : r.label_jp) + '</span>' +
               '<span class="jh-name"><span class="jh-tick">' + esc(r.ticker) + '</span>' +
               esc(isEn ? r.name_en : r.name_jp) + '</span></li>';
      }).join("");

      if (statsEl && d.counts) {
        statsEl.innerHTML =
          stat(d.counts.last30, isEn ? "disclosures, 30 days" : "開示件数・直近30日");
      }

      if (labelEl) {
        var latest = d.rows.map(function (r) { return r.date; }).filter(function (date) {
          return /^\d{4}-\d{2}-\d{2}$/.test(date);
        }).sort().pop();
        labelEl.textContent = (isEn ? "TSE capital actions" : "東証・資本政策開示") +
          (latest ? " ／ " + latest.replace(/-/g, ".") : "");
      }
    })
    .catch(function () {
      clearTimeout(giveUp);
      /* Deliberately silent. The build-time rows stay visible, and the label
         in the markup already says when they were written, so nothing on
         screen claims to be live when it is not. */
    });

  function stat(v, label) {
    return "<span><b>" + nf(v) + "</b><span>" + esc(label) + "</span></span>";
  }

  /* ---------------- 3. News tabs ----------------
     Switches which list is visible and points 詳しく見る at the active tab's
     page.

     THIS BLOCK USED TO SAY: "No fetch: the lists are rebuilt whenever the site
     is built, and a half-day-old news row is not a failure the way an empty
     panel is."

     Both halves of that were wrong, and it froze the news section for days at a
     time. There is no site build. jpinv.com is a static repo served by GitHub
     Pages; nothing regenerates index.html on deploy. And the rows were not half
     a day old — they only ever changed when someone ran build_news_data.py by
     hand without --no-bake and committed the result, so on August 5, 2026 the
     大量保有報告 tab was showing filings from July 31.

     Meanwhile the workflow rebuilt compounders/feed/data/news.json every 30
     minutes and nothing on the site ever read it. The drift was visible inside a
     single commit: news.json carried two August 4 capital rows while the baked
     HTML beside it still showed five from August 3.

     So the news section now does exactly what the hero panel above already does,
     and for the same reason. Same failure design too: if the fetch fails, times
     out, or returns something unexpected, the baked rows stay on screen. They
     were described as a no-JavaScript fallback before there was any JavaScript
     for them to fall back from. Now that is true. */

  var newsTabs = [].slice.call(document.querySelectorAll(".nw-tabs button"));
  var newsLists = [].slice.call(document.querySelectorAll(".nw-list"));
  var newsMore = document.querySelector(".nw-more");
  function selectNewsTab(btn) {
    newsTabs.forEach(function (tab) {
      tab.setAttribute("aria-selected", String(tab === btn));
      tab.tabIndex = tab === btn ? 0 : -1;
    });
    newsLists.forEach(function (list) { list.hidden = list.dataset.list !== btn.dataset.tab; });
    if (newsMore) {
      newsMore.href = btn.dataset.more;
      newsMore.textContent = btn.dataset.moreLabel;
    }
  }
  newsTabs.forEach(function (btn, index) {
    btn.addEventListener("click", function () { selectNewsTab(btn); });
    btn.addEventListener("keydown", function (event) {
      var last = newsTabs.length - 1;
      var nextIndex = {
        ArrowLeft: (index + last) % newsTabs.length,
        ArrowRight: (index + 1) % newsTabs.length,
        Home: 0, End: last
      }[event.key];
      if (nextIndex === undefined) return;
      event.preventDefault();
      var next = newsTabs[nextIndex];
      selectNewsTab(next);
      next.focus();
    });
  });

  /* ---------------- 4. Fill the news lists from news.json ----------------
     The markup written by tools/build_news_data.py is reproduced exactly here.
     If the two ever diverge the page changes shape on load, so any edit to
     rows_html() in that script has to be made here as well. */

  if (newsLists.length) {
    var listOf = {};
    newsLists.forEach(function (l) { listOf[l.getAttribute("data-list")] = l; });

    function newsDate(iso) {
      var p = String(iso || "").split("-");
      return p.length === 3 ? p[0] + "." + p[1] + "." + p[2] : "";
    }

    function reportRow(r) {
      return '<li class="nw-report"><a href="' + esc(r.href_jp) + '" type="application/pdf">' +
             '<span class="nw-report-meta"><b>' + esc(r.label_jp) + '</b><time datetime="' + esc(r.date) +
             '">' + newsDate(r.date) + '</time></span>' +
             '<span class="nw-report-company"><strong class="nw-report-name">' + esc(r.name_jp) +
             '</strong><span class="nw-report-ticker">（' + esc(r.ticker) + '）</span></span>' +
             '<strong class="nw-report-title">' + esc(r.title) + '</strong>' +
             '<span class="nw-report-open">PDFを開く <span aria-hidden="true">↗</span></span>' +
             '</a></li>';
    }

    function capitalRow(r) {
      return sourceRow(r, '<span class="nw-date">' + newsDate(r.date) + '</span>' +
             '<span class="nw-tag">' + esc(isEn ? r.label_en : r.label_jp) + '</span>' +
             '<span class="nw-tx"><b>' + esc(r.ticker) + '</b> ' +
             esc(isEn ? r.name_en : r.name_jp) + '</span>');
    }

    function holdingRow(r) {
      var pct = (typeof r.pct === "number") ? " (" + r.pct.toFixed(2) + "%)" : "";
      var filer = (isEn ? r.filer_en : r.filer_jp) || r.filer_en || "";
      var tail = filer + " → " + r.ticker + " " +
                 (isEn ? r.issuer_en : r.issuer_jp) + pct;
      return sourceRow(r, '<span class="nw-date">' + newsDate(r.date) + '</span>' +
             '<span class="nw-tag">' + esc(isEn ? r.label_en : r.label_jp) + '</span>' +
             '<span class="nw-tx">' + esc(tail) + '</span>');
    }

    function sourceRow(r, content) {
      if (/^https?:\/\//i.test(r.source_url || "")) {
        content = '<a href="' + esc(r.source_url) + '" target="_blank" rel="noopener" title="' +
          esc((r.source_title || '原文') + '（新しいタブで開く）') + '">' + content + '</a>';
      }
      return '<li>' + content + '</li>';
    }

    var render = { reports: reportRow, capital: capitalRow, holdings: holdingRow };

    var newsCtrl = new AbortController();
    var newsGiveUp = setTimeout(function () { newsCtrl.abort(); }, 4000);

    fetch("/compounders/feed/data/news.json", { signal: newsCtrl.signal, cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        clearTimeout(newsGiveUp);
        if (!d) return;
        Object.keys(render).forEach(function (which) {
          var el = listOf[which];
          var rows = d[which];
          /* An empty list is not an update. Leaving the baked rows in place is
             better than replacing five real ones with nothing. */
          if (!el || !rows || !rows.length) return;
          el.innerHTML = rows.map(render[which]).join("");
        });
      })
      .catch(function () {
        clearTimeout(newsGiveUp);
        /* Silent on purpose, exactly as the hero panel above. The baked rows
           stay on screen and carry real dates, so nothing claims to be newer
           than it is. */
      });
  }
})();
