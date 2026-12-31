/* ===================================================================
   jpinv.com — THE navigation. One file for the whole site.

   Replaces two older systems:
     1. the <nav id="main-nav"> block that was pasted into 97 pages
     2. assets/compounders-nav.js, which drew a separate bar with its own
        brand and no route back to the main site

   Include on every page with one line, where the version is a hash of this
   file stamped by tools/bump_nav_version.py:
     <script src="/assets/nav.js?v=48f8466f8c" defer></script>

   AFTER ANY EDIT TO THIS FILE, RUN tools/bump_nav_version.py. Without it the
   browser keeps serving the copy it already cached and the site looks
   unchanged.

   To change the navigation anywhere on jpinv.com, edit the SECTIONS array
   below. Run tools/build-home-navigation.cjs to update pages with pre-rendered navigation.

   Safety: if a page still carries the old pasted <nav id="main-nav">,
   this script hides it, so a page can never show two bars during rollout.

   Created August 3, 2026.
   =================================================================== */
(function (buildNavigation) {
  if (typeof module === "object" && module.exports) {
    module.exports = function renderStaticNavigation(path, other, sectionNavigation) {
      return buildNavigation(null, { pathname: path }, null, { other, sectionNavigation });
    };
  } else {
    buildNavigation(document, location, window, null);
  }
})(function (document, location, window, staticOptions) {
  "use strict";
  var initialHeader = !staticOptions && document.querySelector("#jii-nav[data-static-nav]");
  if (!staticOptions && document.getElementById("jii-nav") && !initialHeader) return;
  if (!staticOptions && document.getElementById("jii-top")) return;

  if (!staticOptions && !document.querySelector('link[href^="/assets/site-cohesion.css"]')) {
    var theme = document.createElement("link");
    theme.rel = "stylesheet";
    theme.href = "/assets/site-cohesion.css?v=20261222c";
    document.head.appendChild(theme);
  }
  if (!staticOptions) document.documentElement.classList.add("jii-cohesion");

  /* ---------- 1. THE NAVIGATION. Edit here and nowhere else. ---------- */

  /* Japanese company reports and English research have separate entry points. */
  /* Sections with subpages open a link panel. Where a matching footer column
     exists, the panel reads its links from there. */
  var SECTIONS = [
    /* Leftmost on purpose. This is the page a cold-pitch recipient lands on,
       and it is the only one that answers "what is this company" before the
       reader has to pick a service. It carries no dropdown: it is a single
       page, and a panel would put a menu between the reader and the answer. */
    { ja: "JIIの特徴", en: "About JII", jaHref: "/%E3%81%99%E3%81%90%E3%82%8F%E3%81%8B%E3%82%8BJII/", enHref: "/en/about-jii/",
      panel: false },
    { ja: "サービス",     en: "Services", jaHref: "/%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9/", enHref: "/en/services/",
      panel: true },
    { ja: "料金",         en: "Pricing",  jaHref: "/%E6%96%99%E9%87%91/",                   enHref: "/en/pricing/",
      panel: true,
      items: [
        { ja: "料金表",       en: "Pricing",            jaHref: "/%E6%96%99%E9%87%91/",                   enHref: "/en/pricing/" },
        { ja: "特急翻訳",     en: "Express translation", jaHref: "/%E7%89%B9%E6%80%A5%E7%BF%BB%E8%A8%B3/", enHref: "/en/services/express-translation/" },
        { ja: "お問い合わせ", en: "Contact",            jaHref: "/%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B/", enHref: "/en/contact/" }
      ] },
    { ja: "会社情報",     en: "Company",  jaHref: "/%E4%BC%9A%E7%A4%BE%E6%A6%82%E8%A6%81/", enHref: "/en/company/",
      panel: true,
      items: [
        { ja: "代表メッセージ", en: "Message from the Founder", jaHref: "/%E4%BB%A3%E8%A1%A8%E3%83%A1%E3%83%83%E3%82%BB%E3%83%BC%E3%82%B8/", enHref: "/en/founder-message/" },
        { ja: "会社概要",       en: "Company Profile",          jaHref: "/%E4%BC%9A%E7%A4%BE%E6%A6%82%E8%A6%81/", enHref: "/en/company/" },
        { ja: "沿革",           en: "History",                  jaHref: "/%E6%B2%BF%E9%9D%A9/", enHref: "/en/history/" }
      ] },
    { ja: "調査レポート", jaHref: "/research/", panel: false, japaneseOnly: true },
    { en: "Research", enHref: "/en/research/", panel: true, englishOnly: true }
  ];

  /* Look a section up by its Japanese name.
     The FOOTER below used to index SECTIONS by POSITION (SECTIONS[0],
     SECTIONS[2], SECTIONS[3]). On August 4, 2026 the About JII page was inserted at
     the front of the array, which shifted every index by one and silently
     repointed all three footer columns at the wrong section heads. Nothing
     errors when that happens; the footer just renders wrong. Names do not
     shift, so the lookup is by name and it throws loudly if the name is gone.
     Do not go back to numbers. */
  function S(ja) {
    for (var i = 0; i < SECTIONS.length; i++) { if (SECTIONS[i].ja === ja) return SECTIONS[i]; }
    throw new Error("nav.js: no section named " + ja);
  }

  var CONTACT = { ja: "お問い合わせ", en: "Contact",
                  jaHref: "/%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B/", enHref: "/en/contact/" };
  var QUOTE = { ja: "納期と費用を相談する", en: "Discuss timing and cost" };

  /* The Compounders section keeps its own row of tabs, shown only inside
     /compounders/. These are the tabs the old compounders-nav.js drew. */
  var SUBTABS = [
    { k: "research", en: "Research", enHref: "/en/research/", englishOnly: true }
  ];

  /* ---------- 1b. THE FOOTER SITEMAP. Same idea: edit here only. ----------
     One column per section. The column head is the section's own landing
     page; the items under it are the pages inside that section.

     The complete index is /sitemap/. */

  var FOOTER = [
    { head: S("サービス"), items: [
        { ja: "IR翻訳", en: "IR Translation", jaHref: "/%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9/%E9%96%8B%E7%A4%BA%E7%BF%BB%E8%A8%B3/", enHref: "/en/services/disclosure-translation/" },
        { ja: "IR通訳", en: "IR Interpretation", jaHref: "/%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9/IR%E9%80%9A%E8%A8%B3/", enHref: "/en/services/ir-interpretation/" },
        { ja: "特急翻訳", en: "Express Translation", jaHref: "/%E7%89%B9%E6%80%A5%E7%BF%BB%E8%A8%B3/", enHref: "/en/services/express-translation/" },
        { ja: "英文レビュー", en: "English Disclosure Review", jaHref: "/%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9/disclosure-review/", enHref: "/en/services/disclosure-review/", mobileMenu: true }
      ] },
    { head: { ja: "料金・ご相談", en: "Pricing and Inquiries" }, items: [
        { ja: "料金表", en: "Pricing", jaHref: "/%E6%96%99%E9%87%91/", enHref: "/en/pricing/" },
        { ja: "お問い合わせ", en: "Contact", jaHref: "/%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B/", enHref: "/en/contact/" },
        { ja: "継続翻訳・IR相談", en: "Ongoing Translation and IR Consultation", jaHref: "/%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9/%E7%B6%99%E7%B6%9AIR%E6%94%AF%E6%8F%B4/", enHref: "/en/services/ongoing-ir-support/" },
        { ja: "品質管理と機密保持", en: "Quality Control and Confidentiality", jaHref: "/%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9/AI%E3%81%A8%E6%A9%9F%E5%AF%86%E4%BF%9D%E6%8C%81/", enHref: "/en/services/ai-confidentiality/" }
      ] },
    { head: { ja: "会社情報・調査", en: "Company and Research" }, items: [
        { ja: "沿革", en: "History", jaHref: "/%E6%B2%BF%E9%9D%A9/", enHref: "/en/history/" },
        { ja: "会社概要", en: "Company Profile", jaHref: "/%E4%BC%9A%E7%A4%BE%E6%A6%82%E8%A6%81/", enHref: "/en/company/" },
        { ja: "代表メッセージ", en: "Message from the Founder", jaHref: "/%E4%BB%A3%E8%A1%A8%E3%83%A1%E3%83%83%E3%82%BB%E3%83%BC%E3%82%B8/", enHref: "/en/founder-message/" },
        { ja: "企業調査レポート", en: "Company Research", jaHref: "/research/", enHref: "/en/research/" }
      ] },
  /* IR-TOOLS-FOOTER-START */
    { head: { ja: "海外IRツール集", en: "IR Tools", jaHref: "/ir-tools/", enHref: "/en/ir-tools/" }, items: [
        { ja: "決算短信の英訳", en: "Earnings Release Translation (Japanese interface)", jaHref: "https://tools.jpinv.com/ir-english-check/?source=website-ja-home&mode=translate", enHref: "https://tools.jpinv.com/ir-english-check/?mode=translate" },
        { ja: "和文・英文の照合", en: "Japanese–English Comparison", jaHref: "https://tools.jpinv.com/ir-english-check/bilingual-check/", enHref: "https://tools.jpinv.com/ir-english-check/en/bilingual-check/" },
        { ja: "決算説明資料の英訳", en: "Earnings Presentation Translation", jaHref: "https://tools.jpinv.com/ir-english-check/presentation/", enHref: "https://tools.jpinv.com/ir-english-check/en/presentation/" },
        { ja: "海外投資家面談の想定Q&A", en: "Investor Meeting Q&A", jaHref: "https://tools.jpinv.com/ir-english-check/investor-qa/", enHref: "https://tools.jpinv.com/ir-english-check/en/investor-qa/" },
        { ja: "対訳用語集の作成", en: "Bilingual Glossary", jaHref: "/ir-tools/glossary/", enHref: "/en/ir-tools/glossary/" },
        { ja: "英文開示の修正", en: "English Disclosure Revision (Japanese interface)", jaHref: "https://tools.jpinv.com/ir-english-check/?source=website-ja-home&mode=edit", enHref: "https://tools.jpinv.com/ir-english-check/?mode=edit" }
      ] }
  /* IR-TOOLS-FOOTER-END */
  ];

  var FOOTER_LINKS = [
    { ja: "プライバシーポリシー", en: "Privacy policy", jaHref: "/privacy/", enHref: "/en/privacy/" },
    { ja: "よくある質問", en: "FAQ", jaHref: "/faq/", enHref: "/en/faq/" },
    { ja: "サイトマップ",         en: "Sitemap",        jaHref: "/sitemap/", enHref: "/en/sitemap/" }
  ];

  var LEGAL_JA = "© Japan Investor Interface Co., Ltd.｜代表取締役 屋山テディ｜大阪府大阪市北区梅田1丁目2番2号 大阪駅前第2ビル 12-12";
  var LEGAL_EN = "© Japan Investor Interface Co., Ltd.｜Representative Director Teddy Okuyama｜Osaka Ekimae Dai-2 Bldg. 12-12, 1-2-2 Umeda, Kita-ku, Osaka";

  /* ---------- 2. Where are we? ---------- */

  var path = location.pathname;
  var isEn = /^\/en(\/|$)/.test(path);
  SECTIONS = SECTIONS.filter(function (item) { return (!item.englishOnly || isEn) && (!item.japaneseOnly || !isEn); });
  SUBTABS = SUBTABS.filter(function (item) { return (!item.englishOnly || isEn) && (!item.japaneseOnly || !isEn); });
  FOOTER = FOOTER.filter(function (column) {
    return (!column.englishOnly || isEn) && (!column.japaneseOnly || !isEn);
  });
  FOOTER.forEach(function (column) {
    column.items = column.items.filter(function (item) { return (!item.englishOnly || isEn) && (!item.japaneseOnly || !isEn); });
  });
  var inCompounders = /^\/(en\/)?compounders(\/|$)/.test(path);
  var homeHref = isEn ? "/en/" : "/";

  function label(o) { return isEn ? o.en : o.ja; }
  function href(o) { return isEn ? o.enHref : o.jaHref; }

  /* The other language's version of THIS page.
     Every page that has one declares it in <link rel="alternate" hreflang>.
     Pages without one fall back to the other language's home page. */
  function counterpart() {
    var want = isEn ? "ja" : "en";
    var el = document.querySelector('link[rel="alternate"][hreflang="' + want + '"]');
    if (el && el.getAttribute("href")) {
      try { return new URL(el.getAttribute("href"), location.origin).pathname; }
      catch (e) { /* fall through */ }
    }
    /* A noindex page (404, the availability page) has no counterpart to
       construct, so send the reader to the other language's home page. */
    if (document.querySelector('meta[name="robots"][content*="noindex"]')) {
      return isEn ? "/" : "/en/";
    }
    /* Use the page's language fallback when it has no translated counterpart. */
    var fallback = document.body.getAttribute("data-jii-language-fallback");
    if (fallback && fallback.charAt(0) === "/") return fallback;
    if (isEn) { return path.replace(/^\/en/, "") || "/"; }
    return "/en" + path;
  }

  function isActive(p) {
    if (!p || p === "/" || p === "/en/") return false;
    return path === p || path.indexOf(p) === 0 ||
           decodeURIComponent(path).indexOf(decodeURIComponent(p)) === 0;
  }

  /* ---------- 3. Styles. Self-contained, so this works on pages that
       load site.css and on pages that load only profile.css. ---------- */

  var NAV_H = 64, SUB_H = 46;

  var navCss = [
    /* Japanese normally permits a line break between almost any two
       characters. That is appropriate for body copy, but it can split a
       heading in the middle of a word (リクエス / ト, for example).
       `auto-phrase` asks the browser to use natural bunsetsu boundaries.
       Section 6c supplies a word-level fallback for browsers that do not yet
       implement it. English keeps its normal wrapping rules. */
    "html[lang='ja'] :where(h1,h2,h3,h4,h5,h6){word-break:auto-phrase;line-break:strict;}",
    ".jii-no-break-word{white-space:nowrap;}",
    "#jii-nav{position:fixed;top:0;left:0;right:0;z-index:1000;background:rgba(255,255,255,.97);",
    "backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--rule,#d6dee8);}",
    "#jii-nav .jn-bar{width:min(1180px,calc(100% - 2 * clamp(16px,3.4vw,44px)));margin-inline:auto;height:" + NAV_H + "px;display:flex;align-items:center;gap:clamp(8px,1.7vw,22px);}",
    "#jii-nav a{text-decoration:none;color:inherit;}",
    "#jii-nav .jn-logo{flex:0 1 auto;min-width:0;display:flex;align-items:center;}",
    "#jii-nav .jn-logo .jn-wordmark{display:block;height:auto;width:min(390px,31vw);}",
    "#jii-nav:lang(en) .jn-logo .jn-wordmark{width:min(306px,27vw);}",
    "#jii-nav .jn-logo-compact{display:none;}",
    /* Links sit against the right group, not centered. Centering leaves a
       gap on both sides of them; Nikkato has one gap, after the logo. */
    /* `align-self:stretch` + `align-items:stretch` make the <ul> and every <li>
       inside it exactly as tall as the 64px bar. That is what closes the gap
       described at .jn-pw below: the bottom edge of the hover target lands on
       the top edge of the panel, with nothing in between. Do not change either
       one back to `center` — the label stays vertically centered because each
       <li> is itself a centering flex box. */
    "#jii-nav .jn-links{flex:0 0 auto;align-self:stretch;display:flex;align-items:stretch;gap:clamp(12px,1.8vw,26px);list-style:none;padding:0;margin:0 0 0 auto;}",
    /* `> li > a`, not a bare `a`. A bare descendant selector also matched every
       link INSIDE the dropdown panel, since the panel lives in the <li>, and it
       was putting the bar's 8px vertical padding on the panel's photo tile. */
    /* `line-height:20px` is here to hold the label exactly where it was.
       Making the <li> a flex box, two rules below, turns this anchor from an
       inline box into a block one, and a block box counts its line-height and
       its 8px padding toward its own height where an inline box did not. Left
       alone the label drifted about a pixel up and the gold underline a pixel
       down. 20px is the height the line box had before, so nothing moves. */
    "#jii-nav .jn-links > li > a{font-family:var(--sans,'Noto Sans JP',system-ui,sans-serif);font-size:var(--jii-control,.875rem);letter-spacing:.05em;",
    "line-height:20px;color:var(--text,#1f2937);padding:8px 0;border-bottom:2px solid transparent;white-space:nowrap;transition:color .15s,border-color .15s;}",
    "#jii-nav .jn-links > li > a:hover{color:var(--ink,#1a2a4a);}",
    "#jii-nav .jn-links > li > a.jn-on{color:var(--ink,#1a2a4a);border-bottom-color:var(--accent,#9a7838);font-weight:500;}",
    "#jii-nav .jn-right{display:flex;align-items:stretch;flex:0 0 auto;height:100%;}",
    "#jii-nav .jn-lang{font-family:var(--mono,'DM Mono',monospace);font-size:var(--jii-meta,.8125rem);letter-spacing:.06em;color:var(--text-dim,#5f6875);",
    "display:flex;align-items:center;gap:7px;padding:0 14px 0 0;}",
    "#jii-nav .jn-lang a:hover{color:var(--ink,#1a2a4a);}",
    "#jii-nav .jn-lang .jn-cur{color:var(--ink,#1a2a4a);font-weight:600;}",
    "#jii-nav .jn-cta{font-family:var(--sans,'Noto Sans JP',system-ui,sans-serif);font-size:var(--jii-action,.9375rem);letter-spacing:.02em;",
    "background:#172842;color:#fff;display:flex;align-items:center;align-self:center;min-height:44px;padding:0 13px;border:1px solid transparent;white-space:nowrap;}",
    "#jii-nav .jn-cta-short{display:none;}",
    "#jii-nav .jn-cta:hover{background:#304466;}",
    "#jii-nav .jn-burger{display:none;background:none;border:none;cursor:pointer;padding:8px;margin-left:auto;margin-right:22px;}",
    "#jii-nav .jn-burger span{display:block;width:22px;height:1.5px;background:var(--ink,#1a2a4a);margin:5px 0;transition:transform .2s,opacity .2s;}",
    /* section sub-tabs */
    "#jii-nav .jn-sub{border-top:1px solid var(--rule,#d6dee8);background:var(--bg-soft,#fafbfc);}",
    "#jii-nav .jn-sub-in{height:" + SUB_H + "px;padding:0 40px;display:flex;align-items:center;gap:26px;overflow-x:auto;}",
    "#jii-nav .jn-sub a{font-family:var(--sans,'Noto Sans JP',system-ui,sans-serif);font-size:12.5px;color:var(--text-mid,#4a5566);",
    "padding:5px 0;border-bottom:2px solid transparent;white-space:nowrap;}",
    "#jii-nav .jn-sub a:hover{color:var(--ink,#1a2a4a);}",
    "#jii-nav .jn-sub a.jn-on{color:var(--ink,#1a2a4a);border-bottom-color:var(--accent,#9a7838);font-weight:500;}",
    /* mobile */
    "#jii-nav .jn-menu{display:none;flex-direction:column;background:#fff;border-top:1px solid var(--rule,#d6dee8);padding:8px 0 18px;",
    "box-shadow:0 14px 28px rgba(15,31,58,.08);max-height:calc(100vh - " + NAV_H + "px);overflow-y:auto;}",
    "#jii-nav .jn-menu.jn-open{display:flex;}",
    "#jii-nav .jn-menu a{font-family:var(--sans,'Noto Sans JP',system-ui,sans-serif);font-size:var(--jii-control,.875rem);color:var(--ink,#1a2a4a);padding:14px 40px;}",
    "#jii-nav .jn-menu .jn-menu-sub{font-size:var(--jii-control,.875rem);color:var(--text-mid,#4a5566);padding-left:58px;}",
    "#jii-nav .jn-menu .jn-menu-rule{border-top:1px solid var(--rule,#d6dee8);margin:8px 40px;}",
    "#jii-nav .jn-menu a.jn-cta{align-self:stretch;margin:12px 40px 0;justify-content:center;padding:10px 12px;color:#fff;}",
    "@media(max-width:1000px){#jii-nav .jn-links{display:none;}#jii-nav .jn-burger{display:block;}",
    "#jii-nav .jn-right{margin-left:auto;order:2;}#jii-nav .jn-burger{order:3;margin-left:0;}",
    "#jii-nav .jn-lang{padding:0 4px 0 0;}}",
    /* The full Japanese legal name makes the wordmark about 347px wide.
       Collapse the Japanese menu sooner so the brand, links, and right-side
       controls keep at least 30px of breathing room instead of overlapping. */
    "@media(max-width:1205px){html[lang='ja'] #jii-nav .jn-links{display:none;}",
    "html[lang='ja'] #jii-nav .jn-burger{display:block;}html[lang='ja'] #jii-nav .jn-right{margin-left:auto;order:2;}",
    "html[lang='ja'] #jii-nav .jn-burger{order:3;margin-left:0;}html[lang='ja'] #jii-nav .jn-lang{padding:0 4px 0 0;}}",
    "@media(min-width:1001px){html[lang='en'] #jii-nav .jn-menu{display:none!important;}}",
    "@media(min-width:1206px){html[lang='ja'] #jii-nav .jn-menu{display:none!important;}}",
    "@media(max-width:760px){#jii-nav .jn-sub-in{height:auto;min-height:" + SUB_H + "px;padding:6px 12px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px 4px;overflow:visible;}#jii-nav .jn-sub a{min-width:0;padding:5px 0;text-align:center;white-space:normal;font-size:12px;line-height:1.35;}#jii-nav .jn-burger{margin-right:0;}}",
    "@media(max-width:680px){#jii-nav .jn-logo{flex:1 1 0;}#jii-nav .jn-logo .jn-wordmark{display:none;}#jii-nav .jn-logo-compact{display:flex;align-items:center;gap:5px;min-width:0;}",
    "#jii-nav .jn-logo .jn-logo-sm{display:block;width:21px;height:21px;flex:none;}#jii-nav .jn-logo-name{font:400 .75rem/1.25 var(--serif,'Yu Mincho',serif);color:#1a2a4a;word-break:keep-all;overflow-wrap:anywhere;}",
    "#jii-nav .jn-right .jn-lang{display:none;}#jii-nav .jn-right .jn-cta{font-size:var(--jii-control,.875rem);letter-spacing:0;padding-inline:8px;}#jii-nav .jn-burger{padding-inline:6px;}#jii-nav .jn-cta-long{display:none;}#jii-nav .jn-cta-short{display:inline;}}",
    "@media(max-width:420px){html[lang='ja'] .jp-keep{display:inline;white-space:normal;}}",
    /* A full-width link panel keeps the links reachable from the tab. */
    /* `position:static` on purpose, so the panel below measures itself against
       #jii-nav and spans the full width of the window rather than the width of
       one label. `display:flex;align-items:center` makes the <li> fill the whole
       height of the bar while keeping its label centered — see .jn-links above. */
    "#jii-nav .jn-links > li{position:static;display:flex;align-items:center;}",
    /* WHY `top:64px` AND NOT `top:100%` — the bug fixed on August 4, 2026.
       The panel is only on screen while the CSS `:hover` on the <li> is true,
       and it vanishes the instant that stops being true. So every pixel between
       the bottom of the <li> and the top of the panel is a trap: the reader
       moves the mouse down toward a menu item, crosses that strip, the hover
       ends, and the panel closes before the click lands.

       Two separate faults put a strip there.

       First, the <li> used to be only as tall as its own text — about 25px,
       floating in the middle of a 64px bar — so roughly 19px of bar underneath
       the label belonged to no <li> at all. That is fixed above, by stretching
       the <li> to the full height of the bar.

       Second, `top:100%` measured 100% of #jii-nav, and #jii-nav is not just the
       bar. On every /compounders/ page it also contains the 46px row of section
       tabs, which pushed the panel down to y=110 and opened a 46px strip even
       once the <li> was full height. A fixed 64px is the bottom of the bar on
       every page, with or without that second row, so the panel now hangs
       directly off the bar and simply covers the tabs while it is open.

       Both numbers now come from the same NAV_H constant, so they cannot drift
       apart. If you ever change the height of the bar, change NAV_H and nothing
       else. */
    "#jii-nav .jn-pw{position:absolute;top:" + NAV_H + "px;left:0;right:0;z-index:1;display:none;",
    "background:#fff;border-top:1px solid var(--rule,#d6dee8);box-shadow:0 22px 44px rgba(15,31,58,.10);}",
    /* Two ways a panel can be open. `.jn-open` is a class that section 6b puts
       on the <li> for the mouse, and `:focus-within` covers a reader moving
       through the bar with the Tab key.

       There used to be a third, `li:hover`, and it is deliberately gone. Plain
       `:hover` is instantaneous and cannot be held or delayed, which is the
       whole difficulty section 6b exists to solve; leaving it in would have
       overridden the timing there and reopened the bug. Nothing is lost by
       removing it, because this entire bar is drawn by this script — a reader
       with JavaScript switched off has no navigation to fall back to, so there
       is no CSS-only case left to protect. */
    "@media(min-width:1001px){",
    "#jii-nav .jn-links > li:focus-within .jn-pw,",
    "#jii-nav .jn-links > li.jn-open .jn-pw{display:block;}",
    "}",
    "#jii-nav .jn-pin{width:min(1180px,calc(100% - 2 * clamp(16px,3.4vw,44px)));margin-inline:auto;padding:20px 0 24px;}",
    "#jii-nav .jn-panel-head{display:inline-block;padding:0 0 9px;color:#172842;font-size:14px;font-weight:600;}",
    "#jii-nav .jn-panel-head:is(:hover,:focus-visible){text-decoration:underline;text-underline-offset:.2em;}",
    "#jii-nav .jn-pcols{display:grid;grid-template-columns:1fr 1fr;gap:0 44px;align-content:start;}",
    "#jii-nav .jn-pcols a{display:block;font-family:var(--sans,'Noto Sans JP',system-ui,sans-serif);",
    "font-size:var(--jii-control,.875rem);color:var(--text,#1f2937);padding:11px 2px;border-bottom:1px solid var(--rule,#d6dee8);",
    "transition:color .15s;position:relative;}",
    "#jii-nav .jn-pcols a::after{content:'→';position:absolute;right:4px;color:var(--accent,#9a7838);",
    "opacity:0;transition:opacity .15s;}",
    "#jii-nav .jn-pcols a:hover{color:var(--ink,#1a2a4a);}",
    "#jii-nav .jn-pcols a:hover::after{opacity:1;}",
  ].join("");

  var nativeMenuCss = [
    "#jii-nav .jn-native-menu{display:none;order:3;}",
    "#jii-nav .jn-native-menu summary{margin:0;list-style:none;min-width:44px;min-height:44px;}",
    "#jii-nav .jn-native-menu summary::-webkit-details-marker{display:none;}",
    "#jii-nav .jn-native-menu[open] .jn-menu{display:flex;position:absolute;top:" + NAV_H + "px;inset-inline:0;}",
    "@media(max-width:1000px){#jii-nav .jn-native-menu{display:block;}}",
    "@media(max-width:1205px){html[lang='ja'] #jii-nav .jn-native-menu{display:block;}}",
    "@media(prefers-reduced-motion:reduce){#jii-nav *{transition:none!important;}}"
  ].join("");

  var footerCss = [
    /* footer sitemap */
    /* flex rules because Compounder profile pages set body{display:flex} to
       center their column — without these the footer rendered as a
       column beside the report instead of below it (seen August 3, 2026). */
    "body{flex-wrap:wrap;}",
    "#jii-foot{background:#f6f7f8;color:#4a5566;border-top:1px solid #dce1e7;font-family:var(--sans,'Noto Sans JP',system-ui,sans-serif);",
    "font-size:13px;line-height:1.8;margin-top:0;padding:0;flex:0 0 100%;width:100%;min-width:100%;}",
    "#jii-foot a{color:#4a5566;text-decoration:none;}",
    "#jii-foot a:hover{color:var(--ink,#1a2a4a);text-decoration:underline;}",
    "#jii-foot .jf-in{max-width:1100px;margin:0 auto;padding:34px 48px 22px;}",
    "#jii-foot .jf-cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:32px;}",
    "#jii-foot .jf-head{display:block;color:var(--ink,#1a2a4a);font-size:var(--jii-control,.875rem);font-weight:500;letter-spacing:.05em;",
    "padding-bottom:8px;margin:0 0 8px;border-bottom:1px solid #dce1e7;}",
    "#jii-foot ul{list-style:none;margin:0;padding:0;}",
    "#jii-foot li{margin-bottom:7px;font-size:var(--jii-control,.875rem);line-height:1.6;}",
    "#jii-foot .jf-mark{margin-top:22px;padding-top:17px;border-top:1px solid #dce1e7;",
    "display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:18px;}",
    "#jii-foot .jf-mark img{height:26px;width:auto;display:block;}",
    "#jii-foot .jf-policy{display:flex;gap:22px;flex-wrap:wrap;font-size:var(--jii-control,.875rem);}",
    "#jii-foot .jf-legal{margin-top:12px;font-family:var(--mono,'DM Mono',monospace);font-size:var(--jii-legal,.75rem);",
    "letter-spacing:.035em;color:#5f6875;line-height:1.65;}",
    /* Floating top control. The text link remains available as an aria-label,
       while the visible control is the same quiet circular gesture on every
       background and in both languages. */
    "#jii-top{position:fixed;right:clamp(16px,2.7vw,40px);bottom:clamp(16px,2.7vw,32px);z-index:95;",
    "width:48px;height:48px;border:1px solid rgba(255,255,255,.34);border-radius:50%;padding:0;",
    "background:var(--ink-mid,#172641);box-shadow:0 7px 20px rgba(15,31,58,.22);cursor:pointer;",
    "opacity:0;visibility:hidden;pointer-events:none;transform:translateY(10px);",
    "transition:opacity .2s,transform .2s,visibility .2s,background .2s;}",
    "#jii-top::before{content:'';position:absolute;left:50%;top:52%;width:9px;height:9px;",
    "border-left:1.5px solid #fff;border-top:1.5px solid #fff;transform:translate(-50%,-30%) rotate(45deg);}",
    "#jii-top.jt-visible{opacity:1;visibility:visible;pointer-events:auto;transform:translateY(0);}",
    "#jii-top:hover{background:#263b60;}",
    "#jii-top:focus-visible{outline:3px solid rgba(154,120,56,.55);outline-offset:3px;}",
    "@media(max-width:860px){#jii-foot .jf-cols{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px;}}",
    "@media(max-width:520px){#jii-foot .jf-cols{gap:15px 18px;}#jii-foot .jf-in{padding:24px 20px 20px;}",
    "#jii-foot .jf-mark{flex-direction:column;align-items:flex-start;}}",
    /* retire the old systems wherever they still exist on the page */
    "nav#main-nav,nav.mobile-menu,#cmpnav{display:none!important;}",
    "footer:has(.footer-row){display:none!important;}",
    "footer .footer-row,footer .footer-bottom{display:none!important;}",
    "@media(prefers-reduced-motion:reduce){#jii-nav *,#jii-contact *,#jii-top{transition:none!important;}}"
  ].join("");

  /* Compounder profile pages carry their own logo and breadcrumb inside the
     masthead. The bar above now provides the route home, so those stay
     hidden to avoid two logos stacked on top of each other. */
  if (inCompounders) {
    navCss += ".hero-brand,.crumb,.masthead-inner .brand-home-link{display:none!important;}";
  }

  if (!staticOptions) {
    var style = document.createElement("style");
    style.textContent = (initialHeader ? "" : navCss) + footerCss;
    document.head.appendChild(style);
  }

  /* ---------- 4. Build it ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }

  var other = staticOptions ? staticOptions.other : counterpart();
  var sectionNavigation = staticOptions ? staticOptions.sectionNavigation : document.body.classList.contains("front-single");
  var topSections = sectionNavigation ? [
    { ja: "サービス", en: "Services", jaHref: "#services", enHref: "#services" },
    { ja: "料金表", en: "Pricing", jaHref: "#rates", enHref: "#rates" },
    { ja: "IRツール", en: "IR tools", jaHref: "#free-tools", enHref: "#free-tools" },
    { ja: "調査レポート", en: "Research", jaHref: "#news", enHref: "#news" },
    { ja: "会社情報", en: "Company", jaHref: "#company", enHref: "#company" }
  ] : SECTIONS;
  var topContact = sectionNavigation ? "#contact" : href(CONTACT);
  var linksHtml = "", menuHtml = "";

  function panelFor(section) {
    /* The list: the section's own `items` if it declares them, otherwise
       the FOOTER column with the same head — so dropdown, footer and
       sitemap read from one source wherever they overlap. */
    var items = section.items || null;
    if (!items) {
      for (var f = 0; f < FOOTER.length; f++) {
        if (FOOTER[f].head === section) items = FOOTER[f].items;
      }
    }
    if (!items) return "";
    items = items.filter(function (item) { return !item.englishOnly || isEn; });
    var links = "";
    for (var g = 0; g < items.length; g++) {
      links += '<a href="' + esc(href(items[g])) + '">' + esc(label(items[g])) + '</a>';
    }
    return '<div class="jn-pw"><div class="jn-pin">' +
      '<a class="jn-panel-head" href="' + esc(href(section)) + '">' + esc(label(section)) + ' <span aria-hidden="true">→</span></a>' +
      '<div class="jn-pcols">' + links + '</div>' +
    '</div></div>';
  }

  for (var i = 0; i < topSections.length; i++) {
    var s = topSections[i], h = href(s), on = isActive(h);
    linksHtml += '<li><a href="' + esc(h) + '"' + (on ? ' class="jn-on" aria-current="page"' : '') + '>' + esc(label(s)) + '</a>' +
                 (s.panel ? panelFor(s) : '') + '</li>';
    menuHtml += '<a href="' + esc(h) + '">' + esc(label(s)) + '</a>';
    var mobileColumn = FOOTER.find(function (column) { return column.head === s; });
    if (isEn && s.en === "Research") {
      menuHtml += '<a class="jn-menu-sub" href="https://japaninterface.substack.com/">Substack</a>';
    }
    if (mobileColumn) {
      mobileColumn.items.forEach(function (item) {
        if (s.en === "Research" || item.mobileMenu) {
          menuHtml += '<a class="jn-menu-sub" href="' + esc(href(item)) + '">' + esc(label(item)) + '</a>';
        }
      });
    }
  }

  if (!isEn && inCompounders) {
    for (var j = 0; j < SUBTABS.length; j++) {
      var t = SUBTABS[j];
      menuHtml += '<a class="jn-menu-sub" href="' + esc(t.path ? (isEn ? "/en" : "") + t.path : href(t)) + '">' + esc(isEn ? t.en : t.ja) + '</a>';
    }
  }

  menuHtml += '<div class="jn-menu-rule"></div>';

  menuHtml += '<a href="' + esc(other) + '" lang="' + (isEn ? "ja" : "en") + '">' + (isEn ? "日本語" : "English") + '</a>';
  menuHtml += '<a class="jn-cta" href="' + esc(topContact) + '">' + esc(label(CONTACT)) + '</a>';

  var subHtml = "";
  if (inCompounders) {
    var P = isEn ? "/en" : "";
    subHtml += '<div class="jn-sub"><div class="jn-sub-in">';
    subHtml += '<a href="' + P + '/compounders/"' + (path.replace(/\/$/, "") === (P + "/compounders").replace(/\/$/, "") ? ' class="jn-on"' : '') + '>' +
               esc(isEn ? "Overview" : "概要") + '</a>';
    for (var k = 0; k < SUBTABS.length; k++) {
      var tb = SUBTABS[k], hp = tb.path ? P + tb.path : href(tb);
      var act = path.indexOf(hp) === 0 ||
                (tb.k === "profiles" && /\/compounders\/[0-9A-Za-z]{3,5}\//.test(path));
      subHtml += '<a href="' + esc(hp) + '"' + (act ? ' class="jn-on" aria-current="page"' : '') + '>' + esc(isEn ? tb.en : tb.ja) + '</a>';
    }
    subHtml += '</div></div>';
  }

  var menuLabel = isEn ? "Menu" : "メニュー";
  var menuContent = '<div class="jn-menu" id="jii-nav-menu" role="navigation" aria-label="' +
    (isEn ? "Mobile navigation" : "モバイルナビゲーション") + '">' + menuHtml + '</div>';
  var menuIcon = '<span></span><span></span><span></span>';
  var menuControl = staticOptions
    ? '<details class="jn-native-menu"><summary class="jn-burger" aria-label="' + menuLabel + '">' +
      menuIcon + '</summary>' + menuContent + '</details>'
    : '<button class="jn-burger" aria-label="' + menuLabel + '" aria-expanded="false" aria-controls="jii-nav-menu">' +
      menuIcon + '</button>';

  var html =
    '<div class="jn-bar">' +
      '<a class="jn-logo" href="' + (sectionNavigation ? '#home' : homeHref) + '" aria-label="' + (isEn ? "JII home" : "JII トップページへ") + '">' +
        '<img class="jn-wordmark" src="' + (isEn ? "/assets/logo-jii-wordmark.svg" : "/assets/logo-jii-wordmark-ja.svg") + '" alt="' +
          (isEn ? "Japan Investor Interface" : "株式会社ジャパン・インベスター・インターフェース") + '" width="' +
          (isEn ? "328" : "434") + '" height="40" decoding="async" fetchpriority="high">' +
        '<span class="jn-logo-compact" aria-hidden="true"><img class="jn-logo-sm" src="/assets/logo-jii-monogram.svg" alt="" width="21" height="21" decoding="async">' +
          '<span class="jn-logo-name">' + (isEn ? "Japan Investor<wbr> Interface" : "株式会社ジャパン・<wbr>インベスター・<wbr>インターフェース") + '</span></span>' +
      '</a>' +
      '<ul class="jn-links" role="list">' + linksHtml + '</ul>' +
      '<div class="jn-right">' +
        '<span class="jn-lang" aria-label="' + (isEn ? "Language switcher" : "言語切替") + '">' +
          '<a' + (!isEn ? ' class="jn-cur" aria-current="page"' : '') + ' href="' + esc(isEn ? other : path) + '" lang="ja">JP</a>' +
          '<span aria-hidden="true">·</span>' +
          '<a' + (isEn ? ' class="jn-cur" aria-current="page"' : '') + ' href="' + esc(isEn ? path : other) + '" lang="en">EN</a>' +
        '</span>' +
        '<a class="jn-cta" href="' + esc(topContact) + '">' + '<span class="jn-cta-long">' + esc(label(QUOTE)) + '</span><span class="jn-cta-short">' + esc(label(CONTACT)) + '</span></a>' +
      '</div>' +
      menuControl +
    '</div>' + subHtml + (staticOptions ? "" : menuContent);

  var navLabel = isEn ? "Main navigation" : "メインナビゲーション";
  if (staticOptions) {
    return {
      css: navCss + nativeMenuCss,
      html: '<header id="jii-nav" data-static-nav role="navigation" aria-label="' + navLabel + '">' + html + '</header>'
    };
  }

  var nav = initialHeader || document.createElement("header");
  if (!initialHeader) {
    nav.id = "jii-nav";
    nav.setAttribute("role", "navigation");
    nav.setAttribute("aria-label", navLabel);
    nav.innerHTML = html;
    document.body.insertBefore(nav, document.body.firstChild);
  }

  if (sectionNavigation) {
    var topLinks = Array.from(nav.querySelectorAll(".jn-links a, .jn-menu a, .jn-right .jn-cta")).filter(function (link) { return link.hash && link.getAttribute("href")[0] === "#"; });
    var destinations = topSections.map(function (entry) { return document.querySelector(href(entry)); }).concat(document.querySelector("#contact"));
    var frameQueued = false;
    function updateCurrentSection() {
      frameQueued = false;
      var border = nav.getBoundingClientRect().height + 44;
      var activeId = "";
      destinations.forEach(function (target) {
        if (target && target.getBoundingClientRect().top <= border) activeId = "#" + target.id;
      });
      topLinks.forEach(function (link) {
        var active = link.hash === activeId;
        link.classList.toggle("jn-on", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }
    function updateOnFrame() {
      if (frameQueued) return;
      frameQueued = true;
      window.requestAnimationFrame(updateCurrentSection);
    }
    window.addEventListener("scroll", updateOnFrame, {passive:true});
    window.addEventListener("resize", updateOnFrame);
    updateOnFrame();
  }

  /* ---------- 4b. The footer sitemap ---------- */

  var colsHtml = "";
  for (var c1 = 0; c1 < FOOTER.length; c1++) {
    var col = FOOTER[c1], itemsHtml = "";
    for (var c2 = 0; c2 < col.items.length; c2++) {
      itemsHtml += '<li><a href="' + esc(href(col.items[c2])) + '">' + esc(label(col.items[c2])) + '</a></li>';
    }
    var headLabel = esc(label(col.head)), headHref = href(col.head);
    var headHtml = headHref
      ? '<a class="jf-head" href="' + esc(headHref) + '">' + headLabel + '</a>'
      : '<h2 class="jf-head">' + headLabel + '</h2>';
    colsHtml += '<div>' + headHtml + (itemsHtml ? '<ul>' + itemsHtml + '</ul>' : '') + '</div>';
  }

  var footerLinksHtml = "";
  for (var c3 = 0; c3 < FOOTER_LINKS.length; c3++) {
    if (FOOTER_LINKS[c3].japaneseOnly && isEn) continue;
    footerLinksHtml += '<a href="' + esc(href(FOOTER_LINKS[c3])) + '">' + esc(label(FOOTER_LINKS[c3])) + '</a>';
  }

  var foot = document.getElementById("jii-foot") || document.createElement("footer");
  foot.id = "jii-foot";
  foot.innerHTML =
    '<div class="jf-in">' +
      '<div class="jf-cols">' + colsHtml + '</div>' +
      '<div class="jf-mark">' +
        '<a href="' + homeHref + '" aria-label="' + (isEn ? "JII home" : "JII トップページへ") + '">' +
          '<img src="/assets/logo-jii-wordmark.svg" alt="Japan Investor Interface Co., Ltd." width="328" height="40" loading="lazy" decoding="async">' +
        '</a>' +
        '<div class="jf-policy">' + footerLinksHtml + '</div>' +
      '</div>' +
      '<div class="jf-legal">' + (isEn ? LEGAL_EN : LEGAL_JA) + '</div>' +
    '</div>';
  /* Do not append the shared contact strip when the page already supplies a
     contextual CTA or an inquiry form. One clear conversion endpoint is
     enough; the shared strip is only a fallback for pages without one. */
  var onContact = path.replace(/\/$/, "") === href(CONTACT).replace(/\/$/, "");
  // The IR tools collection already offers a self-service action.
  var inIrTools = /^\/(?:en\/)?ir-tools(?:\/|$)/.test(path);
  var hasPageContact = document.querySelector(
    "#inquiry-form, #urgent-form, .cta-band, .cta-box, .contact-band"
  );
  if (!onContact && !hasPageContact && !inIrTools && !/^\/(en\/)?research\/$/.test(path) &&
      !document.body.hasAttribute("data-withdrawn-report")) {
    var contactStrip = document.createElement("section");
    contactStrip.id = "jii-contact";
    contactStrip.setAttribute("aria-labelledby", "jii-contact-title");
    contactStrip.innerHTML =
      '<div class="jfc-in"><div class="jfc-copy">' +
      '<h2 id="jii-contact-title">' + (isEn ? "Inquiries and quotes" : "ご相談・お見積もり") + '</h2>' +
          '<p>' + (isEn
          ? "You can contact us before confirming your documents or deadlines. We can sign an NDA before you share documents, if needed."
          : "資料や納期が未定でもご相談いただけます。必要に応じて、資料の共有前にNDAを締結します。") + '</p>' +
        '</div><a class="jfc-btn" href="' + esc(href(CONTACT)) + '">' +
        (isEn ? "Go to contact form" : "お問い合わせフォームへ") + '</a></div>';
    document.body.appendChild(contactStrip);
  }

  document.body.appendChild(foot);

  var topButton = document.createElement("button");
  topButton.id = "jii-top";
  topButton.type = "button";
  topButton.setAttribute("aria-label", isEn ? "Back to top" : "ページ上部へ戻る");
  topButton.setAttribute("title", isEn ? "Back to top" : "ページ上部へ戻る");
  document.body.appendChild(topButton);

  function syncTopButton() {
    topButton.classList.toggle("jt-visible", window.scrollY > Math.max(320, window.innerHeight * 0.5));
  }
  topButton.addEventListener("click", function () {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });
  window.addEventListener("scroll", syncTopButton, { passive: true });
  syncTopButton();

  /* ---------- 5. Reserve space ----------
     Pages that load site.css already leave room for the 64px main bar.
     Other pages need the complete fixed header added here. Measure the live
     header instead of assuming SUB_H: on phones the six Compounder tabs wrap
     to two rows and are taller than the desktop 46px constant. */
  var hasSiteCss = !!document.querySelector('link[href*="site.css"]');
  function reserveNavigationSpace() {
    var renderedHeight = Math.ceil(nav.getBoundingClientRect().height);
    if (!hasSiteCss) {
      document.body.style.paddingTop = renderedHeight + "px";
    } else if (inCompounders) {
      document.body.style.paddingTop = Math.max(0, renderedHeight - NAV_H) + "px";
    }
  }
  reserveNavigationSpace();
  window.requestAnimationFrame(reserveNavigationSpace);
  window.addEventListener("resize", reserveNavigationSpace, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(reserveNavigationSpace);
  }

  /* ---------- 6. Behavior ---------- */

  var burger = nav.querySelector(".jn-burger");
  var menu = nav.querySelector("#jii-nav-menu");

  var nativeMenu = nav.querySelector(".jn-native-menu");

  function setOpen(open) {
    if (nativeMenu) {
      nativeMenu.open = open;
    } else {
      menu.classList.toggle("jn-open", open);
      burger.setAttribute("aria-expanded", String(open));
    }
  }
  function toggleMenu() {
    setOpen(nativeMenu ? !nativeMenu.open : !menu.classList.contains("jn-open"));
  }
  if (!nativeMenu) burger.addEventListener("click", toggleMenu);
  document.addEventListener("click", function (e) {
    if (!nav.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var restoreFocus = menu.contains(document.activeElement);
    setOpen(false);
    if (restoreFocus) burger.focus();
  });
  /* Close on a link tap. Navigation closes it anyway, but a same-page
     anchor would otherwise leave the panel covering what it jumped to. */
  menu.addEventListener("click", function (e) {
    if (e.target.closest("a")) setOpen(false);
  });

  /* ---------- 6a. Phrase-safe Japanese headings ----------

     Chrome/Edge and current WebKit understand `word-break:auto-phrase`, which
     produces the best Japanese line breaks. Older engines ignore that value.
     For those engines, protect the words inside headings with small inline
     spans so a line can move before or after リクエスト, ガバナンス, etc., but
     never through the word itself.

     Intl.Segmenter occasionally splits one katakana loanword into several
     short pieces (ガバ / ナン / ス). Adjacent short katakana pieces are merged
     again before spans are written. Long compounds retain the larger word
     boundaries so they do not become a single unbreakable line. */
  function protectJapaneseHeadingWords() {
    if (isEn || !window.Intl || !Intl.Segmenter) return;
    if (window.CSS && CSS.supports && CSS.supports("word-break", "auto-phrase")) return;

    var segmenter = new Intl.Segmenter("ja", { granularity: "word" });
    var headings = document.querySelectorAll("h1,h2,h3,h4,h5,h6");
    var katakana = /^[\u30A0-\u30FF\u31F0-\u31FF\uFF65-\uFF9F]+$/;

    function appendWord(fragment, value) {
      var span = document.createElement("span");
      span.className = "jii-no-break-word";
      span.textContent = value;
      fragment.appendChild(span);
    }

    function appendKatakanaRun(fragment, pieces) {
      var shortRun = "";
      for (var i = 0; i < pieces.length; i++) {
        var value = pieces[i];
        if (value.length <= 3) {
          shortRun += value;
        } else {
          if (shortRun) { appendWord(fragment, shortRun); shortRun = ""; }
          appendWord(fragment, value);
        }
      }
      if (shortRun) appendWord(fragment, shortRun);
    }

    for (var h = 0; h < headings.length; h++) {
      var walker = document.createTreeWalker(headings[h], NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);

      for (var n = 0; n < nodes.length; n++) {
        var node = nodes[n];
        if (!node.nodeValue || !node.nodeValue.trim()) continue;
        if (node.parentElement && node.parentElement.closest(".jii-no-break-word,svg,script,style")) continue;

        var segments = Array.from(segmenter.segment(node.nodeValue));
        var fragment = document.createDocumentFragment();
        for (var s = 0; s < segments.length;) {
          var part = segments[s];
          if (part.isWordLike && katakana.test(part.segment)) {
            var run = [];
            while (s < segments.length && segments[s].isWordLike && katakana.test(segments[s].segment)) {
              run.push(segments[s].segment);
              s++;
            }
            appendKatakanaRun(fragment, run);
          } else {
            if (part.isWordLike) appendWord(fragment, part.segment);
            else fragment.appendChild(document.createTextNode(part.segment));
            s++;
          }
        }
        node.parentNode.replaceChild(fragment, node);
      }
    }
  }
  protectJapaneseHeadingWords();

  /* ---------- 6b. Keeping a dropdown panel open ----------

     The CSS above can open a panel on its own, and on the straight path down
     from a tab into the panel it is enough. It is not enough on the path a hand
     actually takes.

     The reason is that the row of tabs is not one solid strip. There is a 44px
     space between one tab and the next, and that space belongs to no tab at
     all. A reader who hovers 会社情報 near the right of the bar and heads for
     代表メッセージ, which sits at the far left of the panel, does not travel down
     and then left in two straight moves. The hand cuts the corner. On the way
     the pointer clips one of those 44px spaces, every `:hover` in the bar goes
     false at once, and the panel is gone before the click arrives — the same
     symptom as the vertical gap fixed above, from a different hole.

     So the panel does not close the moment the pointer leaves. Leaving starts a
     180ms timer, and coming back anywhere inside the bar or the panel cancels
     it. A clipped corner is over in a few milliseconds, so the panel never
     notices. A reader who has genuinely left sees it close, slightly late,
     which nobody reads as a fault.

     Note what the pointerover handler does when the pointer is over a space
     between two tabs: `closest("li")` finds nothing, and the handler returns
     without touching anything. The open panel simply stays open. That is the
     whole repair for the gaps.

     Touch is excluded. A tap fires pointerover with no matching pointerout, so
     a touch-opened panel would stay on screen until the next tap somewhere
     else. Phones get the burger menu instead, and it is separate from this. */

  var links = nav.querySelector(".jn-links");
  var openLi = null;            /* the <li> whose panel is on screen, or null */
  var closeTimer = null;        /* pending "close what is open"               */
  var switchTimer = null;       /* pending "swap to a different tab"          */
  var pendingLi = null;         /* which tab that pending swap is aimed at.
                                   A separate variable because setTimeout gives
                                   back a plain number in a browser, so there is
                                   nothing on the timer to hang this on. */

  function cancelClose() { if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; } }
  function cancelSwitch() { if (switchTimer) { clearTimeout(switchTimer); switchTimer = null; } pendingLi = null; }

  function showPanel(li) {
    cancelClose(); cancelSwitch();
    if (openLi && openLi !== li) openLi.classList.remove("jn-open");
    openLi = li;
    li.classList.add("jn-open");
  }
  function hidePanel() {
    cancelClose(); cancelSwitch();
    if (openLi) { openLi.classList.remove("jn-open"); openLi = null; }
  }
  function hidePanelSoon() {
    cancelClose(); cancelSwitch();
    closeTimer = setTimeout(hidePanel, 180);
  }

  /* Opening the first panel is instant. Swapping to a DIFFERENT tab while one
     is already open waits 140ms, and here is why.

     Look at where things are on a 1440px window. The 会社情報 tab occupies
     x=964 to x=1023. Its first menu item sits at about x=115, roughly 850px to
     the left. Nobody travels that distance as two straight lines. The hand
     leaves the tab heading down and to the left at once, and on the way through
     the bar it passes over 料金 and サービス. Swapping on contact would hand the
     reader サービス's menu when they were already halfway to a 代表メッセージ link
     they could see.

     A pass costs a few tens of milliseconds. Deliberately choosing another tab
     means resting on it. 140ms tells those two apart, and is short enough that
     a deliberate move still feels immediate. */
  function showPanelSoon(li) {
    if (openLi === li) { cancelClose(); cancelSwitch(); return; }
    if (!openLi) { showPanel(li); return; }
    cancelClose();
    if (pendingLi === li) return;
    cancelSwitch();
    pendingLi = li;
    switchTimer = setTimeout(function () { switchTimer = null; pendingLi = null; showPanel(li); }, 140);
  }

  links.addEventListener("pointerover", function (e) {
    if (e.pointerType === "touch") return;
    var li = e.target.closest ? e.target.closest("li") : null;
    /* Nothing under the pointer, which happens in the 44px space between two
       tabs. Leave whatever is open alone — that is the repair for the gaps. */
    if (!li || !links.contains(li)) return;
    if (li.querySelector(".jn-pw")) showPanelSoon(li);
    else hidePanelSoon();   /* JIIの特徴 has no panel of its own */
  });
  /* pointerleave counts the panel as inside, because the panel is a descendant
     of the <li>. Moving from the tab down into the panel therefore does not
     fire this at all. It fires when the reader leaves the navigation. */
  links.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "touch") return;
    hidePanelSoon();
  });
  /* A click inside the panel is followed by a page load, but a link to the
     page you are already on does not reload, and the panel would sit there. */
  links.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest(".jn-pw")) hidePanel();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hidePanel();
  });

  /* Older pages call toggleMenu() from inline onclick handlers. Keep the
     name alive so those never throw after the old markup is removed. */
  if (typeof window.toggleMenu !== "function") {
    window.toggleMenu = toggleMenu;
  }

  window.addEventListener("scroll", function () {
    nav.style.boxShadow = window.scrollY > 40 ? "0 1px 14px rgba(15,31,58,.07)" : "none";
  }, { passive: true });
});
