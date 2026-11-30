with open('Qusai-Zainab-Invitation-Preview.html', 'r', encoding='utf-8') as f:
    text = f.read()

# Replace floor pill
text = text.replace(
    '<span class="floor-pill"><strong>Ladies (بيراو):</strong> 3<sup>rd</sup> Floor</span>',
    '<span class="floor-pill"><strong>Ladies:</strong> 3<sup>rd</sup> Floor</span>'
)

# Remove syedna-ink filter
text = text.replace('style="filter:url(#syedna-ink)"', '')
text = text.replace(
    '<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><filter id="syedna-ink" color-interpolation-filters="sRGB"><feFlood flood-color="#684025"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs></svg>',
    ''
)

with open('Qusai-Zainab-Invitation-Preview.html', 'w', encoding='utf-8') as f:
    f.write(text)

print('Updated Qusai-Zainab-Invitation-Preview.html successfully!')
