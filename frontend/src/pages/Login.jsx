import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiError } from '../services/api.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const DEMO_EMAIL = 'yassine@smartparking.demo';
const DEMO_PASSWORD = 'Demo1234!';

export function Login() {
  useDocumentTitle('Connexion');
  const { login, isAuthenticated, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate(user?.role === 'admin' ? '/admin' : '/app', { replace: true });
    }
  }, [loading, isAuthenticated, user, navigate]);

  const onChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const currentUser = await login(form);
      toast.success(`Bienvenue, ${currentUser.name} !`);
      const requested = location.state?.from;
      const target =
        currentUser.role === 'admin'
          ? '/admin'
          : requested && !requested.startsWith('/admin')
            ? requested
            : '/app';
      navigate(target, { replace: true });
    } catch (requestError) {
      setError(apiError(requestError, 'Connexion impossible.'));
    } finally {
      setSubmitting(false);
    }
  };

  const useDemo = () => {
    setForm({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    setError('');
  };

  return (
    <div className="animate-fade-up">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Bon retour parmi nous</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Connexion</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Accédez à vos réservations et à vos parkings préférés.
      </p>

      {searchParams.get('reason') === 'session' && (
        <div className="mt-5 rounded-2xl border border-warning/20 bg-warning/[0.07] px-4 py-3 text-xs font-semibold text-warning">
          Votre session a expiré. Veuillez vous reconnecter.
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-7 space-y-4">
        <div>
          <label htmlFor="email" className="field-label">Adresse email</label>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={onChange}
              placeholder="vous@exemple.com"
              className="field-input pl-11"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="field-label">Mot de passe</label>
          </div>
          <div className="relative">
            <LockKeyhole size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={onChange}
              placeholder="Votre mot de passe"
              className="field-input px-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/35 transition hover:text-white"
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/[0.07] px-4 py-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-4 text-sm">
          {submitting ? 'Connexion…' : 'Se connecter'} {!submitting && <ArrowRight size={16} />}
        </button>
      </form>

      <div className="mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              <Sparkles size={12} /> Compte de démonstration
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {DEMO_EMAIL} · mot de passe <span className="font-bold text-white/70">{DEMO_PASSWORD}</span>
            </p>
          </div>
          <button type="button" onClick={useDemo} className="shrink-0 rounded-xl border border-primary/20 px-2.5 py-1.5 text-[10px] font-bold text-primary transition hover:bg-primary/10">
            Remplir
          </button>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-white/25">
          Le compte administrateur est initialisé via les variables ADMIN_EMAIL / ADMIN_PASSWORD du seed.
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Pas encore de compte ?{' '}
        <Link to="/register" className="font-bold text-primary hover:underline">Créer un compte</Link>
      </p>
    </div>
  );
}
