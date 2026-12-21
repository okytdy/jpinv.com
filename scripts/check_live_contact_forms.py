"""Read-only production check: never send a form submission."""
import json
import time
from urllib.parse import quote
from urllib.request import Request, urlopen

from check_contact_forms import Form, ROUTES


def read(url):
    request = Request(url, headers={"User-Agent": "JII contact availability check"})
    with urlopen(request, timeout=12) as response:
        if response.status != 200:
            raise ValueError(f"HTTP {response.status}")
        return response.read().decode("utf-8")


def page(url):
    html = read(url)
    form = Form()
    form.feed(html)
    if not (form.seen and form.button and form.email):
        raise ValueError("missing form, submit button, or email fallback")
    if "fetch(form.action" in html:
        raise ValueError("browser submission intercepted")


def pricing(url):
    if "form.addEventListener('submit'" in read(url):
        raise ValueError("quote form submission intercepted")


def provider(url):
    status = json.loads(read(url))["page"]["status"]
    if status != "UP":
        raise ValueError(f"Formspree reports {status}")


checks = [(page, f"https://jpinv.com/{quote(route)}/") for route in ROUTES]
checks += [(pricing, "https://jpinv.com/assets/pricing.js?v=20261221-native-submit"),
           (provider, "https://status.formspree.io/summary.json")]
failed = []
for check, url in checks:
    for retry in range(2):
        try:
            check(url)
            print("OK", url, flush=True)
            break
        except (OSError, ValueError, KeyError, AssertionError) as exc:
            if retry:
                failed.append(f"{url}: {exc}")
            else:
                time.sleep(5)
if failed:
    raise SystemExit("\n".join(failed))
