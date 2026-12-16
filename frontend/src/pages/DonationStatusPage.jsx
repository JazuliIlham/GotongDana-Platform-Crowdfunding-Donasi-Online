import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { apiRequest, formatRupiah } from '../api';

export default function DonationStatusPage() {
  const { orderId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [payMethod, setPayMethod] = useState('QRIS');
  const [error, setError] = useState('');

  const fetchStatus = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest(`/donations/${orderId}/status`);
      setData(res);
      setError('');
      try {
        const list = JSON.parse(localStorage.getItem('gd_my_donations') || '[]');
        const idx = list.findIndex((item) => item.order_id === res.order_id);
        if (idx >= 0) {
          list[idx].status = res.status;
          list[idx].paid_at = res.paid_at;
          localStorage.setItem('gd_my_donations', JSON.stringify(list));
        }
      } catch {}
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus(false);
    const start = Date.now();
    // Polling 3 detik maksimal 2 menit (Lampiran E)
    const timer = setInterval(() => {
      if (Date.now() - start > 120000) {
        clearInterval(timer);
        return;
      }
      fetchStatus(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [orderId]);

  const handleSimulate = async (transaction_status) => {
    setSimulating(true);
    setError('');
    try {
      await apiRequest('/sandbox/simulate-payment', {
        method: 'POST',
        body: JSON.stringify({ order_id: orderId, transaction_status }),
      });
      await fetchStatus(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulating(false);
    }
  };

  if (loading) return <div className="container-narrow">Memeriksa status pembayaran...</div>;
  if (error && !data) {
    return (
      <div className="container-narrow">
        <div className="alert alert-error">{error}</div>
        <Link to="/" className="btn btn-secondary">Kembali ke Beranda</Link>
      </div>
    );
  }

  return (
    <div className="container-narrow">
      <div className="card card-pad">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          {data.status === 'PAID' && <CheckCircle2 size={28} color="var(--brand-emerald)" />}
          {data.status === 'PENDING' && <Clock size={28} color="var(--accent-amber)" />}
          {['EXPIRED', 'FAILED'].includes(data.status) && <XCircle size={28} color="var(--danger-red)" />}
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Order ID</div>
            <div className="tabular" style={{ fontWeight: 700 }}>{data.order_id}</div>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <span
            className={`badge ${
              data.status === 'PAID' ? 'badge-emerald' : data.status === 'PENDING' ? 'badge-amber' : 'badge-red'
            }`}
          >
            Status: {data.status}
          </span>
        </div>

        <div style={{ backgroundColor: 'var(--bg-canvas)', padding: 14, borderRadius: 8, marginBottom: 16, fontSize: '0.875rem' }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>{data.campaign_title}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span>Nominal Donasi</span>
            <span className="tabular">{formatRupiah(data.amount)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>Dana Bersih ke Kampanye</span>
            <span className="tabular" style={{ color: 'var(--brand-emerald)' }}>{formatRupiah(data.net_amount)}</span>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {data.status === 'PENDING' && (
          <div className="alert alert-warn" style={{ marginBottom: 16 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Simulator Midtrans Sandbox</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <button type="button" onClick={() => setPayMethod('QRIS')} className={`btn btn-sm ${payMethod === 'QRIS' ? 'btn-primary' : 'btn-secondary'}`}>
                QRIS
              </button>
              <button type="button" onClick={() => setPayMethod('VA')} className={`btn btn-sm ${payMethod === 'VA' ? 'btn-primary' : 'btn-secondary'}`}>
                Virtual Account
              </button>
            </div>
            {payMethod === 'QRIS' ? (
              <div style={{ backgroundColor: '#FFFFFF', padding: 12, borderRadius: 8, textAlign: 'center', marginBottom: 12 }}>
                <svg viewBox="0 0 100 100" width="120" height="120" aria-label="QRIS Simulasi">
                  <rect width="100" height="100" fill="#FFFFFF" />
                  <rect x="8" y="8" width="24" height="24" fill="#12211A" />
                  <rect x="12" y="12" width="16" height="16" fill="#FFFFFF" />
                  <rect x="16" y="16" width="8" height="8" fill="#12211A" />
                  <rect x="68" y="8" width="24" height="24" fill="#12211A" />
                  <rect x="72" y="12" width="16" height="16" fill="#FFFFFF" />
                  <rect x="76" y="16" width="8" height="8" fill="#12211A" />
                  <rect x="8" y="68" width="24" height="24" fill="#12211A" />
                  <rect x="12" y="72" width="16" height="16" fill="#FFFFFF" />
                  <rect x="16" y="76" width="8" height="8" fill="#12211A" />
                  <rect x="40" y="40" width="20" height="20" fill="#0F766E" />
                  <rect x="44" y="12" width="12" height="12" fill="#12211A" />
                  <rect x="68" y="44" width="16" height="12" fill="#12211A" />
                  <rect x="44" y="72" width="20" height="12" fill="#12211A" />
                </svg>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 4 }}>QRIS Sandbox — {data.order_id}</div>
              </div>
            ) : (
              <div style={{ backgroundColor: '#FFFFFF', padding: 12, borderRadius: 8, marginBottom: 12, fontSize: '0.875rem', color: 'var(--ink-primary)' }}>
                <div style={{ color: 'var(--ink-muted)', fontSize: '0.75rem' }}>Nomor Virtual Account BCA (Simulasi)</div>
                <div className="tabular" style={{ fontWeight: 800, fontSize: '1.125rem', letterSpacing: '0.04em' }}>88010{data.order_id.slice(-8)}</div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={simulating}
                onClick={() => handleSimulate('settlement')}
                className="btn btn-primary btn-sm"
              >
                Simulasikan Bayar Sukses (PAID)
              </button>
              <button
                type="button"
                disabled={simulating}
                onClick={() => handleSimulate('expire')}
                className="btn btn-secondary btn-sm"
              >
                Simulasikan Kedaluwarsa (EXPIRED)
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => fetchStatus(false)} className="btn btn-secondary">
            <RefreshCw size={15} />
            Periksa Lagi
          </button>
          {data.status === 'PAID' && (
            <button type="button" onClick={() => window.print()} className="btn btn-secondary">
              Cetak Bukti Donasi
            </button>
          )}
          {data.campaign_slug && (
            <Link to={`/kampanye/${data.campaign_slug}`} className="btn btn-primary">
              Lihat Kampanye
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
