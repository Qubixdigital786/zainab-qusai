from playwright.sync_api import sync_playwright
import os

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    
    file_path = os.path.abspath('admin.html').replace('\\', '/')
    file_url = f'file:///{file_path}'
    page.goto(file_url, wait_until='networkidle')
    page.wait_for_timeout(1000)
    
    # Listen to console
    page.on('console', lambda msg: print('BROWSER CONSOLE:', msg.text))
    page.on('pageerror', lambda err: print('PAGE ERROR:', err))
    
    # Set sheet webapp url in localStorage
    page.evaluate('''() => {
        localStorage.setItem('wedding_sheet_webapp_url', 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec');
    }''')
    
    # Fill form
    page.fill('#f-name', 'Qutbuddin Unwala')
    page.fill('#f-phone', '+91 9978529643')
    page.fill('#f-gents', '5')
    page.fill('#f-ladies', '1')
    
    # Click submit
    print('Submitting form...')
    page.click('#btn-submit-invite')
    page.wait_for_timeout(6000)
    
    alert_el = page.query_selector('#form-alert')
    alert_txt = alert_el.inner_text() if alert_el else ''
    print('Alert text after submit:', alert_txt)
    
    res_url = page.input_value('#res-url')
    print('Generated invitation URL:', res_url)
    
    browser.close()
