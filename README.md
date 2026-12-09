# Volta Tenis Club - Sistem Informasi Manajemen

Aplikasi web manajemen klub tenis berbasis **React + Vite + Tailwind CSS v4** dengan backend **Express.js + MySQL (XAMPP)** dan autentikasi **JWT**.

## Arsitektur
- **Frontend**: `src/` (React 19, Vite, Tailwind CSS v4, React Router v7)
- **Backend API**: `backend/` (Express.js, `mysql2`, `bcryptjs`, `jsonwebtoken`, `multer`)
- **Database**: MySQL / MariaDB via XAMPP (`volta-tenis-club`)

## Langkah Setup Lokal (XAMPP MySQL)

1. **Nyalakan Apache & MySQL di XAMPP Control Panel**.
2. **Salin dan konfigurasi environment** dari `backend/.env.example` ke `backend/.env`, lalu isi:
   ```env
   DB_HOST=127.0.0.1
   DB_PORT=3307
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=volta-tenis-club
   JWT_SECRET=<string acak minimal 32 karakter>
   ADMIN_SETUP_KEY=<string acak minimal 32 karakter>
   ```
   Buat dua nilai acak tersebut secara terpisah. Contoh PowerShell:
   ```sh
   node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
   ```
   `JWT_SECRET` wajib ada untuk menjalankan backend. `ADMIN_SETUP_KEY` diperlukan untuk setup admin pertama kali. Jangan gunakan nilai contoh atau menyimpan file `.env` ke Git.
3. **Inisialisasi Schema & Data Awal MySQL**:
   ```bash
   cd backend
   npm install
   npm run db:init
   ```
   Skrip inisialisasi membuat dan memilih database yang ditentukan oleh `DB_NAME`.
4. **Jalankan Backend & Frontend**:
   - Terminal 1 (Backend API port `5000`):
     ```bash
     cd backend
     npm run dev
     ```
   - Terminal 2 (Frontend Vite port `5173`):
     ```bash
     npm run dev
     ```

## Konfigurasi OTP dan Pembayaran

- OTP memerlukan konfigurasi SMTP (`SMTP_USER`, `SMTP_PASS`, dan `SMTP_FROM`) atau `FONNTE_TOKEN`. `OTP_DEV_MODE=true` hanya untuk pengujian lokal non-production; kode OTP akan dicatat pada log backend. Biarkan `false` di production.
- Simulasi pembayaran non-production dinonaktifkan secara default. Untuk mengujinya secara lokal, aktifkan `ALLOW_SIMULATED_PAYMENTS=true` di `backend/.env` dan `VITE_ALLOW_SIMULATED_PAYMENTS=true` di `.env` frontend. API tetap menolak simulasi saat `NODE_ENV=production`.
- Bukti pembayaran disimpan privat dan hanya dapat dibuka melalui tautan bertanda tangan yang berlaku 15 menit. Jika tautan kedaluwarsa, unggah bukti kembali.
