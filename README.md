# BoxStudio

Aplikasi desktop untuk mendesain kardus, koper (hard case), dan casing elektronik: dari ukuran barang sampai file siap potong atau cetak 3D.

Dibuat oleh **PT Visi Rekayasa Nusantara**.

![Desain kardus](docs/kardus.png)

## Fitur

Satu proyek berisi satu jenis desain, dipilih di awal. Pengaturan dan ekspornya mengikuti jenis itu.

- **Kardus:** 7 model (RSC, tanpa tutup atas, mailer pengunci, dasar mengunci, tuck end, tutup-alas, sleeve), pratinjau lipat 3D, editor desain (teks, gambar, simbol kemasan, QR code), label sisi, dan area aman.
- **Bahan terlihat di 3D:** gelombang E, B, C, dan BC flute, ivory dan duplex, serat multiplex, akrilik bening, serta filamen PLA, PETG, dan ABS dengan pilihan warna.
- **Koper / hard case:** daftar potong panel, susunan di lembaran, layout busa.
- **Casing elektronik:** alas dan tutup dengan lubang konektor, ekspor STL.
- **Garis dimensi otomatis:** ukuran tiap panel, flap, takik, dan slot tampil di layar, di PDF A3 berskala, dan di DXF pada layer terpisah.
- **Cek sebelum cetak:** peringatan untuk teks atau gambar yang terlalu dekat garis potong/lipat, resolusi rendah, dan teks terlalu kecil.
- **Ekspor:** PDF CMYK vektor, PDF (1:1, A4 bersambung, gambar kerja), DXF, SVG, CSV (RAB), STL.

| Koper | Casing elektronik |
| --- | --- |
| ![Koper](docs/koper.png) | ![Casing](docs/casing.png) |

## Teknologi

Electron, Three.js, manifold-3d (operasi solid di WebAssembly), esbuild. Penulis PDF, DXF, SVG, dan STL dibuat sendiri. Deteksi panel dan lipatan 3D dihitung langsung dari garis potong dan lipat.

## Unduh

Installer ada di halaman [Releases](https://github.com/IrfanTam/boxstudio/releases/latest). Kalau muncul peringatan saat pertama dibuka:

- **Windows:** klik **More info**, lalu **Run anyway**.
- **Mac:** buka aplikasinya sekali, lalu **System Settings** → **Privacy & Security** → **Open Anyway**.

## Menjalankan

Perlu Node.js. Di Windows, jalankan lewat Git Bash.

    npm install
    npm run build
    npm start

Tes perhitungan: `npm test`

## Batasan

- Pola dibuat dengan toleransi umum. Cetak dan rakit satu sampel sebelum produksi.
- "PDF cetak (desain)" berwarna RGB. Untuk percetakan gunakan "PDF CMYK (vektor)"; konversi warnanya pendekatan tanpa profil ICC, jadi minta proof dulu.
