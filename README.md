# Volta Tennis Club — Sistem Informasi Manajemen Berbasis Web

Aplikasi web **Sistem Informasi Manajemen Volta Tennis Club** yang dibangun dengan **React + Vite + Tailwind CSS v4** pada sisi frontend dan **Express.js + MySQL (InnoDB)** pada sisi backend, lengkap dengan autentikasi **JWT**, verifikasi **OTP**, serta kontrol akses berbasis peran (*Role-Based Access Control*).

Proyek ini dikembangkan untuk mendigitalisasi operasional harian klub tenis—mulai dari publikasi informasi klub, pendaftaran anggota, pembelian paket latihan, verifikasi pembayaran, penjadwalan sesi latihan & pelatih, hingga penanganan kondisi hujan di lapangan outdoor secara transparan dan terukur.

---

## 1. Gambaran Umum & Tujuan Proyek

Sebelumnya, pengelolaan jadwal latihan, kuota sesi anggota, verifikasi bukti transfer, dan penanganan sesi terkendala hujan rentan mengalami bentrok jadwal, selisih pencatatan kuota, dan kurangnya transparansi antara pengurus, pelatih, dan anggota.

Sistem ini hadir untuk menyediakan satu platform terpadu bagi seluruh aktor klub:

- **Pengunjung (Publik):** Melihat profil klub, galeri kegiatan, berita terbaru, katalog paket resmi (*Official Rate Card*), serta jadwal operasional basecamp.
- **Member (Anggota):** Mendaftar akun dengan verifikasi OTP, membeli paket latihan, mengunggah bukti transfer, memesan/membatalkan/mengubah jadwal sesi latihan, serta memantau sisa kuota dan riwayat pembayaran secara real-time.
- **Pelatih (Coach):** Mengatur ketersediaan jadwal mengajar, melihat daftar sesi mengajar yang ditugaskan, dan melaporkan penyelesaian sesi termasuk pelaporan kondisi hujan.
- **Admin (Pengurus Klub):** Mengelola member, pelatih, lapangan & jam operasional basecamp, katalog paket resmi, memverifikasi pembayaran, menugaskan/mengganti pelatih, memverifikasi laporan sesi & pengembalian kuota hujan, membuat tautan undangan privat, serta memperbarui konten landing page.

---

## 2. Fitur Utama per Peran

### Halaman Publik & Autentikasi
- **Landing Page (`/`)**: Menampilkan informasi klub, Galeri Media, Berita & Kegiatan, *Official Rate Card*, dan jadwal operasional basecamp.
- **Registrasi Member (`/register`)**: Validasi kata sandi minimal 8 karakter dengan verifikasi **OTP 6 digit** ke email, lalu otomatis masuk ke dashboard menggunakan JWT.
- **Login Multi-Peran (`/login`)**: Mendukung masuk menggunakan **email atau nomor HP** dan mengarahkan otomatis sesuai peran (`admin`, `coach`, `member`).
- **Lupa Kata Sandi (`/forgot-password`)**: Pengiriman kode OTP melalui **Email (SMTP)** atau **WhatsApp (Fonnte)** dengan respons *anti-enumeration*.
- **Setup Admin Awal (`/admin-setup`)**: Pembuatan akun Admin pertama kali menggunakan kunci rahasia server (`ADMIN_SETUP_KEY`).
- **Registrasi Undangan Privat (`/admin/invite`, `/coach/invite`)**: Pendaftaran tertutup akun Admin dan Pelatih menggunakan token undangan sekali pakai yang dibuat oleh Admin.

### Dashboard Member
- **Ringkasan Dashboard (`/dashboard`)**: Informasi paket aktif, sisa kuota sesi, dan jadwal latihan terdekat.
- **Katalog Paket & Pembayaran (`/dashboard/rate-card`, `/dashboard/my-dues`)**: Pemesanan paket latihan, unggah bukti transfer, pemantauan status verifikasi, dan unggah ulang bukti jika ditolak Admin.
- **Booking Sesi Latihan (`/dashboard/booking`)**: Pemilihan paket aktif, lokasi (*Basecamp* / *Out Basecamp*), tanggal, jam, pelatih, serta kelas *Junior Group* (maksimal 13 peserta per sesi).
- **Sesi Latihan Saya (`/dashboard/my-bookings`)**: Tampilan **Daftar** dan **Kalender Bulanan**, filter status, reschedule, serta pembatalan sesi sesuai aturan H-24 jam.
- **Daftar Pelatih & Profil (`/dashboard/our-coaches`, `/dashboard/profile`)**: Melihat profil pelatih aktif, memperbarui profil/foto pribadi, dan membaca notifikasi sistem.

### Dashboard Pelatih (Coach)
- **Jadwal Ketersediaan (`/dashboard/coach-schedule`)**: Mengatur ketersediaan hari dan jam mengajar.
- **Sesi Mengajar Saya (`/dashboard/coach-sessions`)**: Memantau daftar sesi yang ditugaskan dan mengirim laporan penyelesaian sesi (normal maupun terdampak hujan).

### Dashboard Admin
- **Dashboard Operasional (`/dashboard`)**: Lima kartu KPI operasional (Anggota aktif, Sesi terjadwal, Sesi hari ini, Pembayaran tertunda, Pelatih aktif) dan grafik volume sesi latihan 7 hari.
- **Verifikasi Pembayaran (`/dashboard/dues`)**: Empat kartu KPI keuangan (*Belum Lunas*, *Sudah Lunas*, *Total Transaksi*, *Pemasukan Lunas*), pratinjau bukti transfer melalui *signed URL*, serta aksi konfirmasi lunas atau penolakan dengan alasan.
- **Semua Sesi Latihan (`/dashboard/all-bookings`)**: Pemantauan seluruh sesi (tampilan kartu rinci & tabel ringkas), penugasan/penggantian pelatih dengan pemeriksaan bentrok jadwal & jeda antar lokasi, serta verifikasi akhir laporan sesi & pengembalian kuota hujan.
- **Kelola Member (`/dashboard/members`)**: Pencarian member, aktivasi/nonaktivasi akun, pemantauan paket, dan penyesuaian kuota sesi.
- **Kelola Pelatih (`/dashboard/coaches`)**: Pengelolaan profil, spesialisasi, pengalaman, status aktif, dan pengecekan jadwal pelatih.
- **Kelola Lapangan & Operasional (`/dashboard/courts`)**: Pengaturan lapangan (*Basecamp* / *Out Basecamp*), jam operasional harian basecamp, dan jadwal pelatih bertugas.
- **Kelola Paket Resmi (`/dashboard/packages`)**: Pengelolaan *Official Rate Card* (harga, jumlah sesi, durasi, kategori, dan kebijakan paket).
- **Kelola Undangan Privat (`/dashboard/invites`)**: Pembuatan dan pengelolaan tautan undangan sekali pakai berbatas waktu untuk Admin maupun Pelatih.
- **Konten Landing Page (`/dashboard/landing-content`)**: Pengelolaan item **Galeri Media** dan **Berita & Kegiatan** beserta unggah media.

---

## 3. Aturan Bisnis & Keamanan Utama

- **Kebijakan Penjadwalan & Kapasitas:**
  - Pemesanan sesi baru wajib minimal **H-5 jam** sebelum jadwal dimulai.
  - Pembatalan atau penjadwalan ulang (*reschedule*) oleh Member wajib minimal **H-24 jam** sebelum sesi dimulai agar kuota dikembalikan.
  - Validasi kapasitas lapangan serentak, pencegahan jadwal bentrok, jeda antar sesi *Out Basecamp* minimal **60 menit**, serta batas kuota **13 peserta** untuk sesi *Junior Group*.
- **Kebijakan Hujan Lapangan Outdoor (*Outdoor Rain Policy* — 3 Tingkat):**
  - **Hujan < 15 menit (`free_rain`):** Sesi dibatalkan tanpa biaya; kuota **`+1.0` sesi** dikembalikan setelah verifikasi Admin.
  - **Hujan 15–30 menit (`half_rain`):** Pelatih melaporkan kondisi hujan 15–30 menit; setelah penyelesaian biaya setengah sesi diverifikasi Admin, kuota **`+1.0` sesi** dipulihkan.
  - **Hujan > 30–60 menit / Sesi Normal (`full`):** Sesi dihitung terlaksana penuh (`1.0` sesi terpotong).
- **Keamanan Aplikasi & Transaksi:**
  - Kata sandi di-hash menggunakan `bcryptjs` (minimal **8 karakter**) dan sesi dijaga menggunakan **JWT** dengan klaim versi sandi (`pv`).
  - OTP 6 digit dibangkitkan menggunakan CSPRNG (`crypto.randomInt`), disimpan di tabel `otp_verifications` dengan masa berlaku **5 menit** dan batas **5 percobaan**.
  - Proteksi *rate limiting* global API dan khusus endpoint autentikasi/OTP, validasi tipe & ukuran upload file (`multer`), serta header keamanan HTTP dasar.
  - Bukti pembayaran disimpan secara privat di `backend/uploads/proofs/` dan hanya dapat diakses melalui **HMAC signed URL** yang berlaku **15 menit**.
  - Perubahan kuota, booking, dan verifikasi pembayaran dijalankan secara atomik menggunakan transaksi **MySQL InnoDB** (`withTransaction` & `FOR UPDATE`).

---

## 4. Tech Stack & Arsitektur

### Frontend (`src/`)
- **Framework & Build Tool:** React 19, Vite 8 (`base: '/volta-tenis-club/'`)
- **Styling & UI:** Tailwind CSS v4 (`@tailwindcss/vite`), `react-icons`
- **Routing & Utilitas:** React Router v7 (`react-router-dom`), `date-fns`
- **Linter:** `oxlint`

### Backend API (`backend/`)
- **Runtime & Framework:** Node.js (`>= 22.12.0`, ES Modules), Express.js 4
- **Database Driver:** `mysql2` (Connection Pool + Transaksi InnoDB)
- **Autentikasi & Keamanan:** `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv`, custom `rateLimit` & `uploadSecurity`
- **Upload & Pengiriman OTP:** `multer`, `nodemailer` (SMTP), integrasi API WhatsApp **Fonnte**
- **Pengujian:** Node.js native test runner (`node --test`)

### Shared Module (`shared/`)
- Modul utilitas bersama (`bookingTime.js`, `courtCapacity.js`) untuk menjaga konsistensi aturan waktu booking dan kapasitas lapangan antara frontend dan backend.

### Database (`backend/schema.sql`)
- **DBMS:** MySQL / MariaDB (Engine InnoDB, charset `utf8mb4`), terdiri dari **13 tabel aktif**:
  `users`, `courts`, `club_settings`, `packages`, `member_packages`, `dues`, `payments`, `bookings`, `junior_group_sessions`, `coach_schedules`, `invite_tokens`, `notifications`, dan `otp_verifications`.

---

## 5. Struktur Folder Proyek

```text
volta-tenis-club/
├── public/                     # Aset statis publik
├── shared/                     # Utilitas domain bersama (waktu booking & kapasitas lapangan)
│   ├── bookingTime.js
│   └── courtCapacity.js
├── src/                        # Kode sumber Frontend (React + Vite)
│   ├── assets/                 # Gambar & media antarmuka
│   ├── components/             # Komponen reusable (common, layout, dashboard, dll.)
│   ├── config/                 # Konfigurasi base URL API & helper aset
│   ├── contexts/               # React Context (AuthContext, notifikasi, dll.)
│   ├── guards/                 # PrivateRoute & RoleRoute (RBAC frontend)
│   ├── hooks/                  # Custom React hooks
│   ├── pages/
│   │   ├── public/             # LandingPage, Login, Register, ForgotPassword, AdminSetup, Invite
│   │   ├── dashboard/          # Halaman operasional Admin, Coach, dan Member
│   │   └── NotFoundPage.jsx
│   ├── services/               # Klien REST API per modul fitur
│   ├── utils/                  # Konstanta, formatter, helper tampilan
│   ├── App.jsx                 # Definisi seluruh route aplikasi
│   └── main.jsx                # Entry point React
├── backend/                    # Kode sumber Backend API (Express.js + MySQL)
│   ├── scripts/
│   │   └── initDb.js           # Skrip inisialisasi schema, migrasi kolom & seeding data awal
│   ├── src/
│   │   ├── config/             # Konfigurasi koneksi & pool MySQL (db.js)
│   │   ├── middleware/         # Middleware autentikasi JWT, RBAC, & rate limiting
│   │   ├── routes/             # 13 modul route REST API (auth, users, bookings, dues, dll.)
│   │   ├── services/           # Logika domain transaksi booking (bookingDomain.js)
│   │   ├── utils/              # Kebijakan booking, OTP, signed proof URL, validasi, mapper
│   │   └── server.js           # Entry point Express server
│   ├── test/                   # 11 berkas unit test otomatis (`node --test`)
│   ├── uploads/                # Direktori penyimpanan file lokal (avatars, landing, proofs)
│   ├── schema.sql              # Skema DDL 13 tabel MySQL
│   ├── .env.example            # Template konfigurasi environment backend
│   └── package.json
├── .env.example                # Template konfigurasi environment frontend
├── vite.config.js              # Konfigurasi Vite, base path, dan dev proxy ke backend
├── package.json                # Dependensi & skrip frontend
└── README.md                   # Dokumentasi utama proyek
```

---

## 6. Prasyarat (Prerequisites)

Pastikan lingkungan komputer Anda telah memiliki:

- **Node.js** versi `>= 22.12.0` dan **npm** (cek dengan `node -v` dan `npm -v`)
- **MySQL / MariaDB** (disarankan menggunakan **XAMPP Control Panel** atau instalasi MySQL lokal)
- *(Opsional untuk OTP nyata)* Kredensial **SMTP Email** (mis. Gmail App Password) dan/atau token **Fonnte WhatsApp**

---

## 7. Panduan Instalasi & Menjalankan Proyek (Lokal)

### Langkah 1 — Clone Repository & Instal Dependensi

```bash
git clone <url-repository-anda>
cd volta-tenis-club

# Instal dependensi frontend (folder root)
npm install

# Instal dependensi backend
cd backend
npm install
cd ..
```

### Langkah 2 — Nyalakan MySQL & Konfigurasi Environment (`.env`)

1. Jalankan layanan **MySQL** (dan Apache jika ingin membuka phpMyAdmin) melalui **XAMPP Control Panel**.
2. Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan nilainya:

```env
PORT=5000
CORS_ORIGIN=http://localhost:5173

# Konfigurasi MySQL (sesuaikan port: 3306 default MySQL atau 3307 jika XAMPP memakai 3307)
DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=root
DB_PASSWORD=
DB_NAME=volta-tenis-club

# Wajib minimal 32 karakter acak (buat dua nilai yang berbeda!)
JWT_SECRET=<string_acak_minimal_32_karakter>
JWT_EXPIRES_IN=7d
ADMIN_SETUP_KEY=<string_acak_minimal_32_karakter>

# Opsional: secret terpisah untuk HMAC signed URL bukti transfer
PROOF_SIGNING_SECRET=

# Opsional: set ke 1 jika berada di belakang reverse proxy (Nginx/Cloudflare)
TRUST_PROXY=

# Konfigurasi OTP (Email SMTP & Fonnte WhatsApp)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
FONNTE_TOKEN=
OTP_DEV_MODE=false

# Simulasi pembayaran demo (hanya non-production)
ALLOW_SIMULATED_PAYMENTS=false
```

Untuk membuat string acak yang kuat untuk `JWT_SECRET` dan `ADMIN_SETUP_KEY`, jalankan perintah berikut dua kali (gunakan hasil berbeda untuk masing-masing):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

3. Salin `.env.example` di folder root menjadi `.env` untuk konfigurasi frontend:

```env
# Kosongkan saat pengembangan lokal agar menggunakan Vite proxy (/api -> http://localhost:5000)
VITE_API_URL=
VITE_ALLOW_SIMULATED_PAYMENTS=false
```

> **Catatan keamanan:** Jangan pernah menyimpan file `.env` atau nilai secret asli ke repository Git.

### Langkah 3 — Inisialisasi Database & Data Awal

Jalankan skrip inisialisasi database berikut dari folder `backend/`:

```bash
cd backend
npm run db:init
```

Skrip `npm run db:init` akan secara otomatis:
- Membuat database sesuai `DB_NAME` dan menjalankan `backend/schema.sql` (13 tabel).
- Menerapkan migrasi kolom secara idempoten.
- Mengisi data awal (*seeding*) untuk konfigurasi jadwal basecamp (`club_settings`), daftar lapangan default (`courts`), dan katalog paket resmi (`packages`).

*(Alternatif manual: Anda juga dapat mengimpor `backend/schema.sql` melalui phpMyAdmin, namun tetap disarankan menjalankan `npm run db:init` agar data awal paket, lapangan, dan jadwal basecamp terisi otomatis.)*

### Langkah 4 — Menjalankan Server Backend & Frontend

Buka **dua terminal terpisah**:

- **Terminal 1 — Backend API (port `5000`):**
  ```bash
  cd backend
  npm run dev
  ```
  Verifikasi server berjalan dengan membuka `http://localhost:5000/api/health` (harus mengembalikan `{"status":"ok","database":"mysql"}`).

- **Terminal 2 — Frontend Vite (port `5173`):**
  ```bash
  npm run dev
  ```
  Buka aplikasi di browser pada alamat:
  `http://localhost:5173/volta-tenis-club/`

*(Karena `vite.config.js` menggunakan `base: '/volta-tenis-club/'`, Vite otomatis mem-proxy seluruh permintaan `/api` dan `/uploads` ke `http://localhost:5000` saat mode pengembangan.)*

### Langkah 5 — Setup Akun Admin Pertama Kali

1. Setelah backend & frontend aktif, buka `http://localhost:5173/volta-tenis-club/admin-setup`.
2. Masukkan data Admin pertama beserta nilai `ADMIN_SETUP_KEY` yang telah Anda isi di `backend/.env`.
3. Setelah akun Admin pertama dibuat, halaman setup otomatis terkunci dan pendaftaran Admin/Pelatih tambahan dilakukan melalui menu **Kelola Undangan Privat** (`/dashboard/invites`).

---

## 8. Konfigurasi OTP & Pembayaran

- **Pengiriman OTP:**
  - Registrasi Member memerlukan konfigurasi SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
  - Lupa Kata Sandi mendukung saluran Email (SMTP) maupun WhatsApp (`FONNTE_TOKEN`).
  - Untuk pengujian lokal tanpa kredensial SMTP/Fonnte, Anda dapat mengatur `OTP_DEV_MODE=true` di `backend/.env` sehingga kode OTP dicetak di log terminal backend. **Pastikan `OTP_DEV_MODE=false` di lingkungan produksi.**
- **Bukti Pembayaran Privat:**
  - File bukti transfer disimpan di `backend/uploads/proofs/` dan hanya dapat dibuka melalui tautan bertanda tangan HMAC yang berlaku **15 menit**. Jika tautan kedaluwarsa, muat ulang halaman untuk mendapatkan tautan tanda tangan baru atau unggah ulang bukti jika diperlukan.
- **Simulasi Pembayaran Demo:**
  - Dinonaktifkan secara default. Untuk pengujian lokal non-production, aktifkan `ALLOW_SIMULATED_PAYMENTS=true` di `backend/.env` dan `VITE_ALLOW_SIMULATED_PAYMENTS=true` di `.env` root. Backend tetap menolak simulasi saat `NODE_ENV=production`.

---

## 9. Daftar Perintah (Scripts), Linting & Pengujian

### Frontend (dijalankan di folder root)
- `npm run dev` — Menjalankan server pengembangan Vite (`http://localhost:5173/volta-tenis-club/`).
- `npm run build` — Membangun bundle produksi ke folder `dist/`.
- `npm run preview` — Pratinjau hasil build produksi secara lokal.
- `npm run lint` — Menjalankan analisis statis kode menggunakan `oxlint`.

### Backend (dijalankan di folder `backend/`)
- `npm run dev` — Menjalankan Express API dengan mode watch (`node --watch src/server.js`).
- `npm start` — Menjalankan Express API untuk lingkungan produksi (`node src/server.js`).
- `npm run db:init` — Membuat/memperbarui skema MySQL dan mengisi data awal (*seeding*).
- `npm test` — Menjalankan seluruh unit test backend (`node --test`) yang mencakup 11 modul uji di `backend/test/` (kebijakan booking, pembatalan, domain booking, jadwal pelatih, mapper, paginasi, private proof URL, rate limit, schema SQL, keamanan upload, dan validasi input).

---

## 10. Ringkasan Endpoint API Utama

Seluruh endpoint backend terdaftar di `backend/src/server.js` di bawah prefix `/api`:

- `GET /api/health` — Pengecekan kesehatan server dan koneksi database MySQL.
- `/api/auth` — Registrasi OTP, verifikasi OTP, login, lupa sandi, setup admin awal, profil, dan unggah foto profil.
- `/api/users` — Manajemen data member, daftar pelatih, status aktif, dan pembaruan profil pelatih.
- `/api/invites` — Pembuatan, validasi, dan pengelolaan tautan undangan privat Admin/Pelatih.
- `/api/courts` — Data lapangan dan pengaturan jadwal operasional basecamp.
- `/api/coach-schedules` — Pengelolaan jadwal ketersediaan pelatih.
- `/api/packages` — Katalog paket resmi (*Official Rate Card*).
- `/api/member-packages` — Pembelian paket oleh member, pemantauan sisa kuota, dan penyesuaian kuota Admin.
- `/api/dues` — Tagihan pembayaran member, unggah bukti transfer, konfirmasi lunas, dan penolakan pembayaran.
- `/api/bookings` — Pemesanan sesi, jadwal member/pelatih/semua sesi, pembatalan, reschedule, penugasan pelatih, pelaporan selesai/hujan, dan verifikasi Admin.
- `/api/junior-group-sessions` — Pengelolaan sesi kelas *Junior Group* (kapasitas maks. 13 peserta).
- `/api/notifications` — Pengambilan dan penandaan baca notifikasi pengguna.
- `/api/news` & `/api/gallery` — Manajemen konten Berita & Kegiatan serta Galeri Media pada Landing Page.

---

## 11. Status Pengembangan, Batasan & Catatan Penggunaan

### Status Saat Ini
- Seluruh fitur inti untuk peran **Publik, Member, Pelatih, dan Admin** telah selesai diimplementasikan dan stabil.
- Skema database telah dirapikan menjadi **13 tabel aktif** tanpa tabel usang.
- Pengujian otomatis backend (`npm test`), pemeriksaan linter frontend (`npm run lint`), dan build produksi (`npm run build`) telah berjalan tanpa error.

### Batasan Lingkungan Saat Ini
- **Verifikasi Pembayaran Manual:** Pembayaran paket dilakukan melalui transfer bank dengan unggah bukti transfer dan verifikasi oleh Admin (belum terintegrasi *payment gateway* otomatis seperti Midtrans/Xendit).
- **Penyimpanan Media Lokal:** File unggahan (foto profil, galeri/berita landing page, dan bukti transfer) disimpan pada filesystem lokal di folder `backend/uploads/`. Untuk deployment multi-instance/cloud, disarankan migrasi ke object storage (seperti S3/GCS).
- **Layanan Eksternal OTP:** Pengiriman OTP nyata ke email/WhatsApp bergantung pada ketersediaan kredensial SMTP dan API Fonnte; di lingkungan lokal tanpa kredensial tersebut, gunakan `OTP_DEV_MODE=true`.
- **Relasi Database Logis:** Integritas relasi antar tabel MySQL ditegakkan melalui indeks referensi (*logical foreign key*) dan transaksi atomik InnoDB di lapisan backend.
- **Konfigurasi Base Path:** Frontend dikonfigurasi dengan `base: '/volta-tenis-club/'` pada `vite.config.js`; sesuaikan nilai tersebut apabila ingin di-deploy langsung di domain root (`/`).

### Konteks Pengembangan & Penggunaan
Proyek ini dikembangkan sebagai bagian dari Tugas Akhir / Skripsi Program Studi S-1 Teknik Informatika, Fakultas Informatika, **Universitas Mikroskil Medan (2026)** oleh **Fadillah Rasyd**, **Jordanniel Saor Sihombing**, dan **M. Alief Mufthi** untuk operasional **Volta Tennis Club**.

Jika ingin berkontribusi atau memodifikasi proyek ini:
1. Pastikan seluruh pengujian backend (`cd backend && npm test`), linter (`npm run lint`), dan build frontend (`npm run build`) tetap lolos sebelum melakukan commit.
2. Jangan menyertakan file `.env`, dump database berisi data pribadi, atau isi folder `backend/uploads/` ke dalam commit Git.
