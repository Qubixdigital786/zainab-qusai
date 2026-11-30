from playwright.sync_api import sync_playwright
import os

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(permissions=['clipboard-read', 'clipboard-write'])
    page = context.new_page()
    
    file_path = os.path.abspath('admin.html').replace('\\', '/')
    file_url = f'file:///{file_path}'
    print('Testing file URL:', file_url)
    
    page.goto(file_url, wait_until='networkidle')
    page.wait_for_timeout(1500)
    
    res = page.evaluate('''() => {
        return {
            cleanUrl: getCleanInviteUrl('token_xyz', 'Hakim Bhai'),
            siteBase: getSiteBaseUrl(),
            apiBase: getApiBaseUrl(),
            guestRows: document.querySelectorAll('#guests-tbody tr').length
        };
    }''')
    print('File URL Test results:', res)
    
    # Try clicking copy button
    copy_btns = page.query_selector_all('button[title="Copy Personalized Link"]')
    print('Copy buttons count:', len(copy_btns))
    if len(copy_btns) > 0:
        copy_btns[0].click()
        page.wait_for_timeout(500)
        clipboard_text = page.evaluate('() => navigator.clipboard.readText()')
        print('Copied from file:/// protocol:', clipboard_text)
        
    browser.close()
