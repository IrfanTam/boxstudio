# BoxStudio

Aplikasi desktop untuk mendesain kardus, koper (hard case), dan casing elektronik: dari ukuran barang sampai file siap potong atau cetak 3D.

Dibuat oleh **PT Visi Rekayasa Nusantara**.

![Desain kardus](docs/kardus.png)

## Fitur

- **Kardus:** 6 model (RSC, tanpa tutup atas, mailer pengunci, tuck end, tutup-alas, sleeve), pratinjau lipat 3D, editor desain (teks, gambar, simbol kemasan, QR code), label sisi, dan area aman.
- **Koper / hard case:** daftar potong panel, susunan di lembaran multiplex, layout busa.
- **Casing elektronik:** alas dan tutup dengan lubang konektor, ekspor STL.
- **Ekspor:** PDF (1:1, A4 bersambung, gambar kerja), DXF, SVG, CSV (RAB), STL.

| Koper | Casing elektronik |
| --- | --- |
| ![Koper](docs/koper.png) | ![Casing](docs/casing.png) |

## Teknologi

Electron, Three.js, manifold-3d (operasi solid di WebAssembly), esbuild. Penulis PDF, DXF, SVG, dan STL dibuat sendiri. Deteksi panel dan lipatan 3D dihitung langsung dari garis potong dan lipat.

## Menjalankan

Perlu Node.js. Di Windows, jalankan lewat Git Bash.

    npm install
    npm run build
    npm start

Tes perhitungan: `npm test`

## Batasan

- Pola dibuat dengan toleransi umum. Cetak dan rakit satu sampel sebelum produksi.
- Warna PDF cetak masih RGB.
- Installer belum ditandatangani, dan versi Windows serta Mac belum diuji di perangkat asli.
