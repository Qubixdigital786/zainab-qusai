import base64
import re

with open('Qusai-Zainab-Invitation-Preview.html', 'r', encoding='utf-8') as f:
    text = f.read()

m1 = re.search(r'class="person-name person-name--qusai"[^>]*><img[^>]*src="([^"]*)"', text)
if m1:
    src = m1.group(1)
    print('Qusai src prefix:', src[:50], 'length:', len(src))

m2 = re.search(r'class="person-name person-name--zainab"[^>]*><img[^>]*src="([^"]*)"', text)
if m2:
    src = m2.group(1)
    print('Zainab src prefix:', src[:50], 'length:', len(src))
