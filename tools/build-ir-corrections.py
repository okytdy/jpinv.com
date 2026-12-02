#!/usr/bin/env python3
"""Build the compact, source-linked casebook on the IR tools hub and its direct route."""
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
START = "<!-- JII-IR-CASEBOOK-START -->"
END = "<!-- JII-IR-CASEBOOK-END -->"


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


def make_case(case_id, notice, field, text, text_original, group, pattern):
    loc = field["location"]
    ja = source_link(notice["ja"], loc["jaPage"], "和文訂正版" if notice.get("jaIsCorrection") else "和文", loc["jaSpot"])
    before, after = loc["enBeforePage"], loc["enAfterPage"]
    links = [ja]
    if before == after:
        links.append(source_link(notice["en"], after, "英文訂正", loc["enSpot"]))
    else:
        links.append(source_link(notice["en"], before, "英文・訂正前", loc["enSpot"]))
        links.append(source_link(notice["en"], after, "英文・訂正後", loc["enSpot"]))
    keywords = " ".join([text_original, group, pattern["title"], *pattern["keywords"], field.get("keywords", ""), field["ja"], field["before"], field["after"]])
    title_id = f"{case_id}-title"
    return f'''          <article class="rc-case" id="{case_id}" aria-labelledby="{title_id}" data-notice="{escape(notice['id'])}" data-document="{escape(notice['document'])}" data-category="{escape(group)}" data-keywords="{escape(keywords)}">
            <p class="rc-case-meta">{escape(notice["issuer"])} <span>{escape(jp_date(notice["date"]))}</span></p>
            <h3 id="{title_id}"><a href="#{case_id}">{escape(text["title"])}</a></h3>
            <p class="rc-summary">{escape(text["summary"])}</p>
            <div class="rc-sources" aria-label="出典">{" ".join(links)}</div>
          </article>'''


def options(labels):
    return "\n".join(f'              <option value="{escape(label)}">{escape(label)}</option>' for label in labels)


def build(editorial_path, hub):
    raw = json.loads((CONTENT / "cases.json").read_text(encoding="utf-8"))
    editorial = json.loads(editorial_path.read_text(encoding="utf-8"))
    copy, groups, original, edited = (editorial[key] for key in ("copy", "groups", "caseLabels", "caseCopy"))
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
    checks = []
    reductions = []
    for group in groups:
        cards = []
        card_groups.append(cards)
        for pattern in group["patterns"]:
            checks.append(f'          <li id="pattern-{escape(pattern["id"])}"><strong>{escape(pattern["title"])}</strong> {escape(pattern["check"])}</li>')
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
                cards.append(make_case(case_id, notice, field, text, original[case_id], group["title"], pattern))
    start, end = (jp_date(raw["period"][key]) for key in ("from", "to"))
    values = {
        "PAGE_TITLE": escape(copy["HEADING"] + " | JII"),
        "DESCRIPTION": escape(copy["INTRO"]),
        "HEADING": escape(copy["HEADING"]),
        "BACK": escape(copy["BACK"]),
        "INTRO": escape(copy["INTRO"]),
        "TOOL_CSS": version("ir-tools.css"),
        "CSS": version("ir-corrections.css"),
        "JS": version("ir-corrections.js"),
        "NAV": re.search(r"/assets/nav\.js\?v=([a-z0-9]+)", hub)[1],
        "COUNT": escape(copy["COUNT_FORMAT"].format(spots=len(by_case), notices=len(raw["notices"]))),
        "COUNT_FORMAT": escape(copy["COUNT_FORMAT"]),
        "SCOPE": escape(copy["SCOPE"].format(start=start, end=end)),
        "CATEGORIES": options(group["title"] for group in groups),
        "DOCUMENTS": options(raw["documents"]),
        "CARDS": "\n".join(card for round_ in zip_longest(*card_groups) for card in round_ if card is not None),
        "CHECKS": "\n".join(checks),
    }
    book = (CONTENT / "book.html.in").read_text(encoding="utf-8")
    standalone_book = fill(book, {**values, "LEVEL": "1", "BACK_LINK": f'      <a class="rc-parent" href="/ir-tools/">{values["BACK"]}</a>'})
    standalone = fill((CONTENT / "page.html.in").read_text(encoding="utf-8"), {**values, "BOOK": standalone_book})
    inline_book = fill(book, {**values, "LEVEL": "2", "BACK_LINK": ""})
    updated_hub, matches = re.subn(
        re.escape(START) + r"[\s\S]*?" + re.escape(END),
        lambda _: f'{START}\n{inline_book}\n    {END}', hub,
    )
    if matches != 1:
        raise ValueError("Expected exactly one casebook section on the IR tools hub.")
    versions = {
        "ir-tools.css": values["TOOL_CSS"],
        "ir-corrections.css": values["CSS"],
        "ir-corrections.js": values["JS"],
    }
    updated_hub = re.sub(r'(assets/(ir-tools\.css|ir-corrections\.css|ir-corrections\.js)\?v=)[a-z0-9]+',
                         lambda match: match[1] + versions[match[2]], updated_hub)
    return standalone, updated_hub, reductions


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify both published versions and every case's reduction.")
    parser.add_argument("--editorial", type=Path, default=CONTENT / "editorial.json")
    parser.add_argument("--output", type=Path, default=DIRECT)
    args = parser.parse_args()
    standalone, hub, reductions = build(args.editorial, HUB.read_text(encoding="utf-8"))
    outputs = [(args.output, standalone)]
    if args.output == DIRECT:
        outputs.append((HUB, hub))
    for destination, html in outputs:
        if args.check:
            if destination.read_text(encoding="utf-8") != html:
                raise SystemExit(f"{destination.relative_to(ROOT)} is out of date. Run tools/build-ir-corrections.py.")
        else:
            destination.write_text(html, encoding="utf-8", newline="\n")
    print(f"IR correction casebook: {len(reductions)} compact cases. Reductions {min(reductions):.1%}–{max(reductions):.1%}.")
