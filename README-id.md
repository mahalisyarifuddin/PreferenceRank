**English** | [Bahasa Indonesia](README-id.md)

# PreferenceRank
Pengurutan lebih baik, didukung oleh sains.

## Pendahuluan
PreferenceRank adalah alat yang serbaguna dan ilmiah untuk mengurutkan apa pun yang Anda sukai, terinspirasi oleh penyortir karakter/bias yang viral tetapi ditingkatkan dengan pendekatan yang lebih ketat. Urutkan karakter, makanan, film, atau tujuan wisata favorit Anda dengan presisi dan menyenangkan.

## Cara Kerja
PreferenceRank mengurutkan pilihan Anda dengan membandingkannya dalam pasangan. Ini menggunakan **sistem peringkat Elo**, khususnya varian **Bradley-Terry**, untuk memberikan skor pada setiap item berdasarkan pilihan Anda. Ini memberikan peringkat relatif dan transparan yang beradaptasi dengan setiap keputusan yang Anda buat. Skor memakai skala Elo/Bradley-Terry yang berpusat di 1000 dan ditampilkan di dalam **jendela tetap 0–2000**: bila daftar yang lebar mendorong skor teratas melewati 2000 atau terbawah di bawah 0, setiap simpangan dari 1000 dimampatkan dengan satu faktor yang sama, sehingga rata-rata tetap 1000, urutan dan besar setiap jarak tetap terjaga, dan ekor yang lebih lebar mendarat tepat di tepi jendela. Lihat bagian "Mode Peringkat" untuk detail lebih lanjut tentang metode perbandingan.

## Mode Peringkat
PreferenceRank menawarkan dua mode berbeda untuk mengurutkan pilihan Anda:

- **Peringkat Penuh (Bawaan):** Menggunakan sistem round-robin yang komprehensif (Pertarungan = N(N-1)/2). Menanyakan setiap pasangan tepat satu kali dan hanya menghitung suara tersebut (seri berarti masing-masing mendapat setengah kemenangan). Ini menjamin cakupan, bukan konsistensi preferensi. Terbaik untuk daftar kecil (<20 pilihan).

- **Peringkat Cepat:** Menggunakan **Ford-Johnson** untuk pembuatan pasangan yang efisien dan tanpa duplikat, dikombinasikan dengan **kemenangan transitif bayangan** untuk akurasi yang unggul.

### Analisis Algoritma
Berdasarkan analisis perbandingan terhadap **168 provider pengurutan yang terdaftar** (lihat [ANALYSIS-id.md](ANALYSIS-id.md)), **Ford-Johnson** tetap menjadi **titik lutut produksi** yang praktis untuk pemeringkatan preferensi manusia dengan akurasi tinggi tanpa perbandingan yang redundan. Suite ini kini mencakup provider profil tetap **VQSort (model u64/AVX2)** di samping tiga ekspansi web (25 + 1 + 24 provider), yang terbaru menambahkan 24 algoritme perbandingan — mulai dari barisan celah Shellsort dan pengurutan heap-meldable hingga Drop-Merge, Vergesort, Neatsort, 3-way Powersort, dan Pairwise Sorting Network. VQSort lolos audit ketepatan independen, tetapi barisnya mengukur perbandingan manusia yang diserialkan—bukan throughput SIMD; sumber dan batasan fidelitas didokumentasikan dalam catatan riset. Studi web khusus **LSD dan MSD radix sort** (di luar model perbandingan, wall-clock saja) beserta implementasi dan penyegaran tolok ukur suite penuh telah disatukan di [ANALYSIS.md](ANALYSIS.md) §4 — titik lutut produksi tidak berubah.

**Perbandingan (N=100):**
| Algoritme | Rata-rata Pertempuran | Rata-rata Kendall Tau |
|-----------|-------------|-----------------|
| Budgeted Merge Sort | 520.00 | 0.9619 |
| **Ford-Johnson (Quick)** | 527.02 | 1.0000 |
*Peringkat Cepat mengurangi jumlah pertarungan hingga sekitar 89% dibandingkan dengan Peringkat Penuh, sekaligus tetap mempertahankan akurasi peringkat yang tinggi. Algoritma yang menghasilkan perbandingan ganda dikecualikan dari proses produksi untuk memastikan efisiensi pengguna yang maksimal.*

Tolok ukur membandingkan hasil dengan urutan acuan yang konsisten; angka ini bukan jaminan akurasi untuk pilihan manusia yang berubah atau membentuk siklus.

### Analisis Pencarian
Kami juga menganalisis efisiensi algoritma pencarian dalam konteks operasi berbasis perbandingan. Pencarian biner mencapai efisiensi logaritmik ($O(\log N)$), secara signifikan mengungguli pencarian linear ($O(N)$) seiring bertambahnya ukuran daftar, yang sangat penting untuk algoritma seperti Binary Insertion Sort. Tolok ukur terperinci untuk N=10, 100, dan 1000 dapat ditemukan di [ANALYSIS-id.md](ANALYSIS-id.md).

## Rincian Teknis
PreferenceRank menggunakan **algoritma Minorization-Maximization (MM)** untuk menemukan Estimasi Kemungkinan Maksimum (MLE) bagi model Bradley-Terry. Pendekatan iteratif ini memastikan konvergensi yang terjamin dan penghitungan skor yang efisien (O(N²) per iterasi), menjaga akurasi dan stabilitas bahkan untuk kumpulan data yang lebih besar tanpa beban komputasi operasi matriks.

Berdasarkan **analisis titik lutut**, ambang konvergensi ditetapkan ke 1e-7. Nilai ini memberikan pengurangan rata-rata ~43% dalam jumlah iterasi dibandingkan dengan presisi yang lebih tinggi (1e-12) sambil memastikan kesalahan log-strength tetap berada di bawah ambang batas yang mempengaruhi pembulatan skor Elo integer.

## Mulai Cepat
1. Unduh file `PreferenceRank.html` dari repositori.
2. Buka file tersebut di peramban web modern apa pun.
3. Mulai urutkan preferensi Anda!

## Fitur Utama
- **Input Fleksibel**: Urutkan apa saja—karakter, makanan, film, tujuan wisata, dan lainnya.
- **Dua Mode Peringkat**: Pilih antara "Peringkat Penuh" yang komprehensif atau "Peringkat Cepat" yang cerdas (lihat detail di atas).
- **Penilaian Ilmiah**: Menggunakan sistem peringkat Elo Bradley-Terry untuk hasil yang akurat.
- **Estimasi Ketidakpastian**: Memvisualisasikan kepercayaan peringkat dengan detail "Rentang Peringkat" dan "Interval Kepercayaan (IK)", tersedia di mode **Peringkat Cepat** dan **Peringkat Penuh**. Untuk lebih dari 64 pilihan, skor ditampilkan terlebih dahulu; gunakan tombol estimasi ketidakpastian bila diperlukan.
- **Jumlah Pertandingan**: Lihat jumlah pertarungan yang diikuti setiap pilihan untuk wawasan lebih mendalam.
- **Nilai Huruf**: Sistem nilai huruf opsional (S, A, B, C, D, E, F) yang dipotong pada kuantil daftar dengan **median tepat di batas B/C**, sehingga separuh terbaik daftar bernilai B ke atas dan separuh terbawah C ke bawah. Separuh atas memakai potongan normal (≈2 / 14 / 34) dan ekor bawah dilebarkan (22 / 15 / 10 / 3) agar E selalu lebih banyak daripada F bahkan pada daftar 20 item; daftar di bawah delapan item kembali memakai tangga Elo absolut 250 poin.
- **Urungkan dan Seri**: Membatalkan pilihan terakhir Anda dengan mudah atau mengizinkan hasil seri dalam peringkat.
- **Ringan**: Sebuah file HTML tunggal tanpa dependensi eksternal, membuatnya portabel dan cepat.
- **Opsi Tema**: Pilih antara tema terang, gelap, atau otomatis untuk pengalaman yang dipersonalisasi.
- **Pintasan Papan Ketik**: Gunakan pintasan papan ketik untuk pemilihan yang lebih cepat selama pemeringkatan.
- **Penyimpanan Sesi**: Pesan status menunjukkan apakah peramban berhasil menyimpan kemajuan Anda secara lokal. Jika gagal, Anda tetap dapat menyelesaikan sesi, tetapi jangan tutup tab sebelum menyalin hasil.
- **Salin Hasil**: Salin tabel peringkat akhir Anda ke papan klip dengan mudah dengan satu klik.
- **Dukungan Multi-bahasa**: Tersedia dalam bahasa Inggris dan Bahasa Indonesia.

## Kustomisasi
PreferenceRank bersifat sumber terbuka, memungkinkan Anda untuk memodifikasi dan menyesuaikannya sesuai kebutuhan. Ubah algoritma, desain ulang antarmuka, atau tambahkan fungsionalitas baru—semuanya terserah Anda.

## Lisensi
Proyek ini dilisensikan di bawah Lisensi MIT. Lihat file `LICENSE` untuk detailnya.

## Verifikasi untuk kontributor
Gunakan Node.js 22 dari direktori utama repositori:

```sh
cd verify
npm ci
npm run verify
```

## Kontribusi
Kontribusi sangat disambut! Jangan ragu untuk melakukan fork pada repositori dan kirimkan pull request. Untuk perubahan besar, silakan buka issue terlebih dahulu untuk mendiskusikan ide Anda.

## Umpan Balik
Jika Anda memiliki umpan balik atau saran, silakan hubungi melalui bagian Issues di repositori.
