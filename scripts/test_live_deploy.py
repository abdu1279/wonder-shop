import os
from playwright.sync_api import sync_playwright

URL = "https://abdu1279.github.io/wonder-shop/"
ART = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/50d20186-c5ed-44ab-9574-3bd37537b4f5"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 720}, ignore_https_errors=True)
    page = context.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)

    resp = page.goto(URL, wait_until="networkidle", timeout=30000)
    assert resp.status == 200, f"Expected 200, got {resp.status}"
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)
    page.wait_for_timeout(300)

    # Clear localStorage so test starts cleanly at Order 1 (Honey Pancakes)
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="networkidle")
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)
    page.wait_for_timeout(300)

    recipe = page.locator("#order-dish-name").text_content()
    coins_before = int(page.locator("#coins-val").text_content())
    stars_before = int(page.locator("#stars-val").text_content())
    print(f"Live order: {recipe} | coins={coins_before} | stars={stars_before}")

    # Full cooking loop: select Egg -> Cook in Pan -> wait Ready -> Plate -> Honey -> Plate -> Serve
    page.locator('.ing-btn[data-ingredient="egg"]').click()
    page.locator("#btn-cook").click()
    page.wait_for_function("window.__COOKING_GAME__.state.stations.pan.status === 'ready'", timeout=8000)
    page.locator("#station-pan").click()

    page.locator('.ing-btn[data-ingredient="honey"]').click()
    page.locator("#station-plate").click()
    page.wait_for_timeout(150)

    page.locator("#btn-serve").click()
    page.wait_for_timeout(300)
    coins_after = int(page.locator("#coins-val").text_content())
    stars_after = int(page.locator("#stars-val").text_content())
    print(f"Live served! coins: {coins_before} -> {coins_after}, stars: {stars_before} -> {stars_after}")
    assert coins_after > coins_before
    assert stars_after > stars_before

    page.screenshot(path=os.path.join(ART, "live_2d_verified.png"))
    print("Console errors:", errors)
    print("Failed requests:", failed)
    assert len(errors) == 0, f"Console errors: {errors}"
    assert len(failed) == 0, f"Failed requests: {failed}"
    browser.close()

print("LIVE 2D COOKING GAME 100% VERIFIED!")
