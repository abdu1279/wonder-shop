import re
from playwright.sync_api import sync_playwright

URL = "https://abdu1279.github.io/wonder-shop/"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 720}, ignore_https_errors=True)
    page = context.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)

    resp = page.goto(URL, wait_until="networkidle", timeout=30000)
    assert resp.status == 200
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)

    # Start cooking
    page.locator("#btn-start").click()
    page.wait_for_timeout(200)

    text = page.locator("#kitchen-scene").inner_text()
    assert "فارغ" not in text
    assert len(re.findall(r"[A-Za-z]+", text)) == 0
    assert "عسل مع خبز" in text

    # Loop: select bread -> chop -> add honey -> cook -> serve -> reward
    page.locator('.shelf-item[data-ingredient="bread"]').click()
    page.wait_for_function("window.__COOKING_GAME__.state.stepPhase === 'act'", timeout=5000)
    page.locator("#btn-chop").click()
    page.wait_for_function("window.__COOKING_GAME__.state.stepPhase === 'pick' && window.__COOKING_GAME__.state.stepIndex === 1", timeout=6000)
    page.locator("#prop-honey").click()
    page.wait_for_function("window.__COOKING_GAME__.state.stepPhase === 'act'", timeout=5000)
    page.locator("#btn-cook").click()
    page.wait_for_function("window.__COOKING_GAME__.state.stepPhase === 'ready_serve'", timeout=6000)
    page.locator("#btn-serve").click()
    page.wait_for_timeout(300)

    coins = int(page.locator("#coins-val").text_content())
    stars = int(page.locator("#stars-val").text_content())
    combo = page.locator("#combo-val").text_content()
    print(f"LIVE عسل مع خبز VERIFIED! coins={coins}, stars={stars}, combo={combo}")
    assert coins > 0 and stars > 0 and combo == "×2"
    assert len(errors) == 0, f"Console errors: {errors}"
    assert len(failed) == 0, f"Failed requests: {failed}"
    browser.close()
print("LIVE COOKING FEVER REDESIGN 100% VERIFIED!")
