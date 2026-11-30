import base64
import re

with open('assets/qusai_gold_card.png', 'rb') as f:
    q_b64 = base64.b64encode(f.read()).decode('utf-8')
q_uri = f'data:image/png;base64,{q_b64}'

with open('assets/zainab_gold_card.png', 'rb') as f:
    z_b64 = base64.b64encode(f.read()).decode('utf-8')
z_uri = f'data:image/png;base64,{z_b64}'

with open('Qusai-Zainab-Invitation-Preview.html', 'r', encoding='utf-8') as f:
    text = f.read()

# Replace Qusai img
text = re.sub(
    r'(class="person-name person-name--qusai"[^>]*><img[^>]*src=")[^"]*(")',
    rf'\g<1>{q_uri}\g<2>',
    text
)

# Replace Zainab img
text = re.sub(
    r'(class="person-name person-name--zainab"[^>]*><img[^>]*src=")[^"]*(")',
    rf'\g<1>{z_uri}\g<2>',
    text
)

with open('Qusai-Zainab-Invitation-Preview.html', 'w', encoding='utf-8') as f:
    f.write(text)

print('Updated Qusai-Zainab-Invitation-Preview.html with clean gold card base64 images!')
