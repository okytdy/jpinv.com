/* Homepage disclosure snapshot and news tabs. HTML rows remain available if data is unavailable. */
(function () {
  "use strict";

  var isEn = /^\/en(\/|$)/.test(location.pathname);

  var rowsEl = document.querySelector(".jh-rows");
  var labelEl = document.querySelector(".jh-plabel span");
  var statsEl = document.querySelector(".jh-stats");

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

  if (rowsEl) {
    refreshCapitalSnapshot();
  }

  function refreshCapitalSnapshot() {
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

  }

  function stat(v, label) {
    return "<span><b>" + nf(v) + "</b><span>" + esc(label) + "</span></span>";
  }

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
