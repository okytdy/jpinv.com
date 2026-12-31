"""Build the Japanese PDF listing and the separate English research landing page."""

import datetime
import json
import re
from html import escape
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "content" / "research" / "reports.json"


def published_reports():
    reports = json.loads(REGISTRY.read_text(encoding="utf-8"))
    seen = set()
    for report in reports:
        ticker, href = report["ticker"], report["href_jp"]
        datetime.date.fromisoformat(report["date"])
        if (not re.fullmatch(r"[0-9A-Z]{4}", ticker)
                or not re.fullmatch(rf"/research/{ticker}/[a-z0-9-]+\.pdf", href)
                or href in seen or not (ROOT / href.lstrip("/")).is_file()):
            raise ValueError(f"Invalid or missing research PDF: {href}")
        seen.add(href)
    return sorted(reports, key=lambda report: (report["date"], report["ticker"]), reverse=True)


def report_card(report, index):
    title_id, pdf_id = f"report-{index}", f"pdf-{index}"
    date = datetime.date.fromisoformat(report["date"])
    display_date = f"{date.year}年{date.month}月{date.day}日"
    path = ROOT / report["href_jp"].lstrip("/")
    mb = path.stat().st_size / 1_000_000
    cover = path.with_name(path.stem + "-cover.webp")
    cover_class, cover_html = "", ""
    if cover.is_file():
        cover_class = " research-report--cover"
        cover_url = "/" + cover.relative_to(ROOT).as_posix()
        cover_html = f'\n      <img class="research-report-cover" src="{escape(cover_url)}" width="410" height="580" alt="" decoding="async">'
    return f"""    <article class="research-report{cover_class}" aria-labelledby="{title_id}">{cover_html}
      <div>
        <div class="research-meta"><strong>{escape(report["label_jp"])}</strong><span>{escape(report["market"])} · <time datetime="{date}">{display_date}</time></span></div>
        <p class="research-company">{escape(report["name_jp"])} <span>（{escape(report["ticker"])}）</span></p>
        <h2 id="{title_id}">{escape(report["title"])}</h2>
        <p class="research-subtitle">{escape(report["subtitle"])}</p>
      </div>
      <div class="research-download">
        <a class="research-button" href="{escape(report["href_jp"])}" type="application/pdf" aria-describedby="{pdf_id}">PDFを開く <span aria-hidden="true">↗</span></a>
        <span id="{pdf_id}">{report["pages"]}ページ · {mb:.1f} MB</span>
      </div>
    </article>"""


def shell(lang, route, title, description, body):
    url = f"https://jpinv.com{route}"
    nav = re.search(r'/assets/nav\.js\?v=[\w-]+', (ROOT / "index.html").read_text(encoding="utf-8")).group()
    fallback = "/en/" if lang == "ja" else "/"
    banner_css = '<link rel="stylesheet" href="/assets/page-banners.css?v=20261223a">\n' if lang == "en" else ""
    return f"""<!DOCTYPE html>
<html lang="{lang}" class="jii-cohesion">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | JII</title>
<meta name="description" content="{escape(description)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title} | JII">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{url}">
<link rel="icon" href="/favicon.svg?v=20261210" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@300..500&amp;family=Noto+Sans+JP:wght@300..600&amp;family=DM+Mono&amp;display=swap" media="print" onload="this.media='all'">
<link rel="stylesheet" href="/assets/site.css?v=20260831c">
<link rel="stylesheet" href="/assets/research-library.css?v=20261203b">
<script src="{nav}" defer></script>
<link rel="stylesheet" href="/assets/site-cohesion.css?v=20261222c">
{banner_css}</head>
<body data-jii-language-fallback="{fallback}">
<main id="main-content" tabindex="-1">
{body}
</main>
</body>
</html>
"""


def english_research():
    description = 'JII publishes research on deeply undervalued Japanese companies, focusing on changes in governance and capital allocation that can improve capital efficiency.'
    body = """<header class="research-mast"><div class="wrap page-banner-grid">
  <div><h1 class="mincho-xl">Research</h1>
<div class="research-editorial">
  <h2>Deeply undervalued Japanese companies at a turning point</h2>
  <p>We examine how changes in governance and capital allocation can help companies use capital more efficiently. Interpreting meetings between Japanese companies and overseas investors gives us insight into management's plans and the questions investors ask.</p>
  <p class="research-editorial-note">JII publishes company research for informational purposes. JII does not provide investment advice.</p>
</div></div>
  <img class="page-banner-photo" src="/assets/photos/research-banner-480.webp" srcset="/assets/photos/research-banner-480-360w.webp 360w, /assets/photos/research-banner-480.webp 480w" sizes="(max-width: 380px) calc(100vw - 32px), 340px" fetchpriority="high" width="480" height="320" alt="" decoding="async">
</div></header>
<section class="research-resources" aria-label="Substack"><div class="wrap">
  <h2 class="mincho-lg">Substack</h2>
  <ul class="research-resource-list" role="list">
    <li><a href="https://japaninterface.substack.com/" rel="noopener" target="_blank">Substack<span aria-hidden="true">↗</span></a></li>
  </ul>
</div></section>"""
    return shell("en", "/en/research/", "Research", description, body)


def build():
    articles = "\n".join(report_card(report, index) for index, report in enumerate(published_reports(), 1))
    japanese = f"""<div class="research-library"><div class="wrap">
  <header class="research-library-head">
    <h1 class="mincho-xl">企業調査レポート</h1>
    <div class="rule-accent" aria-hidden="true"></div>
    <div class="research-editorial">
      <h2>日本企業を、投資家の視点から。</h2>
      <p>事業の変化と、1株当たりの価値の拡大に着目した企業分析を行います。</p>
      <p class="research-editorial-note">当社は、情報提供を目的として企業調査レポートを公開しており、投資助言は行っていません。</p>
    </div>
  </header>
{articles}
</div></div>
<section class="research-resources" aria-label="海外投資家向けニュースレター"><div class="wrap">
  <h2 class="mincho-lg">海外投資家向けニュースレター</h2>
  <p>日本の中小型株を、英語で。</p>
  <ul class="research-resource-list" role="list">
    <li><a href="https://japaninterface.substack.com/" rel="noopener" target="_blank">Substack<span aria-hidden="true">↗</span></a></li>
  </ul>
</div></section>"""

    pages = [
        ("research/index.html", shell("ja", "/research/", "企業調査レポート",
                                     "JIIが発行する日本語の企業調査レポートをPDFでご覧いただけます。", japanese)),
        ("en/research/index.html", english_research()),
    ]
    for filename, markup in pages:
        target = ROOT / filename
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(markup, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    build()
