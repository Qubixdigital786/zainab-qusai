from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile
import mimetypes
import posixpath
import re

out = Path('Qusai-Zainab-Invitation-Preview.html')
with ZipFile('Qusai-Zainab-Wedding-Invitation.zip') as project:
    html = project.read('index.html').decode('utf-8').replace('\r\n','\n')
    css = project.read('css/style.css').decode('utf-8').replace('\r\n','\n')
    css_images = {}

    def data_uri(name):
        media = {'.webp':'image/webp', '.woff2':'font/woff2', '.ttf':'font/ttf'}.get(Path(name).suffix) or mimetypes.guess_type(name)[0]
        assert media, name
        return 'data:' + media + ';base64,' + b64encode(project.read(name)).decode('ascii')

    def embed_css(match):
        name = posixpath.normpath(posixpath.join('css', match.group(1)))
        if name.startswith('assets/'):
            variable = '--img-' + Path(name).stem.replace('_', '-')
            if variable not in css_images:
                css_images[variable] = "url('" + data_uri(name) + "')"
            return 'var(' + variable + ')'
        return "url('" + data_uri(name) + "')"

    css = re.sub(r"url\(['\"]([^'\"]+)['\"]\)", embed_css, css)
    definitions = ':root {\n' + '\n'.join(key + ': ' + value + ';' for key, value in css_images.items()) + '\n}\n'
    html = re.sub(r'^\s*<link\b[^>]*\brel="(?:preload|preconnect)"[^>]*>[^\S\n]*$', '', html, flags=re.MULTILINE)
    html = re.sub(r'^\s*<link\b[^>]*href="https://fonts\.googleapis\.com/[^"]+"[^>]*>[^\S\n]*$', '', html, flags=re.MULTILINE)
    html = re.sub(r'^\s*<meta property="og:image"[^>]*>[^\S\n]*$', '', html, flags=re.MULTILINE)
    html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + definitions + css + '\n</style>')

    def embed_image(match):
        return match.group(1) + data_uri(match.group(2)) + '"'

    html = re.sub(r'(<img\b[^>]*?\bsrc=")(assets/[^"]+)"', embed_image, html)
    def embed_script(match):
        name = match.group(1)
        js = project.read(name).decode('utf-8').replace('\r\n','\n')
        if name == 'js/app.js':
            # The guest preview is separate from the host link generator in the ZIP.
            js = js[:js.index('// Secret host shortcut:')] + js[js.index('// --- 2. Personalize Page'):]
            js = js.replace("  const isAdmin = q.get('admin') === '1';\n", '').replace(',\n    isAdmin\n', '\n')
        return '<script>\n' + js + '\n</script>'
    html = re.sub(r'<script src="([^"]+)"></script>', embed_script, html)
    assert all(x not in html for x in ['invitation_card.jpg', 'src="assets/', 'href="css/', 'src="js/', "url('../", 'admin.html', 'fonts.googleapis.com', 'fonts.gstatic.com'])
    assert '<div class="stationery-edges"' in html and '--img-floral-corner-lower' in css
    out.write_text(html, encoding='utf-8')
print(f'{out.name}: {out.stat().st_size:,} bytes')

