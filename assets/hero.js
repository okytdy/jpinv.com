/* Refresh the Japanese homepage report list while retaining its baked fallback. */
(function () {
  "use strict";
  var reports = document.querySelector("[data-home-reports]");
  if (!reports) return;

  function escapeText(value) {
    return String(value ?? "").replace(/[&<>"]/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char];
    });
  }

  function reportRow(report) {
    var date = escapeText(report.date);
    return '<li class="nw-report"><a href="' + escapeText(report.href_jp) + '" type="application/pdf">' +
      '<span class="nw-report-meta"><b>' + escapeText(report.label_jp) + '</b><time datetime="' + date + '">' +
      date.replace(/-/g, ".") + '</time></span>' +
      '<span class="nw-report-company"><strong class="nw-report-name">' + escapeText(report.name_jp) +
      '</strong><span class="nw-report-ticker">（' + escapeText(report.ticker) + '）</span></span>' +
      '<strong class="nw-report-title">' + escapeText(report.title) + '</strong>' +
      '<span class="nw-report-open">PDFを開く <span aria-hidden="true">↗</span></span></a></li>';
  }

  var controller = new AbortController();
  var timeout = setTimeout(function () { controller.abort(); }, 4000);

  fetch("/compounders/feed/data/news.json", { signal: controller.signal, cache: "no-cache" })
    .then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then(function (data) {
      if (!Array.isArray(data?.reports) || !data.reports.length) return;
      var rows = data.reports.filter(function (report) {
        return /^\/research\/[A-Z0-9]{4}\/[a-z0-9-]+\.pdf$/.test(report?.href_jp) &&
          /^\d{4}-\d{2}-\d{2}$/.test(report?.date);
      });
      if (!rows.length) return;
      var html = rows.map(reportRow).join("");
      var next = document.createElement("template");
      next.innerHTML = html;
      var currentRows = Array.from(reports.children);
      var nextRows = Array.from(next.content.children);
      if (currentRows.length === nextRows.length && currentRows.every(function (row, index) {
        return row.isEqualNode(nextRows[index]);
      })) return;
      reports.replaceChildren(next.content);
    })
    .catch(function () { /* Keep the published rows on a data error. */ })
    .finally(function () { clearTimeout(timeout); });
})();
