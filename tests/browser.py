"""Run manually or in CI against a self-contained local demo."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect


def exercise(browser, url, width):
    page = browser.new_page(
        viewport={"width": width, "height": 900}, accept_downloads=True
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)

    def click(name):
        page.get_by_role("button", name=name, exact=True).click(timeout=4000)

    def select_site(name, number):
        if width <= 960:
            page.get_by_label("Choose city and industry").select_option(str(number))
        else:
            click(name)

    def expect_floor(city):
        # The warehouse hides the "3D demo" badge at 660 CSS pixels and below.
        title = city if width <= 660 else f"{city} 3D demo"
        expect(page.get_by_role("heading", level=2, name=title, exact=True)).to_be_visible()

    def route(name):
        page.goto(url + "#" + name)
        page.wait_for_function("name=>location.hash==='#'+name", arg=name)

    expect(page.get_by_role("heading", name="Warehouse operations")).to_be_visible()
    click("Crew close-up")
    click("Pause crew")
    click("Resume crew")
    click("Full floor")
    click("Device camera")
    expect(page.get_by_role("button", name="Start camera")).to_be_visible()
    click("Close")
    click("Network")
    expect(page.get_by_role("button", name="Total assets 480")).to_be_visible()
    click("New transfer")
    click("Request transfer")
    click("Review request")
    click("Confirm receipt")
    page.reload()
    click("Asset search")
    page.get_by_role("searchbox", name="Search all warehouses").fill("AST-1002")
    expect(page.get_by_role("cell", name="Chennai")).to_be_visible()
    click("Review")
    click("Locate in 3D")
    expect_floor("Chennai")
    click("Zone occupancy")
    click("Night lighting")
    select_site("Pune Cold storage",2)
    click("Load example")
    click("Move asset")
    expect(page.get_by_role("button", name="Chilled bay, 10 assets")).to_be_visible()
    click("Rotate 45 degrees")
    click("Reset camera")
    select_site("Kochi Container yard",5)
    expect_floor("Kochi")
    select_site("Pune Cold storage",2)
    expect(page.get_by_role("button", name="Chilled bay, 10 assets")).to_be_visible()
    select_site("Bengaluru Electronics hub",0)
    click("Test denied exit")
    expect(page.get_by_role("heading", name="Transfer denied")).to_be_visible()
    click("Done")
    route("overview")
    expect(page.get_by_role("heading", name="Reader station")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    click("Simulate scan")
    click("Scan asset")
    expect(page.get_by_role("status")).to_contain_text("scanned")
    expect(page.get_by_text("Awaiting tag", exact=True)).to_be_visible()
    click("Demo mode")
    click("Reader disconnected")
    expect(page.get_by_text("Offline", exact=True)).to_be_visible()
    click("Return to normal")
    route("inventory")
    click("Add asset")
    page.get_by_label("Asset name").fill("Fixture QA")
    click("Save asset")
    page.get_by_role("textbox", name="Search").fill("Fixture QA")
    click("Fixture QA")
    click("Check out")
    click("Confirm assignment")
    expect(page.get_by_role("button", name="Reassign", exact=True)).to_be_visible()
    click("Reassign")
    click("Confirm handover")
    click("Fixture QA")
    expect(page.get_by_role("heading", name="Custody history")).to_be_visible()
    click("Close")
    with page.expect_download() as item:
        click("Export CSV")
    content = item.value.path().read_text(encoding="utf-8-sig")
    assert (
        "Fixture QA" in content
        and "DEMO SYNTHETIC" in content
        and len(content.splitlines()) == 2
    )
    click("Demo mode")
    click("Replay")
    for _ in range(3):
        click("Next event")
    click("High temperature")
    click("Acknowledge")
    expect(page.get_by_text("No alerts here")).to_be_visible()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="web")
    ) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as driver:
                browser = driver.chromium.launch()
                for width in (1440, 390):
                    exercise(browser, f"http://127.0.0.1:{server.server_port}/", width)
                browser.close()
        finally:
            server.shutdown()
