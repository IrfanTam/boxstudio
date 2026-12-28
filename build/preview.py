# Satu file HTML untuk preview di browser.
import re
html = open('app/index.html').read(); js = open('app/bundle.js').read()
html = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n?', '', html)
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="claude:search" content="Preview BoxStudio 1.1: desain kardus, koper, dan casing elektronik dengan pola potong, garis dimensi otomatis, pratinjau lipat 3D, editor teks atau logo, dan ekspor PDF.">')
html = html.replace('<script src="bundle.js"></script>', '<script>' + js.replace('</script', '<\\/script') + '</script>')
# Di halaman preview, file disimpan lewat izin unduh milik halaman. DXF tidak termasuk jenis yang diizinkan.
i = html.index('<script>')
html = html[:i] + '''<script>
const downloads = window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
window.boxstudioSave = async (filename, data) => {
  const note = text => { const n = document.getElementById('toast'); n.textContent = text; n.hidden = false; clearTimeout(n.timer); n.timer = setTimeout(() => { n.hidden = true; }, 5000); };
  if (/[.]dxf$/.test(filename)) return note('DXF hanya bisa diunduh di aplikasi terinstal.');
  const d = await downloads;
  if (!d) return note('Unduh file tidak tersedia di tampilan ini. Coba di aplikasi terinstal.');
  try { await d.save({ filename, data: new Blob([data]) }); note(filename + ' disimpan'); }
  catch (e) { if (e.code !== 'declined') note('File belum tersimpan. Coba lagi.'); }
};
</script>
''' + html[i:]
open('out/boxstudio-preview.html', 'w').write(html)
