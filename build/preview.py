# Satu file HTML untuk preview di browser.
import re
html = open('app/index.html').read(); js = open('app/bundle.js').read()
html = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n?', '', html)
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="claude:search" content="Preview BoxStudio 1.0: desain kardus, hard case, dan casing dengan pola potong, preview 3D, dan editor teks atau logo.">')
html = html.replace('<script src="bundle.js"></script>', '<script>' + js.replace('</script', '<\\/script') + '</script>')
# Halaman preview tidak boleh mengunduh file, jadi beri tahu penggunanya.
i = html.rindex('</body>')
html = html[:i] + '''<div id="note" hidden style="position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#1f2a37;color:#fff;padding:10px 16px;border-radius:8px;z-index:9">Ekspor dan simpan file hanya aktif di aplikasi terinstal.</div>
<script>HTMLAnchorElement.prototype.click = function () { const n = document.getElementById('note'); n.hidden = false; clearTimeout(n.t); n.t = setTimeout(() => n.hidden = true, 2500); };</script>
''' + html[i:]
open('out/boxstudio-preview.html', 'w').write(html)
