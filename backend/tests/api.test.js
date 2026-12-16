import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { app } from '../src/server.js';
import { computeMidtransSignature } from '../src/crypto.js';

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /health mengembalikan status ok', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
});

test('TC-02 & TC-03: Webhook signature palsu ditolak 401 dan 5 webhook paralel menghasilkan tepat 1 kredit', async () => {
  const idemKey = crypto.randomUUID();
  const checkoutRes = await fetch(`${baseUrl}/api/campaigns/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/donations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
    body: JSON.stringify({ amount: 100000, donor_name: 'Tester', is_anonymous: false, message: 'Semangat' }),
  });
  assert.equal(checkoutRes.status, 201);
  const { order_id, net_amount } = await checkoutRes.json();
  assert.equal(net_amount, 95000);

  // Signature palsu -> 401
  const badRes = await fetch(`${baseUrl}/api/webhooks/midtrans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      order_id,
      status_code: '200',
      gross_amount: '100000',
      signature_key: 'invalid_signature',
      transaction_status: 'settlement',
    }),
  });
  assert.equal(badRes.status, 401);

  // 5 webhook identik paralel -> tepat 1 kredit
  const beforeCamp = await (await fetch(`${baseUrl}/api/campaigns/renovasi-atap-sdn-04-harapan-bangsa`)).json();
  const signature_key = computeMidtransSignature({ order_id, status_code: '200', gross_amount: '100000' });
  const payload = JSON.stringify({
    order_id,
    status_code: '200',
    gross_amount: '100000',
    signature_key,
    transaction_status: 'settlement',
    fraud_status: 'accept',
  });

  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      fetch(`${baseUrl}/api/webhooks/midtrans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      })
    )
  );
  for (const r of results) {
    assert.equal(r.status, 200);
  }

  const afterCamp = await (await fetch(`${baseUrl}/api/campaigns/renovasi-atap-sdn-04-harapan-bangsa`)).json();
  assert.equal(afterCamp.collected_amount - beforeCamp.collected_amount, 95000);
});

test('TC-08: Idempotency-Key yang sama dengan isi berbeda ditolak 409', async () => {
  const idemKey = crypto.randomUUID();
  const r1 = await fetch(`${baseUrl}/api/campaigns/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/donations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
    body: JSON.stringify({ amount: 50000, donor_name: 'A' }),
  });
  assert.equal(r1.status, 201);

  const r2 = await fetch(`${baseUrl}/api/campaigns/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/donations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
    body: JSON.stringify({ amount: 100000, donor_name: 'A' }),
  });
  assert.equal(r2.status, 409);
});
