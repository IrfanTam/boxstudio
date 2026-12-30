# BoxStudio

Aplikasi desktop untuk mendesain kardus, koper (hard case), dan casing elektronik: dari ukuran barang sampai file siap potong atau cetak 3D.

Dibuat oleh **PT Visi Rekayasa Nusantara**.

![Desain kardus](docs/kardus.png)

## Fitur

Satu proyek berisi satu jenis desain, dipilih di awal. Pengaturan dan ekspornya mengikuti jenis itu.

- **Kardus:** 14 model, dari RSC, mailer, dan tuck end sampai rigid box, box tentengan, gable, laci, gantungan rak, dan dinding ganda berpengunci, dengan pratinjau lipat 3D. Lubang tangan bisa ditambahkan di kardus besar.
- **Editor desain:** unggah dan atur banyak gambar sekaligus, grup, rata, samakan jarak, daftar elemen, bentuk, simbol kemasan, QR code, dan barcode EAN-13.
- **Isi dus:** sekat karton, dudukan karton, busa atau styrofoam dengan rongga sesuai alat dan takik jari, dan box kecil untuk aksesori yang letaknya bisa dipilih, terlihat di 3D.
- **Lembar karton:** pola disusun otomatis di satu lembar, lengkap dengan jumlah lembar yang dibutuhkan, PDF, dan DXF.
- **Kirim dan tumpuk:** perkiraan kekuatan tumpuk (rumus McKee), susunan di palet, dan isi kontainer 20 kaki, 40 kaki, dan 40 kaki High Cube.
- **Koper / hard case:** daftar potong panel, susunan di lembaran, layout busa, dan gambar busa 3 tampak.
- **Casing elektronik:** alas dan tutup dengan lubang konektor, ekspor STL.
- **Bahan terlihat di 3D:** gelombang E, B, C, dan BC flute, ivory dan duplex, serat multiplex, akrilik bening, serta filamen PLA, PETG, dan ABS dengan pilihan warna.
- **Garis dimensi otomatis:** ukuran tiap panel, flap, takik, dan slot tampil di layar, di PDF A3 berskala, dan di DXF pada layer terpisah.
- **Pintasan papan ketik:** pilih, geser, gambar kotak, lingkaran, garis, dan teks langsung dari keyboard. Tekan `?` untuk melihat daftarnya.
- **Cek sebelum cetak:** peringatan untuk teks atau gambar yang terlalu dekat garis potong/lipat, resolusi rendah, teks terlalu kecil, dan warna yang terlalu cerah untuk tinta.
- **Ekspor:** PDF CMYK vektor dengan standar warna FOGRA39, PDF (1:1, A4 bersambung, gambar kerja), DXF, SVG, CSV (RAB), STL.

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
