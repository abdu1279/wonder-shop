import os
import re
import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "https://abdu1279.github.io/wonder-shop/"
SAVE_SHOTS = "--screenshots" in sys.argv
ART_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/50d20186-c5ed-44ab-9574-3bd37537b4f5"


def center_of(page, selector):
    box = page.locator(selector).first.bounding_box()
    assert box is not None, f"Element not visible or missing: {selector}"
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, box


def drag_from_to(page, src_sel, dst_sel):
    sx, sy, _ = center_of(page, src_sel)
    dx, dy, _ = center_of(page, dst_sel)
    page.mouse.move(sx, sy)
    page.mouse.down()
    page.mouse.move((sx + dx) / 2, (sy + dy) / 2, steps=8)
    page.mouse.move(dx, dy, steps=8)
    page.mouse.up()
    page.wait_for_timeout(120)


def swipe_across(page, selector, strokes=5):
    cx, cy, box = center_of(page, selector)
    x_left = box["x"] + box["width"] * 0.18
    x_right = box["x"] + box["width"] * 0.82
    page.mouse.move(x_left, cy)
    page.mouse.down()
    for i in range(strokes):
        target_x = x_right if i % 2 == 0 else x_left
        page.mouse.move(target_x, cy + ((-6) if i % 2 == 0 else 6), steps=6)
        page.wait_for_timeout(175)
    page.mouse.up()
    page.wait_for_timeout(150)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)

    # 1) Desktop test: full interactive recipe loop
    context = browser.new_context(viewport={"width": 1280, "height": 720}, ignore_https_errors=True)
    page = context.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)

    resp = page.goto(URL, wait_until="networkidle", timeout=30000)
    assert resp.status == 200, f"HTTP {resp.status}"
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)

    # Start cooking
    page.locator("#btn-start").click()

    # Wait for customer #1 to physically walk in and show order bubble
    page.wait_for_function(
        "window.__COOKING_GAME__.state.customerPhase === 'waiting'",
        timeout=5000,
    )
    assert page.locator("#order-bubble").evaluate("el => el.classList.contains('visible')"), "Order bubble not visible after walk-in"
    assert not page.locator("#tutorial-pill").evaluate("el => el.classList.contains('hidden')"), "Tutorial pill should be visible on Recipe #1"
    assert "تخطي الشرح" in page.locator("#btn-skip-tutorial").inner_text()

    # Check Arabic-only UI & no "فارغ"
    text = page.locator("#kitchen-scene").inner_text()
    assert "فارغ" not in text, "Found forbidden 'فارغ' text"
    latin = re.findall(r"[A-Za-z]+", text)
    assert len(latin) == 0, f"Found unexpected English text: {latin}"
    assert "عسل مع خبز" in text, "Expected recipe 'عسل مع خبز' in order bubble"

    # Clicking bread without dragging must NOT advance step
    page.locator('#shelf-top [data-ingredient="bread"]').click()
    page.wait_for_timeout(120)
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 0, "Clicking bread alone should NOT advance step!"
    assert page.locator("#btn-serve").is_disabled(), "Serve button must be disabled before preparation!"

    # Dropping bread on WRONG station (#station-pan) must trigger mistake & NOT advance
    drag_from_to(page, '#shelf-top [data-ingredient="bread"]', "#station-pan")
    assert page.evaluate("window.__COOKING_GAME__.state.mistakes") == 1, "Wrong drop should increment mistakes"
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 0, "Wrong drop should not advance step"

    # Step 1: Drag bread -> cutting board
    drag_from_to(page, '#shelf-top [data-ingredient="bread"]', "#station-cutting")
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 1, "Bread drag to cutting board failed"

    if SAVE_SHOTS:
        page.screenshot(path=os.path.join(ART_DIR, "interactive_desktop.png"))

    # Step 2: Swipe across cutting board to slice bread
    swipe_across(page, "#station-cutting", strokes=5)
    assert page.evaluate("window.__COOKING_GAME__.state.stations.cutting.sliced === true"), "Bread slicing did not complete"
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 2, "Step did not advance after slicing"

    # Step 3: Drag sliced bread from cutting board -> plate
    drag_from_to(page, "#station-cutting", "#station-plate")
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 3, "Dragging sliced bread to plate failed"

    # Step 4: Drag honey -> plate
    drag_from_to(page, "#prop-honey", "#station-plate")
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 4, "Dragging honey to plate failed"

    # Step 5: Swipe across plate to spread honey
    swipe_across(page, "#station-plate", strokes=5)
    assert page.evaluate("window.__COOKING_GAME__.state.stations.plate.finished === true"), "Honey spreading did not finish dish"
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 5, "Step did not advance to serve"
    assert not page.locator("#btn-serve").is_disabled(), "Serve button should be enabled after all steps"

    if SAVE_SHOTS:
        page.screenshot(path=os.path.join(ART_DIR, "interactive_desktop_ready.png"))

    # Step 6: Click تقديم
    page.locator("#btn-serve").click()
    page.wait_for_timeout(300)

    coins = int(page.locator("#coins-val").text_content())
    stars = int(page.locator("#stars-val").text_content())
    combo = page.locator("#combo-val").text_content()
    reaction = page.evaluate("window.__COOKING_GAME__.state.customerReaction")
    assert coins > 0 and stars > 0 and combo == "×2", f"Unexpected rewards: coins={coins}, stars={stars}, combo={combo}"
    assert reaction == "happy", f"Expected happy customer reaction, got {reaction}"

    # Wait for customer #1 to walk away and customer #2 to walk in
    page.wait_for_function(
        "window.__COOKING_GAME__.state.orderIndex === 2 && window.__COOKING_GAME__.state.customerPhase === 'waiting'",
        timeout=6000,
    )
    # Tutorial must NEVER reappear on Recipe #2
    assert page.evaluate("window.__COOKING_GAME__.state.tutorialActive === false"), "Tutorial should be permanently off after Recipe #1"
    assert page.locator("#tutorial-pill").evaluate("el => el.classList.contains('hidden')"), "Tutorial pill reappeared on Recipe #2!"

    print(f"DESKTOP LOOP VERIFIED! coins={coins}, stars={stars}, combo={combo}, next_recipe={page.evaluate('window.__COOKING_GAME__.state.recipe.name')}")
    assert len(errors) == 0, f"Desktop console errors: {errors}"
    assert len(failed) == 0, f"Desktop failed requests: {failed}"
    context.close()

    # 2) Skip tutorial test + Mobile viewport test (390x844)
    m_context = browser.new_context(viewport={"width": 390, "height": 844}, ignore_https_errors=True, has_touch=True)
    m_page = m_context.new_page()
    m_errors, m_failed = [], []
    m_page.on("pageerror", lambda e: m_errors.append(str(e)))
    m_page.on("console", lambda m: m_errors.append(m.text) if m.type == "error" else None)
    m_page.on("response", lambda r: m_failed.append((r.status, r.url)) if r.status >= 400 else None)

    m_page.goto(URL, wait_until="networkidle", timeout=30000)
    m_page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)
    m_page.locator("#btn-start").click()
    m_page.wait_for_function("window.__COOKING_GAME__.state.customerPhase === 'waiting'", timeout=5000)

    # Check skip tutorial button works
    m_page.locator("#btn-skip-tutorial").click()
    m_page.wait_for_timeout(100)
    assert m_page.evaluate("window.__COOKING_GAME__.state.tutorialActive === false"), "Skip tutorial button did not disable tutorial"
    assert m_page.locator("#tutorial-pill").evaluate("el => el.classList.contains('hidden')"), "Tutorial pill did not hide after skip"

    # Check zero horizontal overflow on mobile
    overflow = m_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    assert not overflow, "Horizontal overflow detected on mobile viewport!"

    if SAVE_SHOTS:
        m_page.screenshot(path=os.path.join(ART_DIR, "interactive_mobile.png"))

    assert len(m_errors) == 0, f"Mobile console errors: {m_errors}"
    assert len(m_failed) == 0, f"Mobile failed requests: {m_failed}"
    print("MOBILE & SKIP TUTORIAL VERIFIED! Zero overflow, zero errors.")
    m_context.close()
    browser.close()

print("ALL INTERACTIVE COOKING TESTS PASSED 100%!")
