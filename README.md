# Sekitar TeTangGa Bandung

Peta interaktif minimalis untuk memperkenalkan berbagai tempat menarik dalam *walking distance* di sekitar **TeTangGa Bandung** (`@tetangga.bandung`).

## Fitur Utama
- **Peta SVG Minimalis Jalan Asli Bandung:** Berpusat di `@tetangga.bandung` dengan 34 tempat menarik di sekitarnya.
- **Filter Kategori:** Filter cepat (*Semua, Kopi, Makan, Kue & Jajan, Belanja, Taman, Masjid, Apotek*).
- **Animasi Berjalan & Jejak Kuning:** Karakter berjalan menyusuri jalan asli dari TeTangGa Bandung ke POI pilihan sambil memunculkan nama jalan yang dilewati secara dinamis.
- **Efek Suara Kartun (Web Audio API):** Suara klik, langkah kaki kartun yang sinkron dengan animasi, dan nada tiba (dilengkapi tombol *mute/unmute*).
- **Detail POI & Google Maps Snippet:** Menampilkan deskripsi singkat, jarak jalan kaki (km), foto tempat, dan tautan Google Maps (otomatis membuka aplikasi di HP atau web di PC).
- **Floating CTA Booking WhatsApp:** Tombol **"Booking Sekarang!"** melayang di kanan bawah layar.

## Cara Menambah atau Mengubah POI
1. Edit file `daftar_POI.xlsx` (tambah/ubah kolom *Display Name*, *Deskripsi singkat*, *Kategori*, dan *Link Google Maps*).
2. Jika memakai kategori baru, tambahkan file ikon `<nama_kategori>.png` (256×256 transparan) ke folder `assets/icons/`.
3. Jalankan skrip pembaruan otomatis:
   ```bash
   python scripts/sync_poi.py
   ```
4. Commit dan push perubahan ke GitHub — GitHub Pages akan memperbarui situs otomatis.
