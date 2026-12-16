import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, HeartHandshake, Flame, GraduationCap, Stethoscope, Users, Sparkles, LayoutGrid, Heart, Smartphone, Target, SearchCheck, Search } from 'lucide-react';
import { apiRequest, daysRemaining, formatRupiah } from '../api';

const CATEGORIES = [
  { id: 'SEMUA', label: 'Semua', icon: LayoutGrid },
  { id: 'BENCANA', label: 'Bencana', icon: Flame },
  { id: 'MEDIS', label: 'Medis', icon: Stethoscope },
  { id: 'PENDIDIKAN', label: 'Pendidikan', icon: GraduationCap },
  { id: 'SOSIAL', label: 'Sosial', icon: Users },
  { id: 'KREATIF', label: 'Kreatif', icon: Sparkles },
];

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || 'SEMUA';
  const [campaigns, setCampaigns] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const setCategory = (cat) => {
    const next = new URLSearchParams(searchParams);
    if (cat === 'SEMUA') {
      next.delete('category');
    } else {
      next.set('category', cat);
    }
    setSearchParams(next);
  };

  const loadCampaigns = async (cat, st, q) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (cat && cat !== 'SEMUA') params.set('category', cat);
      if (st) params.set('status', st);
      if (q && q.trim()) params.set('q', q.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest(`/campaigns${qs}`);
      setCampaigns(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns(category, statusFilter, searchQuery);
  }, [category, statusFilter]);

  return (
    <div className="container">
      <section className="hero-ayobantu">
        <h1>Bantu sesama dengan transparansi penuh di setiap rupiah.</h1>
        <p>
          Galang dana dan berdonasi dengan aman. Setiap transaksi tercatat otomatis lewat webhook, dan setiap pencairan dipublikasikan secara terbuka.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
          <a href="#katalog" className="btn" style={{ backgroundColor: '#FFFFFF', color: '#0F766E' }}>
            <HeartHandshake size={17} />
            Mulai Berdonasi
          </a>
          <Link to="/dashboard/kampanye/baru" className="btn" style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.35)' }}>
            Galang Dana Sekarang
          </Link>
        </div>
      </section>

      {!loading && campaigns.length > 0 && (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 22 }}>
          <div className="card card-pad" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Total Dana Terkumpul</div>
            <div className="tabular" style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--brand-emerald)' }}>
              {formatRupiah(campaigns.reduce((acc, c) => acc + c.collected_amount, 0))}
            </div>
          </div>
          <div className="card card-pad" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Kampanye Ditampilkan</div>
            <div className="tabular" style={{ fontSize: '1.125rem', fontWeight: 800 }}>
              {campaigns.length} Program
            </div>
          </div>
          <div className="card card-pad" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Total Donasi Tercatat</div>
            <div className="tabular" style={{ fontSize: '1.125rem', fontWeight: 800 }}>
              {campaigns.reduce((acc, c) => acc + (c.donation_count || 0), 0)} Donasi
            </div>
          </div>
        </section>
      )}

      <div id="katalog" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadCampaigns(category, statusFilter, searchQuery);
          }}
          style={{ display: 'flex', gap: 8, flex: '1 1 260px', maxWidth: 420 }}
        >
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Cari judul kampanye atau penggalang..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Cari</button>
        </form>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => setStatusFilter('ACTIVE')} className={`btn btn-sm ${statusFilter === 'ACTIVE' ? 'btn-primary' : 'btn-secondary'}`}>
            Berlangsung
          </button>
          <button type="button" onClick={() => setStatusFilter('COMPLETED')} className={`btn btn-sm ${statusFilter === 'COMPLETED' ? 'btn-primary' : 'btn-secondary'}`}>
            Selesai
          </button>
        </div>
      </div>

      <div className="category-strip">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`category-pill ${category === cat.id ? 'active' : ''}`}
            >
              <Icon size={16} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="alert alert-error">
          {error}{' '}
          <button type="button" onClick={() => loadCampaigns(category)} className="btn btn-secondary btn-sm" style={{ marginLeft: 8 }}>
            Coba lagi
          </button>
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--ink-muted)' }}>Memuat daftar kampanye...</p>
      ) : campaigns.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          Belum ada kampanye aktif pada kategori ini.
        </div>
      ) : (
        <div className="grid-campaigns">
          {campaigns.map((c) => {
            const pct = Math.min(100, Math.round((c.collected_amount / c.target_amount) * 100));
            const rawPct = Math.round((c.collected_amount / c.target_amount) * 100);
            const sisa = daysRemaining(c.end_date);
            return (
              <Link key={c.id} to={`/kampanye/${c.slug}`} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="campaign-thumb-wrap">
                  <img
                    src={c.banner_image_url}
                    alt={c.title}
                    style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', backgroundColor: '#e5e7eb', display: 'block' }}
                  />
                  <span className="campaign-thumb-badge">{c.category}</span>
                </div>
                <div className="card-pad" style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 10 }}>
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, margin: 0, lineHeight: 1.35 }}>{c.title}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', color: 'var(--ink-secondary)' }}>
                    <span>{c.campaigner_name}</span>
                    {c.campaigner_verified && <CheckCircle2 size={14} color="var(--brand-emerald)" />}
                    {c.category === 'BENCANA' && <span className="badge badge-emerald" style={{ marginLeft: 'auto' }}>Biaya 0%</span>}
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                    <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10 }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Terkumpul</div>
                        <div className="tabular" style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--brand-emerald)' }}>
                          {formatRupiah(c.collected_amount)}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Sisa waktu ({rawPct}%)</div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8125rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                          <Clock size={13} />
                          <span className="tabular">{sisa} hari</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <section style={{ marginTop: 56, paddingTop: 40, borderTop: '1px solid var(--border-subtle)', textAlign: 'center' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 6px' }}>Kenapa GotongDana</h2>
        <p style={{ color: 'var(--ink-secondary)', margin: '0 0 32px', fontSize: '0.9375rem' }}>
          Bantu sesama dengan sistem yang terverifikasi dan dapat diaudit.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 24 }}>
          <div className="why-item">
            <Heart size={28} color="var(--brand-emerald)" style={{ marginBottom: 10 }} />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Bantu</div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
              Salurkan bantuan untuk kegiatan sosial, pendidikan, medis, dan bencana.
            </p>
          </div>
          <div className="why-item">
            <Smartphone size={28} color="var(--brand-emerald)" style={{ marginBottom: 10 }} />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Praktis</div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
              Berdonasi dari mana saja dalam 3 langkah langsung dari ponsel Anda.
            </p>
          </div>
          <div className="why-item">
            <Target size={28} color="var(--brand-emerald)" style={{ marginBottom: 10 }} />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Tepat Sasaran</div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
              Penggalang dana melalui verifikasi KYC dan moderasi admin sebelum tayang.
            </p>
          </div>
          <div className="why-item">
            <SearchCheck size={28} color="var(--brand-emerald)" style={{ marginBottom: 10 }} />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Transparan</div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
              Setiap rupiah tercatat lewat webhook dan laporan pencairan dipublikasikan.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
