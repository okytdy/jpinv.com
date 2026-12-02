#!/usr/bin/env python3
"""Build the static Japanese IR disclosure correction casebook."""
from datetime import date
from hashlib import sha256
from html import escape
import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content" / "ir-corrections"
PDF_LINK = re.compile(r"https://www2\.jpx\.co\.jp/disc/[0-9A-Z]{5}/\d{18}\.pdf")


def jp_date(iso):
    value = date.fromisoformat(iso)
    return f"{value.year}年{value.month}月{value.day}日"


def version(asset):
    return sha256((ROOT / "assets" / asset).read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:10]


def source_link(source, page, label, spot):
    if not PDF_LINK.fullmatch(source["url"]) or not isinstance(page, int) or page < 1:
        raise ValueError(f"Invalid PDF citation: {source['url']} page {page}")
    return (
        f'<li><a href="{escape(source["url"])}#page={page}">{label} · PDF {page}ページ目</a>'
        f'<span class="rc-source-title">{escape(source["title"])}（{jp_date(source["date"])}）</span>'
        f'<span class="rc-source-spot">{escape(spot)}</span></li>'
    )


def make_card(notice, field, index):
    case_id = f'{notice["id"]}-{field["id"]}'
    loc = field["location"]
    jp = source_link(notice["ja"], loc["jaPage"], "和文出典", loc["jaSpot"])
    before_page, after_page = loc["enBeforePage"], loc["enAfterPage"]
    if before_page == after_page:
        en = source_link(notice["en"], before_page, "英文訂正・訂正前後", loc["enSpot"])
    else:
        en = source_link(notice["en"], before_page, "英文訂正・訂正前", loc["enSpot"])
        en += "\n          " + source_link(notice["en"], after_page, "英文訂正・訂正後", loc["enSpot"])
    note = notice.get("note") if index == 0 else None
    note_html = f'\n        <p class="rc-note">{escape(note)}</p>' if note else ""
    return f"""      <article class="rc-card" id="{case_id}" data-notice="{notice["id"]}" data-category="{escape(field["category"])}" data-document="{escape(notice["document"])}" data-keywords="{escape(field.get("keywords", ""))}">
        <h2><a href="#{case_id}">{escape(field["label"])}</a></h2>
        <p class="rc-card-meta"><span>{escape(notice["issuer"])}（{notice["code"]}）</span><span>{escape(notice["label"])}</span><time datetime="{notice["date"]}">{jp_date(notice["date"])}</time><span class="rc-category">{escape(field["category"])}</span></p>
        <dl class="rc-compare">
          <div><dt>{"和文資料（訂正後）" if notice.get("jaIsCorrection") else "和文原本"}</dt><dd>{escape(field["ja"])}</dd></div>
          <div><dt>訂正前の英文</dt><dd>{escape(field["before"])}</dd></div>
          <div><dt>訂正後の英文</dt><dd>{escape(field["after"])}</dd></div>
        </dl>
        <p class="rc-check"><strong>公表前の確認ポイント</strong>　{escape(field["check"])}</p>{note_html}
        <ul class="rc-sources" aria-label="出典">
          {jp}
          {en}
        </ul>
      </article>"""


def options(labels):
    return "\n".join(f'            <option value="{escape(label)}">{escape(label)}</option>' for label in labels)


def build():
    data = json.loads((CONTENT / "cases.json").read_text(encoding="utf-8"))
    template = (CONTENT / "page.html.in").read_text(encoding="utf-8")
    hub = (ROOT / "ir-tools" / "index.html").read_text(encoding="utf-8")
    nav_version = re.search(r"/assets/nav\.js\?v=([a-z0-9]+)", hub)[1]
    cards, ids = [], set()
    for notice in data["notices"]:
        if not notice["fields"] or notice["document"] not in data["documents"]:
            raise ValueError(f'Invalid disclosure: {notice["id"]}')
        for i, field in enumerate(notice["fields"]):
            key = (notice["id"], field["id"])
            if key in ids or field["category"] not in data["categories"] or field["before"] == field["after"]:
                raise ValueError(f"Invalid correction: {key}")
            ids.add(key)
            cards.append(make_card(notice, field, i))

    values = {
        "TOOL_CSS": version("ir-tools.css"),
        "CSS": version("ir-corrections.css"),
        "JS": version("ir-corrections.js"),
        "NAV": nav_version,
        "CATEGORIES": options(data["categories"]),
        "DOCUMENTS": options(data["documents"]),
        "FIELDS": str(len(cards)),
        "NOTICES": str(len(data["notices"])),
        "FROM": jp_date(data["period"]["from"]),
        "TO": jp_date(data["period"]["to"]),
        "CARDS": "\n".join(cards),
    }
    return re.sub(r"\{\{([A-Z_]+)\}\}", lambda match: values[match[1]], template)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the checked-in HTML matches its source")
    args = parser.parse_args()
    output = ROOT / "ir-tools" / "corrections" / "index.html"
    html = build()
    if args.check:
        if output.read_text(encoding="utf-8") != html:
            raise SystemExit("IR correction casebook is out of date. Run tools/build-ir-corrections.py.")
        print("IR correction casebook matches its source.")
    else:
        output.write_text(html, encoding="utf-8", newline="\n")
        print("Built ir-tools/corrections/index.html.")
