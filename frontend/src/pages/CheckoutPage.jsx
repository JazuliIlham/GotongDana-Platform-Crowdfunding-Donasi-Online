import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, formatRupiah } from '../api';
import { useAuth } from '../context/AuthContext';

const QUICK_AMOUNTS = [10000, 50000, 100000];

export default function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [campaign, setCampaign] = useState(null);
  const [amount, setAmount] = useState(100000);
  const [donorName, setDonorName] = useState(user?.full_name || '');
  const [donorEmail, setDonorEmail] = useState(user?.email || '');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/campaigns/${slug}`)
      .then(setCampaign)
      .catch((err) => setError(err.message));
  }, [slug]);

  useEffect(() => {
    if (user && !donorName) {
      setDonorName(user.full_name);
      setDonorEmail(user.email);
    }
  }, [user]);

  const numericAmount = Number(amount) || 0;
  const fee = campaign?.category === 'BENCANA' ? 0 : Math.floor((numericAmount * 5) / 100);
  const net = Math.max(0, numericAmount - fee);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!campaign) return;
    setError('');
    setSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const res = await apiRequest(`/campaigns/${campaign.id}/donations`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          amount: numericAmount,
          donor_name: isAnonymous ? 'Hamba Allah' : donorName,
          donor_email: donorEmail || undefined,
          is_anonymous: isAnonymous,
          message,
        }),
      });
      try {
        const list = JSON.parse(localStorage.getItem('gd_my_donations') || '[]');
        list.unshift({
          order_id: res.order_id,
          campaign_title: campaign.title,
          campaign_slug: campaign.slug,
          amount: res.amount,
          platform_fee: res.platform_fee,
          net_amount: res.net_amount,
          status: 'PENDING',
          created_at: new Date().toISOString(),
        });
        localStorage.setItem('gd_my_donations', JSON.stringify(list));
      } catch {}
      navigate(`/donasi/${res.order_id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!campaign && !error) return <div className="container-narrow">Memuat halaman checkout...</div>;

  return (
    <div className="container-narrow">
      <div style={{ marginBottom: 14 }}>
        <Link to={`/kampanye/${slug}`} style={{ fontSize: '0.875rem', color: 'var(--brand-emerald)', fontWeight: 600 }}>
          Kembali ke detail kampanye
        </Link>
      </div>

      <div className="card card-pad">
        <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px' }}>Checkout Donasi</h1>
        {campaign && <p style={{ margin: '0 0 18px', fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>{campaign.title}</p>}

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Pilih Nominal Cepat</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val)}
                  className={`btn btn-sm ${numericAmount === val ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {formatRupiah(val)}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="amount">Nominal Lain (minimal Rp 10.000)</label>
            <input
              id="amount"
              type="number"
              min={10000}
              step={1000}
              className="input tabular"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="donorName">Nama Donatur</label>
            <input
              id="donorName"
              type="text"
              className="input"
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              disabled={isAnonymous}
              placeholder={isAnonymous ? 'Hamba Allah' : 'Masukkan nama Anda'}
              required={!isAnonymous}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.875rem', marginBottom: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
            <span>Sembunyikan nama saya (tampil sebagai Hamba Allah)</span>
          </label>

          <div className="field">
            <label htmlFor="donorEmail">Email (opsional)</label>
            <input
              id="donorEmail"
              type="email"
              className="input"
              value={donorEmail}
              onChange={(e) => setDonorEmail(e.target.value)}
              placeholder="nama@email.com"
            />
          </div>

          <div className="field">
            <label htmlFor="message">Pesan / Doa (opsional, maks 500 karakter)</label>
            <textarea
              id="message"
              rows={3}
              maxLength={500}
              className="textarea"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan dukungan untuk penggalang dana..."
            />
          </div>

          <div style={{ backgroundColor: 'var(--bg-canvas)', padding: 14, borderRadius: 8, marginBottom: 18, fontSize: '0.875rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: 'var(--ink-secondary)' }}>Biaya platform ({campaign?.category === 'BENCANA' ? '0%' : '5%'})</span>
              <span className="tabular">{formatRupiah(fee)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>Diterima kampanye</span>
              <span className="tabular" style={{ color: 'var(--brand-emerald)' }}>{formatRupiah(net)}</span>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
            {submitting ? 'Memproses...' : 'Lanjut Bayar'}
          </button>
        </form>
      </div>
    </div>
  );
}
