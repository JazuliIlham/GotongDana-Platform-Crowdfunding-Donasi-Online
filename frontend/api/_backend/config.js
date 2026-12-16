import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'gotongdana_dev_jwt_secret_minimum_32_characters_2026',
  piiEncryptionKey:
    process.env.PII_ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  midtransServerKey: process.env.MIDTRANS_SERVER_KEY || 'SB-Mid-server-sandbox-demo',
  midtransClientKey: process.env.VITE_MIDTRANS_CLIENT_KEY || 'SB-Mid-client-sandbox-demo',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  uploadDir: process.env.UPLOAD_DIR || (process.env.VERCEL ? '/tmp/uploads' : path.resolve(__dirname, '../../uploads')),
  databaseUrl: process.env.DATABASE_URL || '',
};

if (config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET harus minimal 32 karakter');
}
if (!/^[0-9a-fA-F]{64}$/.test(config.piiEncryptionKey)) {
  throw new Error('PII_ENCRYPTION_KEY harus 32 byte dalam format hex (64 karakter)');
}
if (config.piiEncryptionKey === config.jwtSecret) {
  throw new Error('PII_ENCRYPTION_KEY harus terpisah dari JWT_SECRET');
}
