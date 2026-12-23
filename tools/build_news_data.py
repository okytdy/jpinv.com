#!/usr/bin/env python3
"""Build the Japanese homepage report list from the research registry."""
import argparse
import json
import os
import re

from build_research import published_reports

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "research", "homepage-reports.json")
ROWS = 5


def reports():
    keys = ("ticker", "date", "name_jp", "href_jp", "label_jp", "title")
    return [{key: report[key] for key in keys} for report in published_reports()[:ROWS]]


def esc(s):
    return (str(s or "").replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


def short(d):
    p = str(d or "").split("-")
    return p[0] + "." + p[1] + "." + p[2] if len(p) == 3 else ""


def rows_html(payload):
    rows = []
    for r in payload["reports"]:
        rows.append('<li class="nw-report"><a href="%s" type="application/pdf">'
                 '<span class="nw-report-meta"><b>%s</b><time datetime="%s">%s</time></span>'
                 '<span class="nw-report-company"><strong class="nw-report-name">%s</strong>'
                 '<span class="nw-report-ticker">（%s）</span></span>'
                 '<strong class="nw-report-title">%s</strong>'
                 '<span class="nw-report-open">PDFを開く <span aria-hidden="true">↗</span></span>'
                 '</a></li>' % (esc(r["href_jp"]), esc(r["label_jp"]), esc(r["date"]), short(r["date"]),
                                esc(r["name_jp"]), esc(r["ticker"]), esc(r["title"])))
    return "".join(rows)


def bake(payload):
    for path in ("index.html",):
        full = os.path.join(ROOT, path)
        if not os.path.exists(full):
            continue
        html = open(full, encoding="utf-8").read()
        html = re.sub(
            r"(<!--news-reports-->).*?(<!--/news-reports-->)",
            lambda m: m.group(1) + rows_html(payload) + m.group(2),
            html, count=1, flags=re.S)
        open(full, "w", encoding="utf-8", newline="").write(html)
        print("  baked into", path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-bake", action="store_true", help="Write the JSON without modifying the homepage.")
    args = parser.parse_args()
    payload = {"reports": reports()}
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    if not args.no_bake:
        bake(payload)


if __name__ == "__main__":
    main()
