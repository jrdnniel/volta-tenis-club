# Volta Tenis Club - Sistem Informasi Manajemen

Aplikasi web manajemen klub tenis berbasis **React + Vite + Tailwind CSS v4** dengan backend **Express.js + MySQL (XAMPP)** dan autentikasi **JWT**.

## Arsitektur
- **Frontend**: `src/` (React 19, Vite, Tailwind CSS v4, React Router v7)
- **Backend API**: `backend/` (Express.js, `mysql2`, `bcryptjs`, `jsonwebtoken`, `multer`)
- **Database**: MySQL / MariaDB via XAMPP (`volta-tenis-club`)

## Langkah Setup Lokal (XAMPP MySQL)

1. **Nyalakan Apache & MySQL di XAMPP Control Panel**.
2. **Konfigurasi Environment Backend** di `backend/.env`:
   ```env
   DB_HOST=127.0.0.1
   DB_PORT=3307
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=volta-tenis-club
   ```
3. **Inisialisasi Schema & Data Awal MySQL**:
   ```bash
   cd backend
   npm install
   npm run db:init
   ```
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
