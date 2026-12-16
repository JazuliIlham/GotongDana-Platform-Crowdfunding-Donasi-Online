import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Users, Share2, Copy } from 'lucide-react';
import { apiRequest, daysRemaining, formatRupiah } from '../api';

export default function CampaignDetailPage() {
  const { slug } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [tab, setTab] = useState('cerita');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const fetchDetail = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest(`/campaigns/${slug}`);
      setCampaign(data);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail(false);
    // Polling setiap 10 detik selama halaman terlihat (RT-01) + SSE (RT-02)
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchDetail(true);
      }
    }, 10000);

    const es = new EventSource(`/api/campaigns/${slug}/stream`);
    es.addEventListener('campaign_update', () => {
      fetchDetail(true);
    });

    return () => {
      clearInterval(timer);
      es.close();
    };
  }, [slug]);

  if (loading) return <div className="container-narrow">Memuat detail kampanye...</div>;
  if (error || !campaign) {
    return (
      <div className="container-narrow">
        <div className="alert alert-error">{error || 'Kampanye tidak ditemukan'}</div>
        <Link to="/" className="btn btn-secondary">Kembali ke Katalog</Link>
      </div>
    );
  }

  const pct = Math.min(100, Math.round((campaign.collected_amount / campaign.target_amount) * 100));
  const rawPct = Math.round((campaign.collected_amount / campaign.target_amount) * 100);
  const sisa = daysRemaining(campaign.end_date);

  return (
    <div className="container-narrow">
      <div className="card">
        <img
          src={campaign.banner_image_url}
          alt={campaign.title}
          style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }}
        />
        <div className="card-pad">
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <span className="badge badge-neutral">{campaign.category}</span>
            {campaign.status === 'COMPLETED' && <span className="badge badge-amber">Selesai</span>}
          </div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 800, margin: '0 0 8px', lineHeight: 1.3 }}>{campaign.title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', color: 'var(--ink-secondary)', marginBottom: 16 }}>
            <span>{campaign.campaigner_name}</span>
            {campaign.campaigner_verified && <CheckCircle2 size={15} color="var(--brand-emerald)" />}
            <span>(terverifikasi)</span>
          </div>

          <div className="tabular" style={{ fontSize: '1.375rem', fontWeight: 800, color: 'var(--brand-emerald)' }}>
            {formatRupiah(campaign.collected_amount)}
          </div>
          <div className="tabular" style={{ fontSize: '0.875rem', color: 'var(--ink-muted)', marginBottom: 10 }}>
            dana bersih terkumpul dari target {formatRupiah(campaign.target_amount)} ({rawPct}%)
          </div>

          <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={15} />
              <span className="tabular">{campaign.donation_count} donasi</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={15} />
              <span className="tabular">{sisa} hari lagi</span>
            </span>
          </div>

          {campaign.status === 'ACTIVE' && (
            <Link to={`/kampanye/${campaign.slug}/donasi`} className="btn btn-primary btn-full" style={{ marginTop: 18 }}>
              Donasi Sekarang
            </Link>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Yuk bantu kampanye "${campaign.title}" di GotongDana: ${window.location.href}`)}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
            >
              <Share2 size={14} />
              Bagikan ke WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
            >
              <Copy size={14} />
              {copied ? 'Tautan Disalin!' : 'Salin Tautan'}
            </button>
          </div>
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="tabs">
          <button type="button" className={`tab-btn ${tab === 'cerita' ? 'active' : ''}`} onClick={() => setTab('cerita')}>
            Cerita
          </button>
          <button type="button" className={`tab-btn ${tab === 'donatur' ? 'active' : ''}`} onClick={() => setTab('donatur')}>
            Donatur ({campaign.donors.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'dana' ? 'active' : ''}`} onClick={() => setTab('dana')}>
            Dana ({campaign.updates.length})
          </button>
        </div>

        {tab === 'cerita' && (
          <div style={{ whiteSpace: 'pre-line', color: 'var(--ink-primary)', fontSize: '0.9375rem' }}>
            {campaign.description}
          </div>
        )}

        {tab === 'donatur' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {campaign.donors.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Belum ada donasi yang masuk.</p>
            ) : (
              campaign.donors.map((d) => (
                <div key={d.id} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span>{d.donor_name}</span>
                    <span className="tabular" style={{ color: 'var(--brand-emerald)' }}>{formatRupiah(d.amount)}</span>
                  </div>
                  {d.message && <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>{d.message}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'dana' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 12, backgroundColor: 'var(--bg-canvas)', borderRadius: 8 }}>
              <span style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>Total sudah dicairkan</span>
              <strong className="tabular">{formatRupiah(campaign.disbursed_amount)}</strong>
            </div>
            {campaign.updates.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Belum ada laporan pencairan dana.</p>
            ) : (
              campaign.updates.map((u) => (
                <div key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9375rem' }}>{u.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginBottom: 6 }}>
                    {new Date(u.created_at).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>{u.content}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
