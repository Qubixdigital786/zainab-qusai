from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(permissions=['clipboard-read', 'clipboard-write'])
    page = context.new_page()
    page.goto('http://localhost:3000/admin', wait_until='networkidle')
    page.wait_for_timeout(1000)
    
    # Check what getCleanInviteUrl returns
    res = page.evaluate('''() => {
        return {
            cleanUrl: getCleanInviteUrl('test-token-123', 'Murtaza Bhai & Family'),
            siteBase: getSiteBaseUrl(),
            apiBase: getApiBaseUrl()
        };
    }''')
    print('URL Test results:', res)
    
    # Check copy button on table if guests exist
    copy_btns = page.query_selector_all('button[title="Copy Personalized Link"]')
    print(f'Found {len(copy_btns)} copy buttons in directory')
    if len(copy_btns) > 0:
        copy_btns[0].click()
        page.wait_for_timeout(500)
        clipboard_text = page.evaluate('() => navigator.clipboard.readText()')
        print('Copied clipboard text:', clipboard_text)
        assert 'script.google.com' not in clipboard_text, 'FAIL: Script URL was copied!'
        assert '?invite=' in clipboard_text, 'FAIL: Missing ?invite='
        print('SUCCESS: Correct wedding invitation URL was copied to clipboard!')
        
    browser.close()
