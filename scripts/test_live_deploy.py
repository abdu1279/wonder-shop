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
    page.wait_for_timeout(130)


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


def prepare_active_recipe(page):
    """Execute all interactive drag/swipe steps for the currently selected customer's recipe."""
    steps = page.evaluate("""() => {
        const g = window.__COOKING_GAME__;
        const sel = g.state.customers.find(c => c.uid === g.state.selectedCustomerUid);
        return sel.recipe.steps;
    }""")
    for idx, step in enumerate(steps):
        stype = step["type"]
        if stype == "drag_to_station":
            drag_from_to(page, f'#table-ingredients [data-ingredient="{step["ingredient"]}"]', f'#station-{step["target"]}')
            assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == idx + 1, f"Step {idx} drag_to_station failed: {step}"
        elif stype == "swipe_station":
            swipe_across(page, f'#station-{step["station"]}', strokes=step["swipesNeeded"] + 1)
            assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == idx + 1, f"Step {idx} swipe_station failed: {step}"
        elif stype == "drag_station_to_plate":
            drag_from_to(page, f'#station-{step["from"]}', "#station-plate")
            assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == idx + 1, f"Step {idx} drag_station_to_plate failed: {step}"
        elif stype == "serve":
            assert not page.locator("#btn-serve").is_disabled(), "Serve button should be enabled after all steps!"


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)

    # 1) Desktop test: 3-customer scenario + table ingredients + select customer 2 + wrong dish check + customer 4 walk-in
    context = browser.new_context(viewport={"width": 1280, "height": 720}, ignore_https_errors=True)
    page = context.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)

    resp = page.goto(URL, wait_until="networkidle", timeout=30000)
    assert resp.status == 200, f"HTTP {resp.status}"
    page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)

    # Start cooking -> starts with 1 customer
    page.locator("#btn-start").click()
    page.wait_for_function(
        "window.__COOKING_GAME__.state.customers.length === 1 && window.__COOKING_GAME__.state.customers[0].phase === 'waiting'",
        timeout=5000,
    )

    # Verify all 8 main ingredients are directly on the cooking table (#table-ingredients)
    table_ings = page.locator("#table-ingredients [data-ingredient]").count()
    assert table_ings == 8, f"Expected 8 draggable ingredients on cooking table, got {table_ings}"

    # Verify Arabic-only UI & no "فارغ"
    text = page.locator("#kitchen-scene").inner_text()
    assert "فارغ" not in text, "Found forbidden 'فارغ' text"
    latin = re.findall(r"[A-Za-z]+", text)
    assert len(latin) == 0, f"Found unexpected English text: {latin}"

    # Spawn 3 different random customers (and verify cap prevents > 3 even if 100 requested!)
    page.evaluate("window.__COOKING_GAME__.spawnQueue(100)")
    page.wait_for_function(
        "window.__COOKING_GAME__.state.customers.length === 3 && window.__COOKING_GAME__.state.customers.every(c => c.phase === 'waiting')",
        timeout=5000,
    )

    # Verify 3 distinct random characters AND 3 distinct recipes!
    info = page.evaluate("""() => window.__COOKING_GAME__.state.customers.map(c => ({
        uid: c.uid, slot: c.slot, charId: c.character.id, name: c.name, recipeId: c.recipe.id, recipeName: c.recipe.name
    }))""")
    assert len(info) == 3, f"Expected 3 customers, got {len(info)}"
    assert len({c["charId"] for c in info}) == 3, f"Duplicate customer characters found: {info}"
    assert len({c["recipeId"] for c in info}) == 3, f"Duplicate customer recipes found: {info}"

    # Select Customer 2 first (slot 1)
    cust2 = [c for c in info if c["slot"] == 1][0]
    page.locator('.order-card[data-slot="1"]').click()
    page.wait_for_timeout(120)
    assert page.evaluate("window.__COOKING_GAME__.state.selectedCustomerUid") == cust2["uid"], "Customer 2 was not selected!"
    assert page.locator('.order-card[data-slot="1"]').evaluate("el => el.classList.contains('selected')")
    assert page.locator('.customer-actor[data-slot="1"]').evaluate("el => el.classList.contains('selected')")

    if SAVE_SHOTS:
        page.screenshot(path=os.path.join(ART_DIR, "queue3_desktop.png"))

    # Clicking an ingredient alone must NOT advance step
    page.locator('#table-ingredients [data-ingredient="bread"]').click()
    page.wait_for_timeout(100)
    assert page.evaluate("window.__COOKING_GAME__.state.stepIndex") == 0, "Click alone should not advance step!"

    # Prepare Customer 2's exact dish using real drag & swipe steps!
    prepare_active_recipe(page)

    # Test wrong-dish penalty: switch to Customer 1 and try serving Customer 2's dish
    c1_time_before = page.evaluate("window.__COOKING_GAME__.state.customers.find(c => c.slot === 0).timeLeft")
    page.locator('.order-card[data-slot="0"]').click()
    page.wait_for_timeout(100)
    page.locator("#btn-serve").click()
    page.wait_for_timeout(150)
    c1_time_after = page.evaluate("window.__COOKING_GAME__.state.customers.find(c => c.slot === 0).timeLeft")
    assert c1_time_after < c1_time_before - 10, f"Wrong dish should reduce patience! before={c1_time_before}, after={c1_time_after}"

    # Now select Customer 2 and serve their correct dish!
    page.locator('.order-card[data-slot="1"]').click()
    page.wait_for_timeout(100)
    page.locator("#btn-serve").click()
    page.wait_for_timeout(250)

    coins = int(page.locator("#coins-val").text_content())
    stars = int(page.locator("#stars-val").text_content())
    assert coins > 0 and stars > 0, f"Expected coins/stars reward, got coins={coins}, stars={stars}"

    # Wait for Customer 2 to walk away and Customer 4 (uid >= 4) to walk into slot 1!
    page.wait_for_function(
        """() => {
            const cs = window.__COOKING_GAME__.state.customers;
            return cs.length === 3 && cs.some(c => c.uid >= 4 && c.phase === 'waiting');
        }""",
        timeout=6000,
    )
    after_info = page.evaluate("""() => window.__COOKING_GAME__.state.customers.map(c => ({
        uid: c.uid, slot: c.slot, charId: c.character.id, name: c.name, recipeId: c.recipe.id
    }))""")
    assert len(after_info) == 3, f"Queue must stay capped at 3! got {len(after_info)}"
    assert len({c["charId"] for c in after_info}) == 3, f"Duplicate characters after Customer 4 joined: {after_info}"
    assert page.evaluate("window.__COOKING_GAME__.state.tutorialActive === false"), "Tutorial must stay hidden after first completed recipe!"
    assert page.locator("#tutorial-pill").evaluate("el => el.classList.contains('hidden')")

    print(f"DESKTOP 3-CUSTOMER SCENARIO VERIFIED! Served Customer 2 ({cust2['name']} - {cust2['recipeName']}), coins={coins}, stars={stars}, Customer 4 joined!")
    assert len(errors) == 0, f"Desktop console errors: {errors}"
    assert len(failed) == 0, f"Desktop failed requests: {failed}"
    context.close()

    # 2) Mobile viewport test (390x844) with 3 active customers
    m_context = browser.new_context(viewport={"width": 390, "height": 844}, ignore_https_errors=True, has_touch=True)
    m_page = m_context.new_page()
    m_errors, m_failed = [], []
    m_page.on("pageerror", lambda e: m_errors.append(str(e)))
    m_page.on("console", lambda m: m_errors.append(m.text) if m.type == "error" else None)
    m_page.on("response", lambda r: m_failed.append((r.status, r.url)) if r.status >= 400 else None)

    m_page.goto(URL, wait_until="networkidle", timeout=30000)
    m_page.wait_for_function("window.__COOKING_READY__ === true", timeout=20000)
    m_page.locator("#btn-start").click()
    m_page.wait_for_function("window.__COOKING_GAME__.state.customers.length === 1", timeout=5000)
    m_page.evaluate("window.__COOKING_GAME__.spawnQueue(3)")
    m_page.wait_for_function(
        "window.__COOKING_GAME__.state.customers.length === 3 && window.__COOKING_GAME__.state.customers.every(c => c.phase === 'waiting')",
        timeout=5000,
    )

    overflow = m_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    assert not overflow, "Horizontal overflow detected on mobile viewport with 3 customers!"

    if SAVE_SHOTS:
        m_page.screenshot(path=os.path.join(ART_DIR, "queue3_mobile.png"))

    assert len(m_errors) == 0, f"Mobile console errors: {m_errors}"
    assert len(m_failed) == 0, f"Mobile failed requests: {m_failed}"
    print("MOBILE 3-CUSTOMER LAYOUT VERIFIED! Zero overflow, zero errors.")
    m_context.close()
    browser.close()

print("ALL 3-CUSTOMER RANDOM QUEUE & TABLE COOKING TESTS PASSED 100%!")
