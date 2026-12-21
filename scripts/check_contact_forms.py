from pathlib import Path
from html.parser import HTMLParser
import re

ENDPOINT = "https://formspree.io/f/mdayglyl"
ROUTES = ["\u304a\u554f\u3044\u5408\u308f\u305b", "en/contact", "\u6599\u91d1",
          "en/pricing", "\u7279\u6025\u7ffb\u8a33", "en/services/express-translation"]


class Form(HTMLParser):
    def __init__(self):
        super().__init__()
        self.open_form = False
        self.seen = self.button = self.email = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "form":
            self.open_form = values.get("action") == ENDPOINT
            if self.open_form:
                assert not self.seen
                assert values.get("method", "").lower() == "post"
                self.seen = True
        if self.open_form and tag == "button":
            self.button |= values.get("type") == "submit"
        if self.open_form and tag == "a":
            self.email |= values.get("href") == "mailto:contact@jpinv.com"

    def handle_endtag(self, tag):
        if tag == "form":
            self.open_form = False


for route in ROUTES:
    html = Path(route, "index.html").read_text(encoding="utf-8")
    form = Form()
    form.feed(html)
    assert form.seen and form.button and form.email, route
    assert "data-recaptcha-site-key" not in html, route
    assert not re.search(r"fetch\s*\(\s*form\.action", html), route

pricing = Path("assets/pricing.js").read_text(encoding="utf-8")
assert not re.search(r"addEventListener\s*\(\s*['\"]submit", pricing)
print("Six JII form routes retain a native POST and email fallback.")
