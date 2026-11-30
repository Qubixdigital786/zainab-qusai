from playwright.sync_api import sync_playwright
import os

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    
    file_path = os.path.abspath('admin.html').replace('\\', '/')
    file_url = f'file:///{file_path}'
    page.goto(file_url, wait_until='networkidle')
    page.wait_for_timeout(1000)
    
    errors = []
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.on('pageerror', lambda err: errors.append(str(err)))
    
    # Fill form
    page.fill('#f-name', 'Taher Bhai & Family')
    page.fill('#f-phone', '+91 9820011223')
    page.fill('#f-gents', '4')
    page.fill('#f-ladies', '2')
    
    # Click submit
    print('Submitting form in Playwright...')
    page.click('#btn-submit-invite')
    page.wait_for_timeout(6000)
    
    alert_el = page.query_selector('#form-alert')
    alert_txt = alert_el.inner_text() if alert_el else ''
    print('Alert text:', alert_txt)
    
    res_url = page.input_value('#res-url')
    print('Generated invitation URL:', res_url)
    print('Console errors caught:', errors)
    
    # Check directory count
    rows = page.query_selector_all('#guests-tbody tr')
    print(f'Directory now has {len(rows)} table rows')
    
    browser.close()
