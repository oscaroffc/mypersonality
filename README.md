# My Personality Profile — GitHub Pages edition

Website statis untuk menampilkan hasil dari 18 sistem personality. Halaman publik dapat dibuka siapa saja; halaman pengelolaan tetap berada di `/admin` dan tidak ditampilkan di navigasi.

## Perubahan penting pada versi ini

- Website dipublikasikan melalui **GitHub Pages**.
- Data hasil tes dan gambar disimpan langsung ke folder `database/` di repository GitHub.
- Setiap kali tombol **Save result** ditekan, Cloudflare Worker membuat satu commit Git ke repository yang sama.
- Semua pengunjung membaca `database/manifest.json` dan gambar yang sama dari GitHub Pages. Data tidak lagi disimpan sebagai sumber utama di LocalStorage masing-masing HP.
- Admin dapat mengedit, mengganti gambar, dan menghapus hasil.
- **Download backup ZIP** hanya untuk cadangan; tidak perlu ekstrak dan deploy ulang setelah mengedit.
- Tidak membutuhkan Node.js, npm, proses build, VPS, atau database eksternal.

> Catatan arsitektur: GitHub Pages adalah hosting statis, jadi JavaScript website tidak dapat menulis ke repository secara langsung dengan aman. Proyek ini memakai Cloudflare Worker sebagai perantara kecil. GitHub Personal Access Token dan password admin hanya disimpan sebagai secret di Cloudflare, tidak ditanam di halaman publik. Worker memakai GitHub REST Git Database API untuk membuat commit perubahan.

## Isi proyek

```text
my-personality-profile/
├── index.html
├── styles.css
├── app.js
├── config.js                 # Isi URL Cloudflare Worker di sini
├── .nojekyll
├── 404.html                  # Fallback agar URL /admin tetap bisa dibuka di GitHub Pages
├── database/
│   ├── manifest.json
│   └── 18 folder sistem personality
├── vendor/
│   ├── react.production.min.js
│   └── react-dom.production.min.js
└── worker/
    ├── index.js              # API penyimpan ke GitHub
    └── wrangler.toml         # Konfigurasi deploy via Wrangler
```

## A. Buat repository dan aktifkan GitHub Pages

1. Buat repository baru bernama `my-personality-profile`.
2. Untuk GitHub Free, pilih **Public**. GitHub Pages pada akun Free memerlukan repository publik. Semua hasil personality yang dimasukkan ke `database/` memang akan menjadi konten publik, sesuai tujuan website ini. Jangan simpan alamat rumah, nomor telepon, password, atau informasi privat di database.
3. Ekstrak ZIP ini. Unggah **isi folder** `my-personality-profile` ke root repository, sehingga `index.html` berada langsung di halaman utama repository, bukan di dalam folder tambahan.
4. Di repository, buka **Settings → Pages**.
5. Pada **Build and deployment**, pilih **Deploy from a branch**.
6. Pilih branch `main` dan folder `/(root)`, lalu tekan **Save**.
7. Tunggu sampai GitHub menampilkan alamat website. Untuk repository project, format umumnya `https://USERNAME.github.io/my-personality-profile/`.

Setelah file didorong ke branch publik yang dipilih, GitHub Pages akan menerbitkan ulang situs dari branch/folder tersebut.

## B. Buat GitHub token untuk Worker

1. Buka GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. Buat token baru dan batasi **Repository access** hanya ke repository `my-personality-profile`.
3. Pada **Repository permissions**, pilih **Contents: Read and write**. Metadata biasanya tetap Read-only.
4. Buat token dan salin nilainya. Jangan kirim token ini ke chat, jangan masukkan ke `config.js`, dan jangan unggah ke repository.

Token ini hanya akan disimpan sebagai Cloudflare secret.

## C. Deploy Cloudflare Worker

1. Buka Cloudflare Dashboard → **Workers & Pages** → **Create** → **Worker**.
2. Beri nama misalnya `my-personality-profile-api`.
3. Setelah Worker dibuat, pilih **Edit code**.
4. Buka file `worker/index.js` dari ZIP ini, salin seluruh isinya, lalu tempel menggantikan kode Worker bawaan. Tekan **Deploy**.
5. Buka Worker → **Settings → Variables and Secrets**.
6. Tambahkan empat variable biasa (Text):

| Name | Value |
|---|---|
| `GITHUB_OWNER` | Username GitHub Anda |
| `GITHUB_REPO` | `my-personality-profile` |
| `GITHUB_BRANCH` | `main` |
| `ALLOWED_ORIGIN` | `https://USERNAME.github.io` |

`ALLOWED_ORIGIN` hanya berisi origin/domain, tanpa `/my-personality-profile/`. Kalau memakai custom domain, isi origin custom domain tersebut, misalnya `https://profil.example.com`.

7. Tambahkan tiga **Secret** (bukan Text variable):

| Name | Value |
|---|---|
| `GITHUB_TOKEN` | Fine-grained token yang dibuat pada bagian B |
| `ADMIN_PASSWORD` | Password untuk masuk ke `/admin` |
| `SESSION_SECRET` | Kunci acak panjang untuk menandatangani sesi admin |

Isi `ADMIN_PASSWORD` dengan password admin baru yang panjang dan unik. Jangan gunakan password yang mudah ditebak. Untuk `SESSION_SECRET`, Anda bisa membuat nilai acak di Termux dengan perintah `openssl rand -hex 32`, lalu salin hasilnya ke secret Cloudflare.

8. Simpan perubahan dan deploy ulang Worker jika dashboard memintanya.
9. Buka alamat Worker, biasanya berakhiran `.workers.dev`, lalu tambahkan `/health`. Jika konfigurasi dan deploy berhasil, responsnya berupa JSON dengan `"ok": true`.

## D. Hubungkan website ke Worker

1. Buka file `config.js` di repository GitHub.
2. Ganti nilai kosong `API_URL` dengan alamat Worker Anda, contoh:

   ```js
   window.APP_CONFIG = {
     API_URL: 'https://my-personality-profile-api.NAMA-AKUN.workers.dev'
   };
   ```

   Jangan tambahkan garis miring `/` di bagian akhir URL.
3. Simpan perubahan ke branch `main`.
4. Buka kembali website GitHub Pages setelah deployment selesai.

## E. Cara menggunakan

- Website publik: buka alamat GitHub Pages.
- Admin: buka alamat yang sama lalu tambahkan `/#/admin`.
- Masukkan `ADMIN_PASSWORD` yang disetel di Cloudflare.
- Pilih salah satu dari 18 sistem, masukkan hasil dan deskripsi, lalu tekan **Save result**.
- Untuk mengubah hasil, pilih sistem yang sama, edit isinya, lalu simpan lagi.
- Untuk menghapus hasil, pilih sistemnya lalu tekan **Delete result**.
- **Download backup ZIP** mengunduh salinan semua data yang saat itu dimuat pada halaman admin.

Sesudah penyimpanan berhasil, Worker membuat commit ke repository. GitHub Pages lalu menerbitkan perubahan branch tersebut. Saat deployment GitHub Pages selesai, hasil yang sama akan tampil kepada pengunjung di HP, PC, dan perangkat lainnya.

## Catatan keamanan dan data

- Repository dan website Pages bersifat publik. Isi `database/` memang ditujukan untuk dibaca pengunjung.
- Jangan pernah menaruh `GITHUB_TOKEN`, `ADMIN_PASSWORD`, atau `SESSION_SECRET` di `config.js`, `app.js`, HTML, atau file lain di repository.
- Password admin diperiksa di Worker, bukan di JavaScript publik. Sesi admin berlaku 6 jam dan disimpan sementara di tab/browser.
- Token GitHub Worker hanya perlu akses Contents pada satu repository.
- Jika Worker mengembalikan error `401`, periksa secret token/password dan login kembali. Jika `409`, periksa apakah ada commit lain ke branch pada saat yang sama.
- Cloudflare Worker adalah layanan perantara serverless; Anda tidak perlu mengelola VPS atau menjalankan server Node.js sendiri.

## Catatan teknis

GitHub REST Git Database API dipakai untuk membuat blob, tree, commit, lalu memperbarui referensi branch. Semua perubahan satu hasil disatukan ke satu commit. Setelah branch diperbarui, GitHub Pages membangun situs dari branch sumber.
