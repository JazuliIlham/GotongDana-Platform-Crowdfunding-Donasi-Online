# GotongDana — Platform Crowdfunding & Donasi Online

Aplikasi web penggalangan dana untuk kegiatan sosial dan proyek kreatif berbahasa Indonesia (**Mode Sandbox — bukan uang asli**).

## Arsitektur
- **Frontend**: React 18 + Vite (`frontend/`), berjalan di port `5173`.
- **Backend**: Node.js + Express (`backend/`), berjalan di port `4000`.
- **Database**: Skema PostgreSQL 16 (`backend/db/init.sql` & `backend/db/seed.sql`) dengan dukungan store in-memory ber-mutex (row lock) untuk demo lokal instan.
- **Keamanan**: JWT HS256, enkripsi NIK AES-256-GCM, verifikasi webhook Midtrans SHA-512 (constant-time), `Idempotency-Key` pada checkout, dan rate limit login.

## Cara Menjalankan

### 1. Cara Cepat (Windows)
Klik ganda file `mulai-gotongdana.bat` di folder proyek, lalu buka `http://localhost:5173`.

### 2. Via Docker Compose
```bash
docker compose up --build
```

### 3. Via Terminal Manual
```bash
# Terminal 1 (Backend)
cd backend
npm install
node src/server.js

# Terminal 2 (Frontend)
cd frontend
npm install
node ./node_modules/vite/bin/vite.js --host
```

## Akun Demo (Password: `password123`)
- **Admin**: `admin@gotongdana.id`
- **Campaigner (KYC Verified)**: `budi@gotongdana.id`
- **Donatur**: `dina@gotongdana.id`

## Pengujian Backend
```bash
cd backend
npm test
```
