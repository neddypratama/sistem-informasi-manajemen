import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../lib/api-client';
import { useAuthStore } from '../../stores/auth.store';
import { LogIn, AlertCircle, Lock, User } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();
  const { login } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res: any = await apiClient.post('/auth/login', { username, password });
      if (res.data?.accessToken) {
        login(res.data.accessToken, res.data.user);
        navigate('/');
      } else {
        setError('Respons server tidak menyertakan token masuk.');
      }
    } catch (err: any) {
      setError(err?.message || 'Login gagal. Periksa username dan kata sandi Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm p-7 sm:p-8 border border-slate-200">
        <div className="text-center mb-6">
          <div
            aria-hidden="true"
            className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center text-white font-extrabold text-xl mx-auto mb-3"
          >
            BP
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Masuk Bima Pratama ERP</h1>
          <p className="text-xs text-slate-500 mt-1">Pencatatan Operasional &amp; Akuntansi</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-800 text-xs"
          >
            <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5"
            >
              <User aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" />
              <span>Username atau Email</span>
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:border-emerald-600 focus:outline-none"
              placeholder="Masukkan username atau email"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5"
            >
              <Lock aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" />
              <span>Kata Sandi</span>
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:border-emerald-600 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !username || !password}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50 text-sm cursor-pointer"
          >
            <LogIn aria-hidden="true" className="w-4 h-4" />
            <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
