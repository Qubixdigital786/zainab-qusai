from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.goto('http://localhost:3000/admin', wait_until='networkidle')
    
    # Check bounding box of elements
    for sel in ['body', '.admin-wrap', '.header-bar', '.metrics', '.app-layout', '.box-card', '.tools-bar', '.table-responsive', 'table']:
        els = page.query_selector_all(sel)
        for i, el in enumerate(els):
            box = el.bounding_box()
            if box:
                print(f'{sel}[{i}]: width={box["width"]}, x={box["x"]}')
                
    browser.close()
