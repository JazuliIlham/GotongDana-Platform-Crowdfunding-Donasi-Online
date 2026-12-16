import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { config } from './config.js';
import { encryptPII, sha256Hex, verifyMidtransSignature, computeMidtransSignature } from './crypto.js';
import { store, mutex, canTransition, calculateFee } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
fs.mkdirSync(config.uploadDir, { recursive: true });

export const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/gambar', express.static(path.resolve(__dirname, '../../gambar')));

// Rate limiter sederhana untuk login (maks 5 gagal / 15 menit per IP + email)
const loginAttempts = new Map();
function checkLoginRateLimit(ip, email) {
  const key = `${ip}:${email}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const record = loginAttempts.get(key);
  if (!record || now - record.firstAttempt > windowMs) {
    return { blocked: false };
  }
  if (record.count >= 5) {
    return { blocked: true };
  }
  return { blocked: false };
}
function recordLoginFailure(ip, email) {
  const key = `${ip}:${email}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const record = loginAttempts.get(key);
  if (!record || now - record.firstAttempt > windowMs) {
    loginAttempts.set(key, { count: 1, firstAttempt: now });
  } else {
    record.count += 1;
  }
}
function clearLoginFailures(ip, email) {
  loginAttempts.delete(`${ip}:${email}`);
}

function sendError(res, status, code, message) {
  return res.status(status).json({ code, message });
}

function authenticate(required = true) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (!required) return next();
      return sendError(res, 401, 'UNAUTHENTICATED', 'Token autentikasi tidak ditemukan');
    }
    const token = authHeader.slice(7);
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const user = store.users.find((u) => u.id === payload.sub);
      if (!user) {
        if (!required) return next();
        return sendError(res, 401, 'UNAUTHENTICATED', 'Pengguna tidak ditemukan');
      }
      req.user = user;
      return next();
    } catch {
      if (!required) return next();
      return sendError(res, 401, 'UNAUTHENTICATED', 'Token tidak sah atau kedaluwarsa');
    }
  };
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendError(res, 403, 'FORBIDDEN', 'Anda tidak memiliki hak akses untuk tindakan ini');
    }
    return next();
  };
}

// Multer untuk unggah file JPG/PNG <= 2 MB
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.uploadDir),
    filename: (_req, file, cb) => {
      const ext = file.mimetype === 'image/png' ? '.png' : '.jpg';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/png') {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE'));
    }
  },
});

function getAvailableBalance(campaign) {
  const requestedSum = store.disbursements
    .filter((d) => d.campaign_id === campaign.id && d.status === 'REQUESTED')
    .reduce((acc, d) => acc + d.amount, 0);
  return campaign.collected_amount - campaign.disbursed_amount - requestedSum;
}

// Tutup otomatis kampanye yang melewati end_date
function autoCompleteExpiredCampaigns() {
  const now = Date.now();
  for (const c of store.campaigns) {
    if (c.status === 'ACTIVE' && new Date(c.end_date).getTime() <= now) {
      c.status = 'COMPLETED';
      c.updated_at = new Date().toISOString();
    }
  }
}

// SSE clients per campaignId
const sseClients = new Map();
function broadcastCampaignUpdate(campaignId, payload) {
  const clients = sseClients.get(campaignId);
  if (!clients) return;
  const data = `event: campaign_update\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    res.write(data);
  }
}

// Healthcheck
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'gotongdana-api', timestamp: new Date().toISOString() });
});

// AUTH
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, password, phone_number } = req.body || {};
  if (!full_name || !email || !password || String(password).length < 8) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Nama lengkap, email, dan password minimal 8 karakter wajib diisi');
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (store.users.some((u) => u.email === normalizedEmail)) {
    return sendError(res, 409, 'EMAIL_TAKEN', 'Email sudah terdaftar');
  }
  const password_hash = await bcrypt.hash(String(password), 12);
  const user = {
    id: crypto.randomUUID(),
    full_name: String(full_name).trim(),
    email: normalizedEmail,
    password_hash,
    phone_number: phone_number ? String(phone_number).trim() : null,
    role: 'DONOR',
    kyc_status: 'UNVERIFIED',
    ktp_number_encrypted: null,
    ktp_image_url: null,
    kyc_rejection_reason: null,
    verified_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  store.users.push(user);
  return res.status(201).json({
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    kyc_status: user.kyc_status,
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const ip = req.ip || 'unknown';

  if (checkLoginRateLimit(ip, normalizedEmail).blocked) {
    return sendError(res, 429, 'RATE_LIMITED', 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.');
  }

  const user = store.users.find((u) => u.email === normalizedEmail);
  if (!user || !(await bcrypt.compare(String(password || ''), user.password_hash))) {
    recordLoginFailure(ip, normalizedEmail);
    return sendError(res, 401, 'UNAUTHENTICATED', 'Email atau password salah');
  }

  clearLoginFailures(ip, normalizedEmail);
  const access_token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: '2h' });
  return res.json({
    access_token,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      kyc_status: user.kyc_status,
    },
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email, new_password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !new_password || String(new_password).length < 8) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Email dan password baru minimal 8 karakter wajib diisi');
  }
  const user = store.users.find((u) => u.email === normalizedEmail);
  if (user) {
    user.password_hash = await bcrypt.hash(String(new_password), 12);
    user.updated_at = new Date().toISOString();
  }
  return res.json({ message: 'Jika email terdaftar, password berhasil diperbarui. Silakan masuk dengan password baru.' });
});

// UPLOADS
app.post('/api/uploads', authenticate(true), (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'File harus berupa JPG/PNG maksimal 2 MB');
    }
    if (!req.file) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'File wajib diunggah');
    }
    const purpose = String(req.body?.purpose || 'BANNER').toUpperCase();
    if (!['KTP', 'BANNER', 'RECEIPT'].includes(purpose)) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Purpose tidak valid');
    }
    const id = crypto.randomUUID();
    const is_public = purpose !== 'KTP';
    const record = {
      id,
      owner_id: req.user.id,
      purpose,
      path: req.file.path,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size,
      is_public,
      created_at: new Date().toISOString(),
    };
    store.uploads.push(record);
    return res.status(201).json({
      id: record.id,
      url: `/api/files/${record.id}`,
    });
  });
});

app.get('/api/files/:id', authenticate(false), (req, res) => {
  const fileRecord = store.uploads.find((u) => u.id === req.params.id);
  if (!fileRecord) {
    return sendError(res, 404, 'NOT_FOUND', 'File tidak ditemukan');
  }
  if (!fileRecord.is_public) {
    if (!req.user || (req.user.role !== 'ADMIN' && req.user.id !== fileRecord.owner_id)) {
      return sendError(res, 403, 'FORBIDDEN', 'Dokumen privat hanya dapat diakses admin atau pemilik');
    }
  }
  return res.sendFile(path.resolve(fileRecord.path));
});

// KYC & ME
app.get('/api/me', authenticate(true), (req, res) => {
  const u = req.user;
  res.json({
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    phone_number: u.phone_number,
    role: u.role,
    kyc_status: u.kyc_status,
    kyc_rejection_reason: u.kyc_rejection_reason,
    verified_at: u.verified_at,
  });
});

app.post('/api/users/kyc', authenticate(true), (req, res) => {
  const { ktp_number, upload_id } = req.body || {};
  if (!/^\d{16}$/.test(String(ktp_number || ''))) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'NIK harus terdiri dari 16 digit angka');
  }
  const uploadRec = store.uploads.find((u) => u.id === upload_id && u.owner_id === req.user.id);
  if (!uploadRec) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Foto KTP belum diunggah atau tidak valid');
  }
  if (!canTransition('KYC', req.user.kyc_status, 'PENDING')) {
    return sendError(res, 409, 'ALREADY_REVIEWED', 'Status KYC saat ini tidak dapat diajukan ulang');
  }
  req.user.ktp_number_encrypted = encryptPII(String(ktp_number));
  req.user.ktp_image_url = `/api/files/${uploadRec.id}`;
  req.user.kyc_status = 'PENDING';
  req.user.kyc_rejection_reason = null;
  req.user.updated_at = new Date().toISOString();
  return res.json({ kyc_status: req.user.kyc_status });
});

app.get('/api/me/donations', authenticate(true), (req, res) => {
  const items = store.donations
    .filter((d) => d.donor_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((d) => {
      const camp = store.campaigns.find((c) => c.id === d.campaign_id);
      return {
        order_id: d.order_id,
        campaign_title: camp?.title || 'Kampanye',
        campaign_slug: camp?.slug || '',
        amount: d.amount,
        platform_fee: d.platform_fee,
        net_amount: d.net_amount,
        status: d.status,
        created_at: d.created_at,
        paid_at: d.paid_at,
      };
    });
  res.json({ data: items });
});

app.get('/api/me/campaigns', authenticate(true), (req, res) => {
  autoCompleteExpiredCampaigns();
  const items = store.campaigns
    .filter((c) => c.campaigner_id === req.user.id)
    .map((c) => {
      const requested = store.disbursements
        .filter((d) => d.campaign_id === c.id && d.status === 'REQUESTED')
        .reduce((acc, d) => acc + d.amount, 0);
      const disbursements = store.disbursements
        .filter((d) => d.campaign_id === c.id)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return {
        ...c,
        requested_amount: requested,
        available_balance: getAvailableBalance(c),
        disbursements,
      };
    });
  res.json({ data: items });
});

// CAMPAIGNS (PUBLIC)
app.get('/api/campaigns', (req, res) => {
  autoCompleteExpiredCampaigns();
  const { category, status = 'ACTIVE', q = '', page = 1, limit = 12 } = req.query;
  let list = store.campaigns.filter((c) => {
    if (status === 'ALL') return ['ACTIVE', 'COMPLETED'].includes(c.status);
    return c.status === String(status).toUpperCase();
  });
  if (category && category !== 'SEMUA') {
    list = list.filter((c) => c.category === String(category).toUpperCase());
  }
  if (q && String(q).trim()) {
    const keyword = String(q).trim().toLowerCase();
    list = list.filter((c) => {
      const owner = store.users.find((u) => u.id === c.campaigner_id);
      return (
        c.title.toLowerCase().includes(keyword) ||
        (owner?.full_name || '').toLowerCase().includes(keyword)
      );
    });
  }
  const p = Math.max(1, Number(page));
  const l = Math.min(50, Math.max(1, Number(limit)));
  const total = list.length;
  const paged = list.slice((p - 1) * l, p * l).map((c) => {
    const owner = store.users.find((u) => u.id === c.campaigner_id);
    const donationCount = store.donations.filter((d) => d.campaign_id === c.id && d.status === 'PAID').length;
    return {
      id: c.id,
      title: c.title,
      slug: c.slug,
      category: c.category,
      banner_image_url: c.banner_image_url,
      target_amount: c.target_amount,
      collected_amount: c.collected_amount,
      status: c.status,
      end_date: c.end_date,
      campaigner_name: owner?.full_name || 'Penggalang Dana',
      campaigner_verified: owner?.kyc_status === 'VERIFIED',
      donation_count: donationCount,
    };
  });
  res.json({ data: paged, meta: { page: p, limit: l, total } });
});

app.get('/api/campaigns/:slug', (req, res) => {
  autoCompleteExpiredCampaigns();
  const c = store.campaigns.find((item) => item.slug === req.params.slug || item.id === req.params.slug);
  if (!c || !['ACTIVE', 'COMPLETED'].includes(c.status)) {
    return sendError(res, 404, 'NOT_FOUND', 'Kampanye tidak ditemukan');
  }
  const owner = store.users.find((u) => u.id === c.campaigner_id);
  const donors = store.donations
    .filter((d) => d.campaign_id === c.id && d.status === 'PAID')
    .sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at))
    .map((d) => ({
      id: d.id,
      donor_name: d.is_anonymous ? 'Hamba Allah' : d.donor_name,
      amount: d.amount,
      net_amount: d.net_amount,
      message: d.message,
      paid_at: d.paid_at,
    }));
  const updates = store.campaign_updates
    .filter((u) => u.campaign_id === c.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  res.json({
    id: c.id,
    title: c.title,
    slug: c.slug,
    category: c.category,
    description: c.description,
    banner_image_url: c.banner_image_url,
    target_amount: c.target_amount,
    collected_amount: c.collected_amount,
    disbursed_amount: c.disbursed_amount,
    status: c.status,
    start_date: c.start_date,
    end_date: c.end_date,
    campaigner_name: owner?.full_name || 'Penggalang Dana',
    campaigner_verified: owner?.kyc_status === 'VERIFIED',
    donation_count: donors.length,
    donors,
    updates,
  });
});

// SSE Stream per kampanye (RT-02)
app.get('/api/campaigns/:id/stream', (req, res) => {
  const c = store.campaigns.find((item) => item.id === req.params.id || item.slug === req.params.id);
  if (!c) return sendError(res, 404, 'NOT_FOUND', 'Kampanye tidak ditemukan');

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  if (!sseClients.has(c.id)) sseClients.set(c.id, new Set());
  sseClients.get(c.id).add(res);

  res.write(`event: connected\ndata: ${JSON.stringify({ campaign_id: c.id })}\n\n`);

  req.on('close', () => {
    sseClients.get(c.id)?.delete(res);
  });
});

// Kabar Penyaluran oleh Campaigner (DSB-05)
app.post('/api/campaigns/:id/updates', authenticate(true), (req, res) => {
  const c = store.campaigns.find((item) => item.id === req.params.id);
  if (!c) return sendError(res, 404, 'NOT_FOUND', 'Kampanye tidak ditemukan');
  if (c.campaigner_id !== req.user.id) {
    return sendError(res, 403, 'FORBIDDEN', 'Hanya pemilik kampanye yang dapat menambah kabar penyaluran');
  }
  const { title, content, attachment_urls = [] } = req.body || {};
  if (!title || !content) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Judul dan isi kabar penyaluran wajib diisi');
  }
  const update = {
    id: crypto.randomUUID(),
    campaign_id: c.id,
    disbursement_id: null,
    title: String(title).trim(),
    content: String(content).trim(),
    attachment_urls: Array.isArray(attachment_urls) ? attachment_urls : [],
    created_at: new Date().toISOString(),
  };
  store.campaign_updates.unshift(update);
  broadcastCampaignUpdate(c.id, { type: 'update_added', campaign_id: c.id });
  return res.status(201).json(update);
});

// CREATE CAMPAIGN
app.post('/api/campaigns', authenticate(true), (req, res) => {
  if (req.user.kyc_status !== 'VERIFIED' || !['CAMPAIGNER', 'ADMIN'].includes(req.user.role)) {
    return sendError(res, 403, 'KYC_REQUIRED', 'KYC harus berstatus VERIFIED untuk membuat kampanye');
  }
  const { title, category, description, banner_upload_id, banner_image_url, target_amount, end_date } = req.body || {};
  if (!title || String(title).length > 200) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Judul wajib diisi maksimal 200 karakter');
  }
  if (!['MEDIS', 'PENDIDIKAN', 'BENCANA', 'SOSIAL', 'KREATIF'].includes(category)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Kategori tidak valid');
  }
  const target = Number(target_amount);
  if (!Number.isInteger(target) || target < 100000) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Target dana minimal Rp 100.000');
  }
  if (!end_date || new Date(end_date).getTime() <= Date.now()) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Deadline harus di masa depan');
  }
  const slugBase = String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 180);
  const slug = `${slugBase}-${crypto.randomBytes(3).toString('hex')}`;
  const bannerUrl = banner_upload_id ? `/api/files/${banner_upload_id}` : banner_image_url;
  if (!bannerUrl) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Banner kampanye wajib diisi');
  }
  const campaign = {
    id: crypto.randomUUID(),
    campaigner_id: req.user.id,
    title: String(title).trim(),
    slug,
    category,
    description: String(description || '').trim(),
    banner_image_url: bannerUrl,
    target_amount: target,
    collected_amount: 0,
    disbursed_amount: 0,
    status: 'PENDING_REVIEW',
    start_date: new Date().toISOString(),
    end_date: new Date(end_date).toISOString(),
    approved_by: null,
    approved_at: null,
    rejection_reason: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  store.campaigns.push(campaign);
  return res.status(201).json(campaign);
});

// DONATIONS CHECKOUT (with Idempotency-Key)
app.post('/api/campaigns/:id/donations', authenticate(false), (req, res) => {
  autoCompleteExpiredCampaigns();
  const idempotencyKey = req.headers['idempotency-key'];
  if (!idempotencyKey) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Header Idempotency-Key wajib disertakan');
  }

  const { amount, donor_name, donor_email, is_anonymous = false, message = '' } = req.body || {};
  const numericAmount = Number(amount);
  if (!Number.isInteger(numericAmount) || numericAmount < 10000) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Nominal donasi minimal Rp 10.000 (bilangan bulat)');
  }
  if (!donor_name && !is_anonymous) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Nama donatur wajib diisi jika tidak anonim');
  }
  if (String(message).length > 500) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Pesan maksimal 500 karakter');
  }

  const requestHash = sha256Hex(
    JSON.stringify({
      campaign_id: req.params.id,
      amount: numericAmount,
      donor_name: String(donor_name || 'Hamba Allah'),
      donor_email: donor_email || null,
      is_anonymous: Boolean(is_anonymous),
      message: String(message || ''),
    })
  );

  const existing = store.donations.find((d) => d.idempotency_key === String(idempotencyKey));
  if (existing) {
    if (existing.request_hash !== requestHash) {
      return sendError(res, 409, 'IDEMPOTENCY_CONFLICT', 'Idempotency-Key sama tetapi isi permintaan berbeda');
    }
    return res.status(201).json({
      order_id: existing.order_id,
      amount: existing.amount,
      platform_fee: existing.platform_fee,
      net_amount: existing.net_amount,
      snap_token: existing.snap_token_or_url,
      redirect_url: `/donasi/${existing.order_id}`,
      expired_at: existing.expired_at,
    });
  }

  const campaign = store.campaigns.find((c) => c.id === req.params.id || c.slug === req.params.id);
  if (!campaign) {
    return sendError(res, 404, 'NOT_FOUND', 'Kampanye tidak ditemukan');
  }
  if (campaign.status !== 'ACTIVE') {
    return sendError(res, 409, 'CAMPAIGN_NOT_ACTIVE', 'Kampanye tidak sedang menerima donasi');
  }

  const platform_fee = calculateFee(numericAmount, campaign.category);
  const net_amount = numericAmount - platform_fee;
  const order_id = `DON-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const expired_at = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const snap_token = `sandbox-snap-${crypto.randomBytes(8).toString('hex')}`;

  const donation = {
    id: crypto.randomUUID(),
    campaign_id: campaign.id,
    donor_id: req.user?.id || null,
    donor_name: is_anonymous ? 'Hamba Allah' : String(donor_name).trim(),
    donor_email: donor_email ? String(donor_email).trim() : null,
    message: String(message || '').trim(),
    is_anonymous: Boolean(is_anonymous),
    amount: numericAmount,
    platform_fee,
    net_amount,
    order_id,
    idempotency_key: String(idempotencyKey),
    request_hash: requestHash,
    gateway_provider: 'MIDTRANS',
    gateway_transaction_id: null,
    payment_method: null,
    snap_token_or_url: snap_token,
    status: 'PENDING',
    expired_at,
    paid_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  store.donations.push(donation);
  return res.status(201).json({
    order_id: donation.order_id,
    amount: donation.amount,
    platform_fee: donation.platform_fee,
    net_amount: donation.net_amount,
    snap_token,
    redirect_url: `/donasi/${donation.order_id}`,
    expired_at: donation.expired_at,
  });
});

app.get('/api/donations/:orderId/status', (req, res) => {
  const d = store.donations.find((item) => item.order_id === req.params.orderId);
  if (!d) {
    return sendError(res, 404, 'NOT_FOUND', 'Transaksi donasi tidak ditemukan');
  }
  const camp = store.campaigns.find((c) => c.id === d.campaign_id);
  return res.json({
    order_id: d.order_id,
    status: d.status,
    amount: d.amount,
    platform_fee: d.platform_fee,
    net_amount: d.net_amount,
    campaign_slug: camp?.slug || '',
    campaign_title: camp?.title || '',
    paid_at: d.paid_at,
    expired_at: d.expired_at,
  });
});

// WEBHOOK MIDTRANS (Atomic + Row Lock + Idempotent)
async function processMidtransWebhook(payload) {
  const { order_id, status_code, gross_amount, signature_key, transaction_status, fraud_status, transaction_id, payment_type } =
    payload || {};

  const signatureValid = verifyMidtransSignature({ order_id, status_code, gross_amount, signature_key });
  if (!signatureValid) {
    store.webhook_logs.unshift({
      id: crypto.randomUUID(),
      order_id: order_id || null,
      gateway_event_id: transaction_id || null,
      signature_valid: false,
      raw_payload: payload,
      processed_status: 'INVALID_SIGNATURE',
      error_message: 'Signature webhook tidak valid',
      received_at: new Date().toISOString(),
    });
    return { status: 401, body: { code: 'INVALID_SIGNATURE', message: 'Signature webhook salah' } };
  }

  const releaseDonation = await mutex.acquire(`donation:${order_id}`);
  try {
    const donation = store.donations.find((d) => d.order_id === order_id);
    if (!donation) {
      store.webhook_logs.unshift({
        id: crypto.randomUUID(),
        order_id,
        gateway_event_id: transaction_id || null,
        signature_valid: true,
        raw_payload: payload,
        processed_status: 'NOT_FOUND',
        error_message: 'Order tidak ditemukan',
        received_at: new Date().toISOString(),
      });
      return { status: 404, body: { code: 'NOT_FOUND', message: 'Order tidak ditemukan' } };
    }

    if (Number(gross_amount) !== donation.amount) {
      store.webhook_logs.unshift({
        id: crypto.randomUUID(),
        order_id,
        gateway_event_id: transaction_id || null,
        signature_valid: true,
        raw_payload: payload,
        processed_status: 'AMOUNT_MISMATCH',
        error_message: 'Nominal webhook tidak cocok dengan database',
        received_at: new Date().toISOString(),
      });
      return { status: 400, body: { code: 'VALIDATION_ERROR', message: 'Nominal tidak cocok' } };
    }

    let nextStatus = donation.status;
    if (transaction_status === 'settlement' || (transaction_status === 'capture' && fraud_status === 'accept')) {
      nextStatus = 'PAID';
    } else if (transaction_status === 'expire') {
      nextStatus = 'EXPIRED';
    } else if (['deny', 'cancel', 'failure'].includes(transaction_status)) {
      nextStatus = 'FAILED';
    } else if (transaction_status === 'pending') {
      nextStatus = 'PENDING';
    }

    if (nextStatus === donation.status || !canTransition('DONATION', donation.status, nextStatus)) {
      store.webhook_logs.unshift({
        id: crypto.randomUUID(),
        order_id,
        gateway_event_id: transaction_id || null,
        signature_valid: true,
        raw_payload: payload,
        processed_status: 'IGNORED_DUPLICATE',
        error_message: null,
        received_at: new Date().toISOString(),
      });
      return { status: 200, body: { status: 'ok', processed: 'IGNORED_DUPLICATE' } };
    }

    if (nextStatus === 'PAID') {
      const releaseCampaign = await mutex.acquire(`campaign:${donation.campaign_id}`);
      try {
        const campaign = store.campaigns.find((c) => c.id === donation.campaign_id);
        donation.status = 'PAID';
        donation.paid_at = new Date().toISOString();
        donation.gateway_transaction_id = transaction_id || `mid-${crypto.randomBytes(6).toString('hex')}`;
        donation.payment_method = payment_type || 'qris';
        donation.updated_at = new Date().toISOString();
        if (campaign) {
          campaign.collected_amount += donation.net_amount;
          campaign.updated_at = new Date().toISOString();
          broadcastCampaignUpdate(campaign.id, {
            type: 'donation_paid',
            campaign_id: campaign.id,
            collected_amount: campaign.collected_amount,
          });
        }
      } finally {
        releaseCampaign();
      }
    } else {
      donation.status = nextStatus;
      donation.updated_at = new Date().toISOString();
    }

    store.webhook_logs.unshift({
      id: crypto.randomUUID(),
      order_id,
      gateway_event_id: transaction_id || null,
      signature_valid: true,
      raw_payload: payload,
      processed_status: 'SUCCESS',
      error_message: null,
      received_at: new Date().toISOString(),
    });
    return { status: 200, body: { status: 'ok', processed: 'SUCCESS' } };
  } finally {
    releaseDonation();
  }
}

app.post('/api/webhooks/midtrans', async (req, res) => {
  const result = await processMidtransWebhook(req.body);
  return res.status(result.status).json(result.body);
});

// Simulator Sandbox untuk demo lokal tanpa ngrok
app.post('/api/sandbox/simulate-payment', async (req, res) => {
  const { order_id, transaction_status = 'settlement' } = req.body || {};
  const donation = store.donations.find((d) => d.order_id === order_id);
  if (!donation) {
    return sendError(res, 404, 'NOT_FOUND', 'Order tidak ditemukan');
  }
  const status_code = transaction_status === 'settlement' ? '200' : '202';
  const gross_amount = String(donation.amount);
  const signature_key = computeMidtransSignature({ order_id, status_code, gross_amount });
  const result = await processMidtransWebhook({
    order_id,
    status_code,
    gross_amount,
    signature_key,
    transaction_status,
    fraud_status: 'accept',
    transaction_id: `sim-${crypto.randomBytes(6).toString('hex')}`,
    payment_type: 'qris_sandbox',
  });
  return res.status(result.status).json(result.body);
});

// DISBURSEMENTS
app.post('/api/campaigns/:id/disbursements', authenticate(true), async (req, res) => {
  const campaign = store.campaigns.find((c) => c.id === req.params.id);
  if (!campaign) {
    return sendError(res, 404, 'NOT_FOUND', 'Kampanye tidak ditemukan');
  }
  if (campaign.campaigner_id !== req.user.id) {
    return sendError(res, 403, 'FORBIDDEN', 'Hanya pemilik kampanye yang dapat mengajukan pencairan');
  }
  if (req.user.kyc_status !== 'VERIFIED') {
    return sendError(res, 403, 'KYC_REQUIRED', 'KYC harus berstatus VERIFIED untuk mencairkan dana');
  }
  if (campaign.status === 'SUSPENDED') {
    return sendError(res, 409, 'CAMPAIGN_NOT_ACTIVE', 'Kampanye sedang ditangguhkan');
  }

  const { amount, purpose_title, purpose_details, bank_name, account_number, account_holder_name } = req.body || {};
  const numericAmount = Number(amount);
  if (!Number.isInteger(numericAmount) || numericAmount < 50000) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Nominal pencairan minimal Rp 50.000');
  }
  if (!purpose_title || !purpose_details || !bank_name || !account_number || !account_holder_name) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Semua rincian tujuan dan rekening bank wajib diisi');
  }

  const release = await mutex.acquire(`campaign:${campaign.id}`);
  try {
    const available = getAvailableBalance(campaign);
    if (numericAmount > available) {
      return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Nominal pencairan melebihi saldo tersedia');
    }
    const disbursement = {
      id: crypto.randomUUID(),
      campaign_id: campaign.id,
      requested_by: req.user.id,
      amount: numericAmount,
      purpose_title: String(purpose_title).trim(),
      purpose_details: String(purpose_details).trim(),
      bank_name: String(bank_name).trim(),
      account_number: String(account_number).trim(),
      account_holder_name: String(account_holder_name).trim(),
      status: 'REQUESTED',
      reviewed_by: null,
      reviewed_at: null,
      transfer_receipt_url: null,
      rejection_reason: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.disbursements.push(disbursement);
    return res.status(201).json({
      id: disbursement.id,
      status: disbursement.status,
      amount: disbursement.amount,
    });
  } finally {
    release();
  }
});

// ADMIN
app.get('/api/admin/queues', authenticate(true), requireRole('ADMIN'), (_req, res) => {
  const kycQueue = store.users
    .filter((u) => u.kyc_status === 'PENDING')
    .sort((a, b) => new Date(a.updated_at) - new Date(b.updated_at))
    .map((u) => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      ktp_image_url: u.ktp_image_url,
      updated_at: u.updated_at,
    }));

  const campaignQueue = store.campaigns
    .filter((c) => c.status === 'PENDING_REVIEW')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  const disbursementQueue = store.disbursements
    .filter((d) => d.status === 'REQUESTED')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((d) => {
      const camp = store.campaigns.find((c) => c.id === d.campaign_id);
      return {
        ...d,
        campaign_title: camp?.title || '',
        available_balance: camp ? getAvailableBalance(camp) + d.amount : 0,
      };
    });

  const activeCampaigns = store.campaigns.filter((c) => ['ACTIVE', 'SUSPENDED'].includes(c.status));

  res.json({ kycQueue, campaignQueue, disbursementQueue, activeCampaigns });
});

app.patch('/api/admin/users/:id/kyc', authenticate(true), requireRole('ADMIN'), (req, res) => {
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) return sendError(res, 404, 'NOT_FOUND', 'Pengguna tidak ditemukan');
  const { action, reason } = req.body || {};
  const nextStatus = action === 'APPROVE' ? 'VERIFIED' : action === 'REJECT' ? 'REJECTED' : null;
  if (!nextStatus || !canTransition('KYC', user.kyc_status, nextStatus)) {
    return sendError(res, 409, 'ALREADY_REVIEWED', 'Pengajuan KYC sudah diproses atau aksi tidak valid');
  }
  user.kyc_status = nextStatus;
  user.kyc_rejection_reason = nextStatus === 'REJECTED' ? String(reason || 'Dokumen tidak jelas') : null;
  if (nextStatus === 'VERIFIED') {
    user.role = user.role === 'ADMIN' ? 'ADMIN' : 'CAMPAIGNER';
    user.verified_at = new Date().toISOString();
  }
  user.updated_at = new Date().toISOString();
  return res.json({ id: user.id, kyc_status: user.kyc_status });
});

app.patch('/api/admin/campaigns/:id/review', authenticate(true), requireRole('ADMIN'), (req, res) => {
  const campaign = store.campaigns.find((c) => c.id === req.params.id);
  if (!campaign) return sendError(res, 404, 'NOT_FOUND', 'Kampanye tidak ditemukan');
  const { action, reason } = req.body || {};
  const map = { APPROVE: 'ACTIVE', REJECT: 'REJECTED', SUSPEND: 'SUSPENDED' };
  const nextStatus = map[action];
  if (!nextStatus || !canTransition('CAMPAIGN', campaign.status, nextStatus)) {
    return sendError(res, 409, 'ALREADY_REVIEWED', 'Transisi status kampanye tidak sah');
  }
  campaign.status = nextStatus;
  if (nextStatus === 'ACTIVE' && new Date(campaign.end_date).getTime() <= Date.now()) {
    campaign.status = 'COMPLETED';
  }
  campaign.approved_by = req.user.id;
  campaign.approved_at = new Date().toISOString();
  campaign.rejection_reason = nextStatus === 'REJECTED' ? String(reason || 'Tidak memenuhi syarat') : null;
  campaign.updated_at = new Date().toISOString();
  return res.json({ id: campaign.id, status: campaign.status });
});

app.patch('/api/admin/disbursements/:id/review', authenticate(true), requireRole('ADMIN'), async (req, res) => {
  const releaseDisb = await mutex.acquire(`disbursement:${req.params.id}`);
  try {
    const disb = store.disbursements.find((d) => d.id === req.params.id);
    if (!disb) return sendError(res, 404, 'NOT_FOUND', 'Pengajuan pencairan tidak ditemukan');
    if (disb.status !== 'REQUESTED') {
      return sendError(res, 409, 'ALREADY_REVIEWED', 'Pengajuan pencairan sudah diproses');
    }
    const { action, transfer_receipt_url, rejection_reason } = req.body || {};
    if (action === 'REJECT') {
      disb.status = 'REJECTED';
      disb.rejection_reason = String(rejection_reason || 'Rincian belum jelas');
      disb.reviewed_by = req.user.id;
      disb.reviewed_at = new Date().toISOString();
      disb.updated_at = new Date().toISOString();
      return res.json({ id: disb.id, status: disb.status });
    }
    if (action !== 'APPROVE' || !transfer_receipt_url) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Bukti transfer wajib diunggah untuk menyetujui pencairan');
    }

    const releaseCamp = await mutex.acquire(`campaign:${disb.campaign_id}`);
    try {
      const campaign = store.campaigns.find((c) => c.id === disb.campaign_id);
      if (!campaign || campaign.status === 'SUSPENDED') {
        return sendError(res, 409, 'CAMPAIGN_NOT_ACTIVE', 'Kampanye ditangguhkan, pencairan tidak dapat disetujui');
      }
      const owner = store.users.find((u) => u.id === campaign.campaigner_id);
      if (!owner || owner.kyc_status !== 'VERIFIED') {
        return sendError(res, 403, 'KYC_REQUIRED', 'KYC pemilik kampanye tidak aktif');
      }
      if (disb.amount > campaign.collected_amount - campaign.disbursed_amount) {
        return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Saldo kampanye tidak mencukupi');
      }
      campaign.disbursed_amount += disb.amount;
      campaign.updated_at = new Date().toISOString();
      disb.status = 'PROCESSED';
      disb.transfer_receipt_url = transfer_receipt_url;
      disb.reviewed_by = req.user.id;
      disb.reviewed_at = new Date().toISOString();
      disb.updated_at = new Date().toISOString();

      const last4 = disb.account_number.slice(-4);
      store.campaign_updates.unshift({
        id: crypto.randomUUID(),
        campaign_id: campaign.id,
        disbursement_id: disb.id,
        title: `Pencairan Dana: ${disb.purpose_title}`,
        content: `Dana sebesar Rp ${disb.amount.toLocaleString('id-ID')} telah dicairkan ke rekening ${disb.bank_name} (****${last4}) a.n. ${disb.account_holder_name}. ${disb.purpose_details}`,
        attachment_urls: [transfer_receipt_url],
        created_at: new Date().toISOString(),
      });

      return res.json({ id: disb.id, status: disb.status });
    } finally {
      releaseCamp();
    }
  } finally {
    releaseDisb();
  }
});

app.get('/api/admin/webhook-logs', authenticate(true), requireRole('ADMIN'), (req, res) => {
  const { order_id, processed_status } = req.query;
  let logs = store.webhook_logs;
  if (order_id) {
    logs = logs.filter((l) => String(l.order_id || '').includes(String(order_id)));
  }
  if (processed_status) {
    logs = logs.filter((l) => l.processed_status === String(processed_status));
  }
  res.json({ data: logs.slice(0, 50) });
});

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(config.port, () => {
    console.log(`GotongDana API berjalan di http://localhost:${config.port}`);
  });
}
