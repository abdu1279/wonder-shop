import os, re
from playwright.sync_api import sync_playwright

URL = "https://abdu1279.github.io/wonder-shop/"
ART = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/50d20186-c5ed-44ab-9574-3bd37537b4f5"

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl"],
    )
    context = browser.new_context(viewport={"width": 1280, "height": 720}, ignore_https_errors=True)
    page = context.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)

    resp = page.goto(URL, wait_until="networkidle", timeout=30000)
    assert resp.status == 200
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="networkidle")
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)
    page.wait_for_timeout(300)

    attrs = page.evaluate("({ dir: document.documentElement.dir, lang: document.documentElement.lang })")
    assert attrs == {"dir": "rtl", "lang": "ar"}, f"Unexpected attrs: {attrs}"

    # Click ابدأ اللعبة
    page.locator("#btn-start").click()
    page.wait_for_timeout(200)

    # Confirm zero English text
    visible_text = page.locator("#app").inner_text()
    latin = re.findall(r"[A-Za-z]+", visible_text)
    assert len(latin) == 0, f"Found English text on live Arabic site: {latin}"

    # Full cooking loop: بيض -> طبخ -> نقل للطبق -> عسل -> طبق -> تقديم
    coins_0 = int(page.locator("#coins-val").text_content())
    page.locator('.ing-btn[data-ingredient="egg"]').click()
    page.locator("#btn-cook").click()
    page.wait_for_function("window.__COOKING_GAME__.state.stations.pan.status === 'ready'", timeout=8000)
    page.locator("#station-pan").click()
    page.locator('.ing-btn[data-ingredient="honey"]').click()
    page.locator("#station-plate").click()
    page.wait_for_timeout(150)
    page.locator("#btn-serve").click()
    page.wait_for_timeout(300)
    coins_1 = int(page.locator("#coins-val").text_content())
    stars_1 = int(page.locator("#stars-val").text_content())
    score_1 = int(page.locator("#score-val").text_content())
    print(f"Live Arabic served! coins {coins_0}->{coins_1}, stars={stars_1}, score={score_1}")
    assert coins_1 > coins_0 and stars_1 > 0 and score_1 > 0

    assert len(errors) == 0, f"Console errors: {errors}"
    assert len(failed) == 0, f"Failed requests: {failed}"
    browser.close()

print("LIVE ARABIC RTL DEPLOYMENT 100% VERIFIED!")
