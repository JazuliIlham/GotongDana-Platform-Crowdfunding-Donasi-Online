import { useState } from 'react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';

export default function KycPage() {
  const { user, refreshMe } = useAuth();
  const [nik, setNik] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!user) return <div className="container-narrow">Silakan masuk terlebih dahulu.</div>;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!/^\d{16}$/.test(nik)) {
      setError('NIK harus terdiri dari 16 digit angka');
      return;
    }
    if (!file) {
      setError('Foto KTP wajib diunggah');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('purpose', 'KTP');
      const uploaded = await apiRequest('/uploads', { method: 'POST', body: fd });
      await apiRequest('/users/kyc', {
        method: 'POST',
        body: JSON.stringify({ ktp_number: nik, upload_id: uploaded.id }),
      });
      await refreshMe();
      setSuccess('Pengajuan KYC berhasil dikirim dan menunggu tinjauan admin.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-narrow">
      <div className="card card-pad">
        <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 8px' }}>Verifikasi Identitas (KYC)</h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)', margin: '0 0 16px' }}>
          Status saat ini: <span className="badge badge-neutral">{user.kyc_status}</span>
        </p>

        {user.kyc_status === 'VERIFIED' && (
          <div className="alert alert-info">Akun Anda sudah terverifikasi. Anda dapat membuat kampanye dan mencairkan dana.</div>
        )}
        {user.kyc_status === 'PENDING' && (
          <div className="alert alert-warn">Pengajuan KYC Anda sedang ditinjau oleh admin.</div>
        )}
        {user.kyc_status === 'REJECTED' && (
          <div className="alert alert-error">
            Pengajuan ditolak: {user.kyc_rejection_reason}. Silakan perbaiki dan ajukan ulang.
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-info">{success}</div>}

        {(user.kyc_status === 'UNVERIFIED' || user.kyc_status === 'REJECTED') && (
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="nik">NIK (16 digit)</label>
              <input
                id="nik"
                type="text"
                maxLength={16}
                className="input tabular"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="3201012345678901"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="ktpFile">Foto KTP (JPG/PNG maksimal 2 MB)</label>
              <input
                id="ktpFile"
                type="file"
                accept="image/jpeg,image/png"
                className="input"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </div>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
              {submitting ? 'Mengunggah...' : 'Ajukan KYC'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
