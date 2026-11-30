from PIL import Image
import numpy as np

img = Image.open('C:/Users/Admin/.gemini/antigravity/brain/17c12101-396c-4825-ad1a-dff7c56bff14/.user_uploaded/media_1795861496599_468873a8.png')
print('Image size:', img.size)
# Let's save slices to inspect
H, W = img.size[1], img.size[0]
print(f'H={H}, W={W}')

# Slice 1: top 50px
img.crop((0, 0, W, 50)).save('.invite-work/slice_top.png')
# Slice 2: 40px to 100px
img.crop((0, 40, W, 100)).save('.invite-work/slice_mid1.png')
# Slice 3: 90px to 160px
img.crop((0, 90, W, 160)).save('.invite-work/slice_calligraphy.png')
# Slice 4: 150px to bottom
img.crop((0, 150, W, H)).save('.invite-work/slice_bottom.png')
print('Slices saved!')
