#!/usr/bin/env python3
"""Build the compact, source-linked IR corrections archive."""
import argparse
from datetime import date
from hashlib import sha256
from html import escape
from itertools import zip_longest
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content" / "ir-corrections"
HUB = ROOT / "ir-tools" / "index.html"
DIRECT = ROOT / "ir-tools" / "corrections" / "index.html"
PDF_LINK = re.compile(r"https://www2\.jpx\.co\.jp/disc/[0-9A-Z]{5}/\d{18}\.pdf")
PAGE_SIZE = 3


def version(asset):
    return sha256((ROOT / "assets" / asset).read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:10]


def fill(template, values):
    return re.sub(r"\{\{([A-Z_]+)\}\}", lambda match: values[match[1]], template)


def jp_date(iso):
    value = date.fromisoformat(iso)
    return f"{value.year}年{value.month}月{value.day}日"


def chars(text):
    return sum(not letter.isspace() for letter in text)


def source_link(source, page, label, spot):
    if not PDF_LINK.fullmatch(source["url"]) or type(page) is not int or page < 1:
        raise ValueError(f"Invalid PDF citation: {source['url']} page {page}")
    title = escape(f"{source['title']}（{jp_date(source['date'])}） {spot}")
    return f'<a href="{escape(source["url"])}#page={page}" title="{title}" target="_blank" rel="noopener">{label} p.{page}</a>'


def make_case(case_id, notice, field, text, text_original, group, pattern, sources):
    loc = field["location"]
    ja = source_link(notice["ja"], loc["jaPage"], "和文訂正版" if notice.get("jaIsCorrection") else "和文", loc["jaSpot"])
    before, after = loc["enBeforePage"], loc["enAfterPage"]
    links = [ja]
    if before == after:
        links.append(source_link(notice["en"], after, "英文訂正", loc["enSpot"]))
    else:
        links.append(source_link(notice["en"], before, "英文・訂正前", loc["enSpot"]))
        links.append(source_link(notice["en"], after, "英文・訂正後", loc["enSpot"]))
    keywords = " ".join([notice["document"], text_original, group, pattern["title"],
                         *pattern["keywords"], field.get("keywords", ""), field["ja"],
                         field["before"], field["after"]])
    title_id = f"{case_id}-title"
    return f'''          <article class="rc-case" id="{case_id}" aria-labelledby="{title_id}" tabindex="-1" data-keywords="{escape(keywords)}">
            <p class="rc-case-meta">{escape(notice["issuer"])} <time datetime="{escape(notice["date"])}">{jp_date(notice["date"])}</time></p>
            <h2 id="{title_id}">{escape(text["title"])}</h2>
            <p class="rc-summary">{escape(text["summary"])}</p>
            <details class="rc-evidence">
              <summary>{escape(sources)}</summary>
              <div class="rc-sources">{" ".join(links)}</div>
            </details>
          </article>'''


def build(editorial_path, hub):
    raw = json.loads((CONTENT / "cases.json").read_text(encoding="utf-8"))
    editorial = json.loads(editorial_path.read_text(encoding="utf-8"))
    copy, groups, original, edited = (editorial[key] for key in ("copy", "groups", "caseLabels", "caseCopy"))
    archive = json.loads((ROOT / "content" / "ir-tools" / "dashboard.json").read_text(encoding="utf-8"))["ja"]["archive"]
    by_case = {}
    for notice in raw["notices"]:
        if not notice["fields"] or notice["document"] not in raw["documents"]:
            raise ValueError(f"Invalid disclosure: {notice['id']}")
        for field in notice["fields"]:
            case_id = f'{notice["id"]}-{field["id"]}'
            if case_id in by_case or field["before"] == field["after"]:
                raise ValueError(f"Invalid correction: {case_id}")
            by_case[case_id] = (notice, field)
    if by_case.keys() != original.keys() or by_case.keys() != edited.keys():
        raise ValueError("Compact copy and original labels must cover every source case exactly once.")
    assigned = [case_id for group in groups for pattern in group["patterns"] for case_id in pattern["cases"]]
    if len(set(assigned)) != len(assigned) or set(assigned) != by_case.keys():
        raise ValueError("Each case must belong to exactly one detection pattern.")
    card_groups = []
    reductions = []
    for group in groups:
        cards = []
        card_groups.append(cards)
        for pattern in group["patterns"]:
            for case_id in pattern["cases"]:
                notice, field = by_case[case_id]
                text = edited[case_id]
                if text.keys() != {"title", "summary"} or not all(isinstance(value, str) and value.strip() for value in text.values()):
                    raise ValueError(f"{case_id}: missing compact title or summary")
                baseline = sum(chars(part) for part in (original[case_id], field["ja"], field["before"], field["after"]))
                current = chars(text["title"]) + chars(text["summary"])
                if 10 * current > 7 * baseline:
                    raise ValueError(f"{case_id}: {current}/{baseline} characters; reduction below 30%")
                reductions.append(1 - current / baseline)
                cards.append(make_case(case_id, notice, field, text, original[case_id], group["title"], pattern, archive["sources"]))
    ordered = [card for round_ in zip_longest(*card_groups) for card in round_ if card is not None]
    values = {
        "PAGE_TITLE": escape(archive["title"] + " | JII"),
        "DESCRIPTION": escape(copy["INTRO"]),
        "HEADING": escape(archive["title"]),
        "BACK": escape(archive["back"]),
        "SEARCH": escape(archive["search"]),
        "MORE": escape(archive["more"]),
        "EMPTY": escape(archive["empty"]),
        "PAGE_SIZE": str(PAGE_SIZE),
        "TOOL_CSS": version("ir-tools.css"),
        "CSS": version("ir-corrections.css"),
        "JS": version("ir-corrections.js"),
        "NAV": re.search(r"/assets/nav\.js\?v=([a-z0-9]+)", hub)[1],
        "CARDS": "\n".join(card if index < PAGE_SIZE else card.replace('class="rc-case"', 'class="rc-case" hidden', 1)
                           for index, card in enumerate(ordered)),
    }
    book = (CONTENT / "book.html.in").read_text(encoding="utf-8")
    standalone = fill((CONTENT / "page.html.in").read_text(encoding="utf-8"), {**values, "BOOK": fill(book, values)})
    return standalone, reductions


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the archive and every case's reduction.")
    parser.add_argument("--editorial", type=Path, default=CONTENT / "editorial.json")
    parser.add_argument("--output", type=Path, default=DIRECT)
    args = parser.parse_args()
    standalone, reductions = build(args.editorial, HUB.read_text(encoding="utf-8"))
    if args.check:
        if args.output.read_text(encoding="utf-8") != standalone:
            raise SystemExit(f"{args.output} is out of date. Run tools/build-ir-corrections.py.")
    else:
        args.output.write_text(standalone, encoding="utf-8", newline="\n")
    print(f"IR correction casebook: {len(reductions)} compact cases. Reductions {min(reductions):.1%}–{max(reductions):.1%}.")
