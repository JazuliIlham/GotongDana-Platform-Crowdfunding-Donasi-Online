-- Seed data GotongDana (PRD v1.2)
-- Password semua akun demo: password123 (bcrypt cost 12)
INSERT INTO users (id, full_name, email, password_hash, role, kyc_status, verified_at)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Sari Admin', 'admin@gotongdana.id', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.2.5.6.7.8.9.0.', 'ADMIN', 'VERIFIED', NOW()),
  ('22222222-2222-2222-2222-222222222222', 'Budi Penggalang', 'budi@gotongdana.id', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.2.5.6.7.8.9.0.', 'CAMPAIGNER', 'VERIFIED', NOW()),
  ('33333333-3333-3333-3333-333333333333', 'Dina Donatur', 'dina@gotongdana.id', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.2.5.6.7.8.9.0.', 'DONOR', 'UNVERIFIED', NULL)
ON CONFLICT (email) DO NOTHING;

INSERT INTO campaigns (id, campaigner_id, title, slug, category, description, banner_image_url, target_amount, collected_amount, disbursed_amount, status, end_date, approved_by, approved_at)
VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '22222222-2222-2222-2222-222222222222',
    'Renovasi Atap SDN 04 Harapan Bangsa yang Bocor',
    'renovasi-atap-sdn-04-harapan-bangsa',
    'PENDIDIKAN',
    'Atap tiga ruang kelas di SDN 04 Harapan Bangsa mengalami kerusakan berat akibat hujan deras. Dana akan digunakan untuk membeli baja ringan, genteng metal, dan upah tukang lokal agar 120 siswa dapat belajar dengan aman.',
    'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1200&q=80',
    50000000,
    14250000,
    5000000,
    'ACTIVE',
    NOW() + INTERVAL '45 days',
    '11111111-1111-1111-1111-111111111111',
    NOW()
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '22222222-2222-2222-2222-222222222222',
    'Bantuan Darurat Banjir Bandang & Paket Sembako',
    'bantuan-darurat-banjir-bandang-sembako',
    'BENCANA',
    'Menyalurkan 500 paket sembako, air bersih, selimut, dan perlengkapan bayi untuk warga terdampak banjir bandang. Kategori BENCANA dikenakan biaya platform 0% sehingga 100% donasi diterima untuk penyaluran.',
    'https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=1200&q=80',
    30000000,
    18500000,
    0,
    'ACTIVE',
    NOW() + INTERVAL '20 days',
    '11111111-1111-1111-1111-111111111111',
    NOW()
  ),
  (
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '22222222-2222-2222-2222-222222222222',
    'Operasi Katarak Gratis untuk Lansia Pesisir',
    'operasi-katarak-gratis-lansia-pesisir',
    'MEDIS',
    'Membantu 25 lansia di wilayah pesisir mendapatkan operasi katarak dan kacamata pemulihan bekerja sama dengan klinik mata setempat.',
    'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80',
    25000000,
    8550000,
    0,
    'ACTIVE',
    NOW() + INTERVAL '30 days',
    '11111111-1111-1111-1111-111111111111',
    NOW()
  )
ON CONFLICT (slug) DO NOTHING;
