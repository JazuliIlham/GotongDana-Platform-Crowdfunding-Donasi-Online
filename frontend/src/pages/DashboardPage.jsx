import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PlusCircle, ShieldCheck } from 'lucide-react';
import { apiRequest, formatRupiah } from '../api';
import { useAuth } from '../context/AuthContext';

export function DashboardPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updateCampaignId, setUpdateCampaignId] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateContent, setUpdateContent] = useState('');
  const [updateMsg, setUpdateMsg] = useState('');

  const handleAddUpdate = async (e) => {
    e.preventDefault();
    setUpdateMsg('');
    try {
      await apiRequest(`/campaigns/${updateCampaignId}/updates`, {
        method: 'POST',
        body: JSON.stringify({ title: updateTitle, content: updateContent }),
      });
      setUpdateCampaignId('');
      setUpdateTitle('');
      setUpdateContent('');
      setUpdateMsg('Kabar penyaluran berhasil dipublikasikan!');
    } catch (err) {
      setUpdateMsg(err.message);
    }
  };

  useEffect(() => {
    if (!user) return;
    Promise.all([apiRequest('/me/donations'), apiRequest('/me/campaigns')])
      .then(([dRes, cRes]) => {
        const serverDonations = dRes.data || [];
        let localDonations = [];
        try {
          localDonations = JSON.parse(localStorage.getItem('gd_my_donations') || '[]');
        } catch {}
        const merged = [...serverDonations];
        for (const ld of localDonations) {
          if (!merged.some((sd) => sd.order_id === ld.order_id)) {
            merged.push(ld);
          }
        }
        setDonations(merged);
        setCampaigns(cRes.data || []);
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) return <div className="container">Silakan masuk untuk melihat dashboard.</div>;

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Halo, {user.full_name}</h1>
          <div style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
            Peran: <strong>{user.role}</strong> · KYC: <span className="badge badge-neutral">{user.kyc_status}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {user.kyc_status !== 'VERIFIED' && (
            <Link to="/kyc" className="btn btn-secondary btn-sm">
              <ShieldCheck size={15} />
              Ajukan KYC
            </Link>
          )}
          {user.kyc_status === 'VERIFIED' && (
            <Link to="/dashboard/kampanye/baru" className="btn btn-primary btn-sm">
              <PlusCircle size={15} />
              Buat Kampanye
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <p>Memuat data dashboard...</p>
      ) : (
        <div style={{ display: 'grid', gap: 24 }}>
          <section className="card card-pad">
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: '0 0 12px' }}>Profil Saya</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, fontSize: '0.875rem' }}>
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>Nama Lengkap</div>
                <strong>{user.full_name}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>Email</div>
                <strong>{user.email}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>Peran</div>
                <strong>{user.role}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>Status KYC</div>
                <span className="badge badge-neutral">{user.kyc_status}</span>
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0 }}>Kampanye Saya</h2>
              {user.kyc_status === 'VERIFIED' && (
                <Link to="/dashboard/kampanye/baru" className="btn btn-primary btn-sm">Buat Kampanye Baru</Link>
              )}
            </div>
            {campaigns.length === 0 ? (
              <div style={{ backgroundColor: 'var(--bg-canvas)', padding: 18, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
                  {user.kyc_status === 'VERIFIED'
                    ? 'Anda belum membuat kampanye. Mulai galang dana untuk program sosial atau kreatif Anda.'
                    : 'Untuk mulai menggalang dana, lengkapi verifikasi identitas (KYC) terlebih dahulu.'}
                </div>
                {user.kyc_status === 'VERIFIED' ? (
                  <Link to="/dashboard/kampanye/baru" className="btn btn-primary btn-sm">Buat Kampanye Pertama</Link>
                ) : (
                  <Link to="/kyc" className="btn btn-primary btn-sm">Ajukan KYC Sekarang</Link>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {campaigns.map((c) => (
                  <div key={c.id} style={{ border: '1px solid var(--border-subtle)', borderRadius: 10, padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{c.title}</strong>
                      <span className="badge badge-neutral">{c.status}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginTop: 12, fontSize: '0.875rem' }}>
                      <div>
                        <div style={{ color: 'var(--ink-muted)' }}>Terkumpul</div>
                        <strong className="tabular">{formatRupiah(c.collected_amount)}</strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--ink-muted)' }}>Dicairkan</div>
                        <strong className="tabular">{formatRupiah(c.disbursed_amount)}</strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--ink-muted)' }}>Menunggu</div>
                        <strong className="tabular">{formatRupiah(c.requested_amount)}</strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--ink-muted)' }}>Tersedia</div>
                        <strong className="tabular" style={{ color: 'var(--brand-emerald)' }}>{formatRupiah(c.available_balance)}</strong>
                      </div>
                    </div>
                    <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Link to={`/dashboard/kampanye/${c.id}/pencairan`} className="btn btn-primary btn-sm">
                        Ajukan Pencairan
                      </Link>
                      <button type="button" onClick={() => setUpdateCampaignId(c.id)} className="btn btn-secondary btn-sm">
                        Tambah Kabar Penyaluran
                      </button>
                      {c.status === 'ACTIVE' && (
                        <Link to={`/kampanye/${c.slug}`} className="btn btn-secondary btn-sm">
                          Lihat Publik
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
                {updateMsg && <div className="alert alert-info">{updateMsg}</div>}
                {updateCampaignId && (
                  <form onSubmit={handleAddUpdate} style={{ border: '1px solid var(--brand-emerald)', borderRadius: 10, padding: 14, backgroundColor: 'var(--bg-canvas)' }}>
                    <div style={{ fontWeight: 700, marginBottom: 10 }}>Tambah Kabar Penyaluran</div>
                    <div className="field">
                      <label htmlFor="updTitle">Judul Kabar</label>
                      <input id="updTitle" type="text" className="input" value={updateTitle} onChange={(e) => setUpdateTitle(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label htmlFor="updContent">Cerita Perkembangan</label>
                      <textarea id="updContent" rows={3} className="textarea" value={updateContent} onChange={(e) => setUpdateContent(e.target.value)} required />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="submit" className="btn btn-primary btn-sm">Publikasikan</button>
                      <button type="button" onClick={() => setUpdateCampaignId('')} className="btn btn-secondary btn-sm">Batal</button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>

          <section className="card card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0 }}>Riwayat Donasi Saya</h2>
              {donations.length > 0 && (
                <span className="tabular" style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--brand-emerald)' }}>
                  Total Lunas: {formatRupiah(donations.filter((d) => d.status === 'PAID').reduce((acc, d) => acc + d.amount, 0))}
                </span>
              )}
            </div>
            {donations.length === 0 ? (
              <div style={{ backgroundColor: 'var(--bg-canvas)', padding: 18, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
                  Belum ada riwayat donasi. Mari salurkan bantuan pertama Anda hari ini.
                </div>
                <Link to="/" className="btn btn-primary btn-sm">Cari Kampanye &amp; Berdonasi</Link>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Kampanye</th>
                      <th>Nominal</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donations.map((d) => (
                      <tr key={d.order_id}>
                        <td className="tabular" style={{ fontWeight: 600 }}>{d.order_id}</td>
                        <td>{d.campaign_title}</td>
                        <td className="tabular">{formatRupiah(d.amount)}</td>
                        <td>
                          <span className={`badge ${d.status === 'PAID' ? 'badge-emerald' : d.status === 'PENDING' ? 'badge-amber' : 'badge-red'}`}>
                            {d.status}
                          </span>
                        </td>
                        <td>
                          <Link to={`/donasi/${d.order_id}`} className="btn btn-secondary btn-sm">
                            {d.status === 'PENDING' ? 'Bayar / Cek' : 'Detail'}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export function NewCampaignPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('SOSIAL');
  const [targetAmount, setTargetAmount] = useState(5000000);
  const [endDate, setEndDate] = useState('');
  const [bannerUrl, setBannerUrl] = useState('https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          target_amount: Number(targetAmount),
          end_date: new Date(endDate).toISOString(),
          banner_image_url: bannerUrl,
          description,
        }),
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-narrow">
      <div className="card card-pad">
        <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 16px' }}>Buat Kampanye Baru</h1>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="title">Judul Kampanye</label>
            <input id="title" type="text" maxLength={200} className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="category">Kategori</label>
            <select id="category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="MEDIS">MEDIS</option>
              <option value="PENDIDIKAN">PENDIDIKAN</option>
              <option value="BENCANA">BENCANA (Biaya platform 0%)</option>
              <option value="SOSIAL">SOSIAL</option>
              <option value="KREATIF">KREATIF</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="target">Target Dana (minimal Rp 100.000)</label>
            <input id="target" type="number" min={100000} className="input tabular" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="endDate">Batas Waktu</label>
            <input id="endDate" type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="bannerUrl">URL Banner</label>
            <input id="bannerUrl" type="url" className="input" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="desc">Cerita Kampanye</label>
            <textarea id="desc" rows={4} className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} required />
          </div>
          <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
            {submitting ? 'Menyimpan...' : 'Kirim untuk Moderasi'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function DisbursementPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [amount, setAmount] = useState(50000);
  const [purposeTitle, setPurposeTitle] = useState('');
  const [purposeDetails, setPurposeDetails] = useState('');
  const [bankName, setBankName] = useState('BRI');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest(`/campaigns/${id}/disbursements`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          purpose_title: purposeTitle,
          purpose_details: purposeDetails,
          bank_name: bankName,
          account_number: accountNumber,
          account_holder_name: accountHolderName,
        }),
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-narrow">
      <div className="card card-pad">
        <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 16px' }}>Ajukan Pencairan Dana</h1>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="disbAmount">Nominal Pencairan (minimal Rp 50.000)</label>
            <input id="disbAmount" type="number" min={50000} className="input tabular" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="purposeTitle">Judul Tujuan</label>
            <input id="purposeTitle" type="text" className="input" value={purposeTitle} onChange={(e) => setPurposeTitle(e.target.value)} placeholder="Tahap 1: Pembelian Material" required />
          </div>
          <div className="field">
            <label htmlFor="purposeDetails">Rincian Penggunaan</label>
            <textarea id="purposeDetails" rows={3} className="textarea" value={purposeDetails} onChange={(e) => setPurposeDetails(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="bankName">Nama Bank</label>
            <input id="bankName" type="text" className="input" value={bankName} onChange={(e) => setBankName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="accNum">Nomor Rekening</label>
            <input id="accNum" type="text" className="input tabular" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="accHolder">Nama Pemilik Rekening</label>
            <input id="accHolder" type="text" className="input" value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} required />
          </div>
          <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
            {submitting ? 'Mengirim...' : 'Ajukan Pencairan'}
          </button>
        </form>
      </div>
    </div>
  );
}
