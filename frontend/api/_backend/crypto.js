import crypto from 'node:crypto';
import { config } from './config.js';

export function encryptPII(plainText) {
  const key = Buffer.from(config.piiEncryptionKey, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function verifyMidtransSignature({ order_id, status_code, gross_amount, signature_key }) {
  if (!order_id || !status_code || !gross_amount || !signature_key) {
    return false;
  }
  const raw = `${order_id}${status_code}${gross_amount}${config.midtransServerKey}`;
  const expected = crypto.createHash('sha512').update(raw).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature_key), 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function computeMidtransSignature({ order_id, status_code, gross_amount }) {
  const raw = `${order_id}${status_code}${gross_amount}${config.midtransServerKey}`;
  return crypto.createHash('sha512').update(raw).digest('hex');
}
