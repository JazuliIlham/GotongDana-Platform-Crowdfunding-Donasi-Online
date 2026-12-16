-- GotongDana PostgreSQL 16 Schema (PRD v1.2)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE user_role AS ENUM ('DONOR', 'CAMPAIGNER', 'ADMIN');
CREATE TYPE kyc_status AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');
CREATE TYPE campaign_status AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'COMPLETED', 'SUSPENDED', 'REJECTED');
CREATE TYPE donation_status AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REFUNDED');
CREATE TYPE disbursement_status AS ENUM ('REQUESTED', 'PROCESSED', 'REJECTED');
CREATE TYPE upload_purpose AS ENUM ('KTP', 'BANNER', 'RECEIPT');
CREATE TYPE gateway_provider AS ENUM ('MIDTRANS');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone_number VARCHAR(20),
  role user_role NOT NULL DEFAULT 'DONOR',
  kyc_status kyc_status NOT NULL DEFAULT 'UNVERIFIED',
  ktp_number_encrypted TEXT,
  ktp_image_url TEXT,
  kyc_rejection_reason TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id),
  purpose upload_purpose NOT NULL,
  path TEXT NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaigner_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(220) NOT NULL UNIQUE,
  category VARCHAR(50) NOT NULL CHECK (category IN ('MEDIS', 'PENDIDIKAN', 'BENCANA', 'SOSIAL', 'KREATIF')),
  description TEXT NOT NULL,
  banner_image_url TEXT NOT NULL,
  target_amount BIGINT NOT NULL CHECK (target_amount >= 100000),
  collected_amount BIGINT NOT NULL DEFAULT 0 CHECK (collected_amount >= 0),
  disbursed_amount BIGINT NOT NULL DEFAULT 0 CHECK (disbursed_amount >= 0 AND disbursed_amount <= collected_amount),
  status campaign_status NOT NULL DEFAULT 'PENDING_REVIEW',
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ NOT NULL,
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  donor_id UUID REFERENCES users(id),
  donor_name VARCHAR(150) NOT NULL,
  donor_email VARCHAR(150),
  message TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  amount BIGINT NOT NULL CHECK (amount >= 10000),
  platform_fee BIGINT NOT NULL CHECK (platform_fee >= 0),
  net_amount BIGINT GENERATED ALWAYS AS (amount - platform_fee) STORED,
  order_id VARCHAR(100) NOT NULL UNIQUE,
  idempotency_key VARCHAR(100) NOT NULL UNIQUE,
  request_hash CHAR(64) NOT NULL,
  gateway_provider gateway_provider NOT NULL DEFAULT 'MIDTRANS',
  gateway_transaction_id VARCHAR(150) UNIQUE,
  payment_method VARCHAR(50),
  snap_token_or_url TEXT,
  status donation_status NOT NULL DEFAULT 'PENDING',
  expired_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id VARCHAR(100),
  gateway_event_id VARCHAR(150),
  signature_valid BOOLEAN NOT NULL,
  raw_payload JSONB NOT NULL,
  processed_status VARCHAR(50) NOT NULL,
  error_message TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE disbursements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  requested_by UUID NOT NULL REFERENCES users(id),
  amount BIGINT NOT NULL CHECK (amount >= 50000),
  purpose_title VARCHAR(200) NOT NULL,
  purpose_details TEXT NOT NULL,
  bank_name VARCHAR(100) NOT NULL,
  account_number VARCHAR(100) NOT NULL,
  account_holder_name VARCHAR(150) NOT NULL,
  status disbursement_status NOT NULL DEFAULT 'REQUESTED',
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  transfer_receipt_url TEXT,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE campaign_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id),
  disbursement_id UUID REFERENCES disbursements(id),
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  attachment_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
