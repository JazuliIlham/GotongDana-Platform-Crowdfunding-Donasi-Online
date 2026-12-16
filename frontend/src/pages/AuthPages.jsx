import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';

function DonationIllustration() {
  return (
    <svg viewBox="0 0 360 320" width="100%" style={{ maxWidth: 340 }} aria-hidden="true">
      <circle cx="180" cy="160" r="130" fill="#E6F4F1" />
      <rect x="118" y="54" width="124" height="212" rx="18" fill="#12211A" />
      <rect x="126" y="68" width="108" height="176" rx="10" fill="#FFFFFF" />
      <circle cx="180" cy="120" r="24" fill="#0F766E" />
      <path d="M180 132c-10-7-14-12-14-17a8 8 0 0 1 14-5 8 8 0 0 1 14 5c0 5-4 10-14 17z" fill="#FFFFFF" />
      <rect x="144" y="156" width="72" height="10" rx="5" fill="#DCE3DF" />
      <rect x="144" y="174" width="52" height="8" rx="4" fill="#EEF2EF" />
      <rect x="144" y="196" width="72" height="26" rx="8" fill="#0F766E" />
      <text x="180" y="213" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">DONASI</text>
      <circle cx="82" cy="110" r="18" fill="#FEF3C7" stroke="#B45309" strokeWidth="2" />
      <text x="82" y="114" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="800">Rp</text>
      <circle cx="278" cy="200" r="20" fill="#FEF3C7" stroke="#B45309" strokeWidth="2" />
      <text x="278" y="204" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="800">Rp</text>
    </svg>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setResetMsg('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, new_password: newPassword }),
      });
      setResetMsg(res.message);
      setForgotMode(false);
      setPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-illustration">
        <DonationIllustration />
      </div>
      <div className="card card-pad">
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.125rem', color: 'var(--brand-emerald)', marginBottom: 6 }}>
            <img src="/gambar/Logo%20Gotong%20Dana.png" alt="Logo GotongDana" style={{ width: 28, height: 28, objectFit: 'contain' }} />
            <span>GotongDana</span>
          </div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{forgotMode ? 'Reset Password' : 'Masuk ke Akun'}</h1>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        {resetMsg && <div className="alert alert-info">{resetMsg}</div>}
        {forgotMode ? (
          <form onSubmit={handleReset}>
            <div className="field">
              <label htmlFor="resetEmail">Email Terdaftar</label>
              <input id="resetEmail" type="email" className="input" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="newPass">Password Baru (minimal 8 karakter)</label>
              <input id="newPass" type="password" minLength={8} className="input" placeholder="Minimal 8 karakter" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
              {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
            <button type="button" onClick={() => setForgotMode(false)} className="btn btn-secondary btn-full" style={{ marginTop: 8 }}>
              Kembali ke Login
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" className="input" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="input" placeholder="Minimal 8 karakter" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div style={{ textAlign: 'right', marginBottom: 12 }}>
              <button
                type="button"
                onClick={() => { setForgotMode(true); setError(''); setResetMsg(''); }}
                style={{ background: 'none', border: 'none', color: 'var(--brand-emerald)', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}
              >
                Lupa password?
              </button>
            </div>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
              {submitting ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        )}
        <p style={{ marginTop: 16, fontSize: '0.875rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
          Belum memiliki akun? <Link to="/daftar" style={{ color: 'var(--brand-emerald)', fontWeight: 600 }}>Daftar Sekarang</Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agreed) {
      setError('Anda harus menyetujui Syarat & Ketentuan');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ full_name: fullName, email, password }),
      });
      try {
        const list = JSON.parse(localStorage.getItem('gd_registered_users') || '[]');
        const normalized = email.trim().toLowerCase();
        const filtered = list.filter((u) => u.email !== normalized);
        filtered.push({ full_name: fullName, email: normalized, password });
        localStorage.setItem('gd_registered_users', JSON.stringify(filtered));
      } catch {}
      navigate('/masuk');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-illustration">
        <DonationIllustration />
      </div>
      <div className="card card-pad">
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.125rem', color: 'var(--brand-emerald)', marginBottom: 6 }}>
            <img src="/gambar/Logo%20Gotong%20Dana.png" alt="Logo GotongDana" style={{ width: 28, height: 28, objectFit: 'contain' }} />
            <span>GotongDana</span>
          </div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>Daftar Sekarang</h1>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="fullName">Nama Lengkap</label>
            <input id="fullName" type="text" className="input" placeholder="Nama lengkap Anda" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="regEmail">Email</label>
            <input id="regEmail" type="email" className="input" placeholder="your@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="regPassword">Password (minimal 8 karakter)</label>
            <input id="regPassword" type="password" minLength={8} className="input" placeholder="Minimal 8 karakter" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8125rem', marginBottom: 16, cursor: 'pointer', color: 'var(--ink-secondary)' }}>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>Saya setuju Syarat &amp; Ketentuan GotongDana</span>
          </label>
          <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
            {submitting ? 'Mendaftar...' : 'Daftar'}
          </button>
        </form>
        <p style={{ marginTop: 16, fontSize: '0.875rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
          Sudah memiliki akun? <Link to="/masuk" style={{ color: 'var(--brand-emerald)', fontWeight: 600 }}>Masuk Disini</Link>
        </p>
      </div>
    </div>
  );
}
