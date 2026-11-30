from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import shutil
import subprocess
import sys
from hashlib import sha256
root=Path.cwd()
archive=root/'Qusai-Zainab-Wedding-Invitation.zip'
preview=root/'Qusai-Zainab-Invitation-Preview.html'
with ZipFile(archive) as current:
    names=[name for name in current.namelist() if name!=preview.name]
for asset in ['assets/bismillah.png', 'assets/syedna-calligraphy.png', 'assets/qusai-arabic.png', 'assets/zainab-arabic.png', 'js/host.js', 'wedding_server.py', 'requirements.txt']:
    if asset not in names:
        names.append(asset)
assert 'index.html' in names and 'admin.html' in names
assert 'assets/invitation_card.jpg' not in names
work=root/'.invite-work'
source=work/'door-project-final.zip'
with ZipFile(source,'w',ZIP_DEFLATED,compresslevel=6) as package:
    for name in names: package.write(root/name,name)
# Export the same source as a self-contained guest preview.
builder=(work/'make-guest-preview.py').read_text('utf-8')
builder=builder.replace("with ZipFile('Qusai-Zainab-Wedding-Invitation.zip')", "with ZipFile('.invite-work/door-project-final.zip')")
exec(compile(builder,'make-guest-preview.py','exec'),{'__name__':'__main__'})
with ZipFile(source,'a',ZIP_DEFLATED,compresslevel=6) as package: package.write(preview,preview.name)
with ZipFile(source) as package:
    assert package.testzip() is None
    for name in package.namelist():
        assert sha256(package.read(name)).digest()==sha256((root/name).read_bytes()).digest(),name
with source.open('rb') as src,archive.open('wb') as dst: shutil.copyfileobj(src,dst)
print('Archive and standalone HTML verified')

