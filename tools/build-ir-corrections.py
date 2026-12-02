#!/usr/bin/env python3
"""Build the pattern-first Japanese IR disclosure correction casebook."""
import argparse
from collections import defaultdict
from datetime import date
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content" / "ir-corrections"
PDF_LINK = re.compile(r"https://www2\.jpx\.co\.jp/disc/[0-9A-Z]{5}/\d{18}\.pdf")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
COPY_KEYS = set("""
PAGE_TITLE DESCRIPTION BACK HEADING INTRO SEARCH SEARCH_REGION PLACEHOLDER DOCUMENTS_LABEL
ALL_DOCUMENTS RESET COUNT_FORMAT EMPTY SCOPE EXAMPLES SOURCES JA JA_CORRECTED
EN_BEFORE EN_AFTER JA_SOURCE EN_SOURCE EN_BEFORE_SOURCE EN_AFTER_SOURCE PDF_PAGE_FORMAT
""".split())


def jp_date(iso):
    value = date.fromisoformat(iso)
    return f"{value.year}年{value.month}月{value.day}日"


def version(asset):
    return sha256((ROOT / "assets" / asset).read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:10]


def source_link(source, page, label, spot, copy):
    if not PDF_LINK.fullmatch(source["url"]) or not isinstance(page, int) or page < 1:
        raise ValueError(f"Invalid PDF citation: {source['url']} page {page}")
    page_label = escape(copy["PDF_PAGE_FORMAT"].format(page=page))
    return (
        f'<li><a href="{escape(source["url"])}#page={page}">{escape(label)} {page_label}</a>'
        f'<span>{escape(source["title"])}（{jp_date(source["date"])}）</span>'
        f'<span>{escape(spot)}</span></li>'
    )


def make_case(case_id, notice, field, label, copy):
    loc = field["location"]
    jp = source_link(notice["ja"], loc["jaPage"], copy["JA_SOURCE"], loc["jaSpot"], copy)
    before_page, after_page = loc["enBeforePage"], loc["enAfterPage"]
    if before_page == after_page:
        en = source_link(notice["en"], before_page, copy["EN_SOURCE"], loc["enSpot"], copy)
    else:
        en = source_link(notice["en"], before_page, copy["EN_BEFORE_SOURCE"], loc["enSpot"], copy)
        en += source_link(notice["en"], after_page, copy["EN_AFTER_SOURCE"], loc["enSpot"], copy)
    japanese_label = copy["JA_CORRECTED"] if notice.get("jaIsCorrection") else copy["JA"]
    return f"""          <article class="rc-case" id="{escape(case_id)}" data-keywords="{escape(field.get("keywords", ""))}">
            <h4><a href="#{escape(case_id)}">{escape(label)}</a></h4>
            <dl class="rc-compare">
              <div><dt>{escape(japanese_label)}</dt><dd>{escape(field["ja"])}</dd></div>
              <div><dt>{escape(copy["EN_BEFORE"])}</dt><dd>{escape(field["before"])}</dd></div>
              <div><dt>{escape(copy["EN_AFTER"])}</dt><dd>{escape(field["after"])}</dd></div>
            </dl>
            <details class="rc-citations">
              <summary>{escape(copy["SOURCES"])}</summary>
              <ul>{jp}{en}</ul>
            </details>
          </article>"""


def make_examples(pattern, by_case, case_labels, copy):
    by_notice = defaultdict(list)
    for case_id in pattern["cases"]:
        notice, field = by_case[case_id]
        by_notice[notice["id"]].append(make_case(case_id, notice, field, case_labels[case_id], copy))
    examples = []
    for case_id in pattern["cases"]:
        notice, _ = by_case[case_id]
        batch = by_notice.pop(notice["id"], None)
        if not batch:
            continue
        opened = " open" if not examples else ""
        evidence = batch[0]
        if len(batch) > 1:
            evidence += (
                f'\n          <details class="rc-case-more"><summary>{escape(copy["EXAMPLES"])}（+{len(batch) - 1}）</summary>\n'
                + "\n".join(batch[1:])
                + "\n          </details>"
            )
        examples.append(f"""        <details class="rc-example"{opened} data-notice="{escape(notice["id"])}" data-document="{escape(notice["document"])}">
          <summary><span><strong>{escape(notice["issuer"])}（{notice["code"]}）</strong> <span>{escape(notice["label"])} · <time datetime="{notice["date"]}">{jp_date(notice["date"])}</time></span></span></summary>
{evidence}
        </details>""")
    return "\n".join(examples)


def make_pattern(pattern, by_case, case_labels, copy):
    examples = make_examples(pattern, by_case, case_labels, copy)
    return f"""    <details class="rc-pattern" id="pattern-{pattern["id"]}" data-keywords="{escape(" ".join(pattern["keywords"]))}">
      <summary>
        <span><span class="rc-pattern-title">{escape(pattern["title"])}</span><span class="rc-pattern-check">{escape(pattern["check"])}</span></span>
        <span class="rc-pattern-more">{escape(copy["EXAMPLES"])}</span>
      </summary>
      <div class="rc-examples">
{examples}
      </div>
    </details>"""


def make_groups(groups, by_case, labels, copy):
    return "\n".join(
        f'  <section class="rc-group"><h2>{escape(group["title"])}</h2>\n'
        + "\n".join(make_pattern(pattern, by_case, labels, copy) for pattern in group["patterns"])
        + "\n  </section>"
        for group in groups
    )


def options(labels):
    return "\n".join(f'            <option value="{escape(label)}">{escape(label)}</option>' for label in labels)


def validate(editorial, by_case):
    copy, groups, labels = (editorial[key] for key in ("copy", "groups", "caseLabels"))
    if copy.keys() != COPY_KEYS or any(not isinstance(value, str) or not value.strip() for value in copy.values()):
        raise ValueError("Editorial copy must contain one nonempty string for every required key.")
    if set(labels) != set(by_case) or any(not isinstance(value, str) or not value.strip() for value in labels.values()):
        raise ValueError("Editorial labels must name all and only the source cases.")
    if not groups or any(not group["title"].strip() or not group["patterns"] for group in groups):
        raise ValueError("Each editorial group needs a title and at least one pattern.")
    patterns = [pattern for group in groups for pattern in group["patterns"]]
    pattern_ids = [pattern["id"] for pattern in patterns]
    if len(set(pattern_ids)) != len(pattern_ids) or any(not SLUG.fullmatch(id_) for id_ in pattern_ids):
        raise ValueError("Pattern IDs must be unique slugs.")
    if any(not pattern["title"].strip() or not pattern["check"].strip() or not pattern["cases"] for pattern in patterns):
        raise ValueError("Each pattern needs a title, a confirmation step and at least one source case.")
    assigned = [case for pattern in patterns for case in pattern["cases"]]
    if len(set(assigned)) != len(assigned) or set(assigned) != set(by_case):
        raise ValueError("Each source case must belong to exactly one pattern.")
    if "{spots}" not in copy["COUNT_FORMAT"] or "{notices}" not in copy["COUNT_FORMAT"] or "{page}" not in copy["PDF_PAGE_FORMAT"]:
        raise ValueError("Editorial format strings must include their placeholders.")
    return copy, groups, labels


def build(editorial_path):
    data = json.loads((CONTENT / "cases.json").read_text(encoding="utf-8"))
    editorial = json.loads(editorial_path.read_text(encoding="utf-8"))
    template = (CONTENT / "page.html.in").read_text(encoding="utf-8")
    hub = (ROOT / "ir-tools" / "index.html").read_text(encoding="utf-8")
    nav_version = re.search(r"/assets/nav\.js\?v=([a-z0-9]+)", hub)[1]
    by_case = {}
    for notice in data["notices"]:
        if not notice["fields"] or notice["document"] not in data["documents"]:
            raise ValueError(f'Invalid disclosure: {notice["id"]}')
        for field in notice["fields"]:
            key = f'{notice["id"]}-{field["id"]}'
            if key in by_case or field["before"] == field["after"]:
                raise ValueError(f"Invalid correction: {key}")
            by_case[key] = (notice, field)

    copy, groups, labels = validate(editorial, by_case)
    values = {key: escape(value) for key, value in copy.items()}
    values.update({
        "TOOL_CSS": version("ir-tools.css"),
        "CSS": version("ir-corrections.css"),
        "JS": version("ir-corrections.js"),
        "NAV": nav_version,
        "DOCUMENTS": options(data["documents"]),
        "COUNT": escape(copy["COUNT_FORMAT"].format(spots=len(by_case), notices=len(data["notices"]))),
        "SCOPE": escape(copy["SCOPE"].format(start=jp_date(data["period"]["from"]), end=jp_date(data["period"]["to"]))),
        "GROUPS": make_groups(groups, by_case, labels, copy),
    })
    return re.sub(r"\{\{([A-Z_]+)\}\}", lambda match: values[match[1]], template)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the checked-in HTML matches its source")
    parser.add_argument("--editorial", type=Path, default=CONTENT / "editorial.json")
    parser.add_argument("--output", type=Path, default=ROOT / "ir-tools" / "corrections" / "index.html")
    args = parser.parse_args()
    html = build(args.editorial)
    if args.check:
        if args.output.read_text(encoding="utf-8") != html:
            raise SystemExit("IR correction casebook is out of date. Run tools/build-ir-corrections.py.")
        print("IR correction casebook matches its source.")
    else:
        args.output.write_text(html, encoding="utf-8", newline="\n")
        print(f"Built {args.output}.")
