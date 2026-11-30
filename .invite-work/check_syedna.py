import base64
from PIL import Image
import io

with open('Qusai-Zainab-Invitation-Preview.html', 'r', encoding='utf-8') as f:
    text = f.read()

idx = text.find('class="syedna-calligraphy"')
prefix = 'src="data:image/png;base64,'
src_start = text.find(prefix, idx) + len(prefix)
src_end = text.find('"', src_start)
b64_data = text[src_start:src_end]

img = Image.open(io.BytesIO(base64.b64decode(b64_data)))
print('Preview syedna image size:', img.size)
img.save('.invite-work/preview_syedna_extracted.png')
print('Saved to .invite-work/preview_syedna_extracted.png')
