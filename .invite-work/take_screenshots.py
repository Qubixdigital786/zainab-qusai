import os
from playwright.sync_api import sync_playwright

def render():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        
        # Desktop
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        url = 'http://localhost:3000/#sacred-raza'
        page.goto(url, wait_until='networkidle')
        page.wait_for_timeout(1000)
        
        # Screenshot sacred raza / names
        raza_el = page.query_selector('#sacred-raza')
        if raza_el:
            raza_el.screenshot(path='.invite-work/check-names-desktop.png')
        
        # Screenshot event
        event_el = page.query_selector('#event')
        if event_el:
            event_el.screenshot(path='.invite-work/check-event-desktop.png')
            
        # Mobile
        mobile_page = browser.new_page(viewport={'width': 390, 'height': 844})
        mobile_page.goto(url, wait_until='networkidle')
        mobile_page.wait_for_timeout(1000)
        
        m_raza = mobile_page.query_selector('#sacred-raza')
        if m_raza:
            m_raza.screenshot(path='.invite-work/check-names-mobile.png')
            
        m_event = mobile_page.query_selector('#event')
        if m_event:
            m_event.screenshot(path='.invite-work/check-event-mobile.png')

        browser.close()
        print('Screenshots captured successfully!')

if __name__ == '__main__':
    render()
