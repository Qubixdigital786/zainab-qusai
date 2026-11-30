import base64
import re

with open('assets/bismillah.png', 'rb') as f:
    b64 = base64.b64encode(f.read()).decode('utf-8')
data_uri = f'data:image/png;base64,{b64}'

with open('Qusai-Zainab-Invitation-Preview.html', 'r', encoding='utf-8') as f:
    text = f.read()

# Replace bismillah-art src
new_text = re.sub(r'<img class="bismillah-art" src="[^"]*"', f'<img class="bismillah-art" src="{data_uri}"', text)

# Replace titles & meta
new_text = new_text.replace(
    '<title>Qusai &amp; Zainab · Wedding Invitation · في شادي قُصَيّ و زَيْنَب</title>',
    '<title>Zainab weds Mulla Qusai · Wedding Invitation · في شادي قُصَيّ و زَيْنَب</title>'
)
new_text = new_text.replace(
    '<meta property="og:title" content="Qusai &amp; Zainab · Wedding Invitation">',
    '<meta property="og:title" content="Zainab weds Mulla Qusai · Wedding Invitation">'
)

# Replace Venue & Time
old_venue = """            <div class="ev ev--venue">
              <span class="venue-title">Venue — H.K Bethak</span>
              <div class="venue-floors">
                <span class="floor-pill"><strong>Gents:</strong> 1<sup>st</sup> Floor &nbsp;·&nbsp; <strong>Time:</strong> 7:15 PM</span>
                <span class="floor-pill"><strong>Ladies:</strong> 3<sup>rd</sup> Floor</span>
              </div>
            </div>"""

new_venue = """            <div class="ev ev--venue">
              <span class="venue-title">Venue — H.K Bethak &nbsp;·&nbsp; Time — 7:15 PM</span>
              <div class="venue-floors">
                <span class="floor-pill"><strong>Gents:</strong> 1<sup>st</sup> Floor</span>
                <span class="floor-pill"><strong>Ladies (بيراو):</strong> 3<sup>rd</sup> Floor</span>
              </div>
            </div>"""

if old_venue in new_text:
    new_text = new_text.replace(old_venue, new_venue)
    print('Venue replaced!')
else:
    print('Venue snippet not matched directly, checking regex...')
    new_text = re.sub(
        r'<div class="ev ev--venue">[\s\S]*?</div>\s*</div>',
        new_venue,
        new_text,
        count=1
    )
    print('Venue replaced via regex!')

# Replace gcal link
new_text = new_text.replace(
    'Wedding+Celebration+of+Qusai+%26+Zainab',
    'Wedding+Celebration+of+Zainab+weds+Mulla+Qusai'
)
new_text = new_text.replace(
    'Wedding+Celebration+of+Mulla+Qusai+%26+Zainab+at+H.K+Bethak.+Gents+1st+Floor%2C+Ladies+3rd+Floor.',
    'Wedding+Celebration+of+Zainab+weds+Mulla+Qusai+at+H.K+Bethak.+Time+7:15+PM.+Gents+1st+Floor%2C+Ladies+3rd+Floor.'
)

# Replace footer
new_text = new_text.replace(
    '<div class="foot__mono">Q &amp; Z</div>\n        <p class="foot__line">Mulla Qusai &amp; Zainab · Wednesday, 13th January 2027 · H.K Bethak</p>',
    '<div class="foot__mono">Z &amp; Q</div>\n        <p class="foot__line">Zainab weds Mulla Qusai · Wednesday, 13th January 2027 · H.K Bethak</p>'
)

# Replace ICS strings
new_text = new_text.replace('Wedding Celebration of Mulla Qusai & Zainab', 'Wedding Celebration of Zainab weds Mulla Qusai')
new_text = new_text.replace('Wedding Celebration of Mulla Qusai &amp; Zainab', 'Wedding Celebration of Zainab weds Mulla Qusai')
new_text = new_text.replace('qusai-zainab-wedding-13-jan-2027.ics', 'zainab-mulla-qusai-wedding-13-jan-2027.ics')

with open('Qusai-Zainab-Invitation-Preview.html', 'w', encoding='utf-8') as f:
    f.write(new_text)

print('Updated Qusai-Zainab-Invitation-Preview.html successfully!')
