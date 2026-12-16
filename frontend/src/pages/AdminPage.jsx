import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, formatRupiah } from '../api';
import { useAuth } from '../context/AuthContext';

export function AdminPage() {
  const { user } = useAuth();
  const [queues, setQueues] = useState({ kycQueue: [], campaignQueue: [], disbursementQueue: [], activeCampaigns: [] });
  const [error, setError] = useState('');

  const loadQueues = async () => {
    try {
      const data = await apiRequest('/admin/queues');
      setQueues(data);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') loadQueues();
  }, [user]);

  if (!user || user.role !== 'ADMIN') {
    return <div className="container">Halaman ini hanya dapat diakses oleh Admin.</div>;
  }

  const reviewKyc = async (id, action) => {
    await apiRequest(`/admin/users/${id}/kyc`, {
      method: 'PATCH',
      body: JSON.stringify({ action, reason: action === 'REJECT' ? 'Dokumen kurang jelas' : undefined }),
    });
    loadQueues();
  };

  const reviewCampaign = async (id, action) => {
    await apiRequest(`/admin/campaigns/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ action, reason: action === 'REJECT' ? 'Perlu perbaikan deskripsi' : undefined }),
    });
    loadQueues();
  };

  const reviewDisbursement = async (id, action) => {
    await apiRequest(`/admin/disbursements/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({
        action,
        transfer_receipt_url:
          action === 'APPROVE'
            ? 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=80'
            : undefined,
        rejection_reason: action === 'REJECT' ? 'Rincian belum lengkap' : undefined,
      }),
    });
    loadQueues();
  };

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Panel Moderasi Admin</h1>
        <Link to="/admin/webhook" className="btn btn-secondary btn-sm">Log Webhook</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
        <div className="card card-pad" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Antrean KYC</div>
          <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{queues.kycQueue.length}</div>
        </div>
        <div className="card card-pad" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Antrean Kampanye</div>
          <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{queues.campaignQueue.length}</div>
        </div>
        <div className="card card-pad" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Antrean Pencairan</div>
          <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{queues.disbursementQueue.length}</div>
        </div>
        <div className="card card-pad" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Kampanye Aktif/Suspend</div>
          <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--brand-emerald)' }}>
            {(queues.activeCampaigns || []).length}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 20 }}>
        <section className="card card-pad">
          <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, margin: '0 0 10px' }}>Antrean KYC ({queues.kycQueue.length})</h2>
          {queues.kycQueue.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Tidak ada antrean KYC.</p>
          ) : (
            queues.kycQueue.map((u) => (
              <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <strong>{u.full_name}</strong> ({u.email})
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => reviewKyc(u.id, 'APPROVE')} className="btn btn-primary btn-sm">Setujui</button>
                  <button type="button" onClick={() => reviewKyc(u.id, 'REJECT')} className="btn btn-danger btn-sm">Tolak</button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card card-pad">
          <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, margin: '0 0 10px' }}>Antrean Kampanye ({queues.campaignQueue.length})</h2>
          {queues.campaignQueue.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Tidak ada antrean kampanye.</p>
          ) : (
            queues.campaignQueue.map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <strong>{c.title}</strong> · Target {formatRupiah(c.target_amount)}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => reviewCampaign(c.id, 'APPROVE')} className="btn btn-primary btn-sm">Setujui</button>
                  <button type="button" onClick={() => reviewCampaign(c.id, 'REJECT')} className="btn btn-danger btn-sm">Tolak</button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card card-pad">
          <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, margin: '0 0 10px' }}>Antrean Pencairan ({queues.disbursementQueue.length})</h2>
          {queues.disbursementQueue.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Tidak ada antrean pencairan.</p>
          ) : (
            queues.disbursementQueue.map((d) => (
              <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <strong>{d.purpose_title}</strong> · <span className="tabular">{formatRupiah(d.amount)}</span>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--ink-secondary)' }}>
                    {d.bank_name} {d.account_number} a.n. {d.account_holder_name}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => reviewDisbursement(d.id, 'APPROVE')} className="btn btn-primary btn-sm">Setujui</button>
                  <button type="button" onClick={() => reviewDisbursement(d.id, 'REJECT')} className="btn btn-danger btn-sm">Tolak</button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card card-pad">
          <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, margin: '0 0 10px' }}>
            Kelola Kampanye Aktif &amp; Ditangguhkan ({(queues.activeCampaigns || []).length})
          </h2>
          {(queues.activeCampaigns || []).length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Tidak ada kampanye aktif.</p>
          ) : (
            (queues.activeCampaigns || []).map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-subtle)', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <strong>{c.title}</strong>{' '}
                  <span className={`badge ${c.status === 'ACTIVE' ? 'badge-emerald' : 'badge-red'}`}>{c.status}</span>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--ink-secondary)' }}>
                    Terkumpul {formatRupiah(c.collected_amount)} / {formatRupiah(c.target_amount)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {c.status === 'ACTIVE' ? (
                    <button type="button" onClick={() => reviewCampaign(c.id, 'SUSPEND')} className="btn btn-danger btn-sm">Tangguhkan</button>
                  ) : (
                    <button type="button" onClick={() => reviewCampaign(c.id, 'APPROVE')} className="btn btn-primary btn-sm">Aktifkan Kembali</button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

export function WebhookLogsPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [orderIdFilter, setOrderIdFilter] = useState('');

  const loadLogs = async () => {
    const qs = orderIdFilter ? `?order_id=${encodeURIComponent(orderIdFilter)}` : '';
    const res = await apiRequest(`/admin/webhook-logs${qs}`);
    setLogs(res.data || []);
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') loadLogs();
  }, [user]);

  if (!user || user.role !== 'ADMIN') {
    return <div className="container">Halaman ini hanya dapat diakses oleh Admin.</div>;
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Log Webhook Midtrans</h1>
        <Link to="/admin" className="btn btn-secondary btn-sm">Kembali ke Antrean</Link>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          type="text"
          className="input"
          style={{ maxWidth: 320 }}
          placeholder="Filter order_id..."
          value={orderIdFilter}
          onChange={(e) => setOrderIdFilter(e.target.value)}
        />
        <button type="button" onClick={loadLogs} className="btn btn-primary btn-sm">Cari</button>
      </div>
      <div className="card card-pad table-wrap">
        <table>
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Order ID</th>
              <th>Signature</th>
              <th>Hasil Proses</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Belum ada log webhook.</td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id}>
                  <td className="tabular">{new Date(l.received_at).toLocaleString('id-ID')}</td>
                  <td className="tabular">{l.order_id || '-'}</td>
                  <td>{l.signature_valid ? 'Valid' : 'Palsu'}</td>
                  <td><span className="badge badge-neutral">{l.processed_status}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
