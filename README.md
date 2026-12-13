# Sekitar TeTangGa Bandung (Template Peta Interaktif Airbnb)

Peta SVG interaktif minimalis untuk memperkenalkan berbagai tempat menarik dalam *walking distance* di sekitar properti penginapan/Airbnb — awalnya dibuat untuk **TeTangGa Bandung** (`@tetangga.bandung`) dan kini dirancang agar mudah diduplikasi untuk Airbnb lain cukup lewat `config.json` + `daftar_POI.xlsx`.

## Fitur Utama
- **Peta SVG Minimalis Jalan Asli OpenStreetMap:** Berpusat pada ikon rumah berdenyut + handle Instagram klik-langsung.
- **Mode "Semua" Bersih (Ikon Saja) & Filter Kategori:** Di mode *"Semua"*, hanya tampil ikon-ikon mungil tepat di lokasi aslinya (bisa di-*pinch zoom* hingga 3× lebih dekat). Nama tempat muncul otomatis dengan penempatan 4-arah anti-tumpuk saat memilih filter kategori.
- **Animasi Berjalan, Jejak Kuning & Suara Kartun:** Karakter melangkah menyusuri jalan nyata dari rumah menuju POI pilihan lengkap dengan efek suara kartun (Web Audio API, 0 KB) + tombol *mute/unmute*, sambil memunculkan nama-nama jalan yang dilewati secara dinamis.
- **Detail POI & Stay-in-Place Exploration:** Kartu info berisi deskripsi singkat, jarak jalan kaki (km), foto tempat asli, dan tautan Google Maps. Saat kartu ditutup, kamera tetap di area tersebut agar pengunjung bebas menjelajah ikon sekitarnya.
- **Floating CTA Booking WhatsApp:** Tombol **"Booking Sekarang!"** melayang di kanan bawah layar.

---

## Cara Menambah / Mengubah / Menghapus POI (Otomatis Tanpa Coding!)

### Setup 1 Kali di GitHub (Hanya dilakukan pertama kali)
1. Buka repository GitHub Anda → klik tab **Settings** → **Pages**.
2. Di bagian **Build and deployment → Source**, ubah dari *Deploy from a branch* menjadi **GitHub Actions**.

### Update POI Kapan Saja (Cukup Upload Excel!)
1. Edit file `daftar_POI.xlsx` di komputer Anda (tambah baris baru, ubah deskripsi/kategori, atau hapus baris yang ingin dihilangkan). Kolom *Jarak dari Home* tidak perlu diisi karena dihitung otomatis.
2. *(Opsional, hanya jika memakai kategori baru yang belum ada ikonnya)* Upload file ikon `<nama_kategori>.png` (256×256 transparan) ke folder `assets/icons/`.
3. Buka repo GitHub di browser → klik **Add file → Upload files** → drag `daftar_POI.xlsx` yang baru → klik **Commit changes**.
4. **Selesai!** GitHub Actions (`.github/workflows/sync-and-deploy.yml`) otomatis menjalankan `scripts/sync_poi.py` untuk mengambil koordinat, alamat, foto thumbnail, rute jalan kaki, lalu langsung mem-publish website terbaru dalam **~1–2 menit**.

*(Untuk jalan manual secara lokal di komputer: `python scripts/sync_poi.py`, atau tambah `--refresh-osm` jika ingin memuat ulang seluruh jaringan jalan OSM.)*

---

## Cara Duplikasi Template Ini untuk Airbnb Lain (Cukup 4 Langkah!)
1. **Copy folder ini** ke folder proyek baru (mis. `sekitar_villa_dago`), lalu hapus folder `.git` dan isi `assets/thumbs/` di folder baru tersebut.
2. **Edit 1 file konfigurasi `config.json`:**
   - Ganti `propertyName`, `shortName`, `pageTitle`, `topBarText`, `igHandle`, `igUrl`, `whatsappNumber`, `whatsappMessage`, dan `colors` (warna utama & aksen properti baru).
   - Kosongkan `labelAnchorOverrides: {}` serta set `routing.homeRequireStreet: ""` dan `routing.patchTetanggaBandungOsm: false`.
3. **Ganti logo & daftar POI:**
   - Ganti `assets/favicon.png` dengan logo properti baru (128×128 px).
   - Isi `daftar_POI.xlsx` dengan baris `Home` (lokasi Airbnb baru) + daftar POI sekitarnya.
4. **Generate peta & rute otomatis:**
   ```bash
   python scripts/sync_poi.py
   ```
   Setelah selesai, buka `index.html` untuk cek hasil, lalu buat repo GitHub baru & aktifkan **GitHub Pages**!
