import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiError } from '../services/api.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const initialForm = { name: '', email: '', password: '', confirmPassword: '' };

export function Register() {
  useDocumentTitle('Créer un compte');
  const { register, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(initialForm);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!loading && isAuthenticated) navigate('/app', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  const onChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
    setFieldErrors((current) => ({ ...current, [event.target.name]: undefined }));
  };

  const validate = () => {
    const errors = {};
    if (form.name.trim().length < 2) errors.name = 'Le nom doit contenir au moins 2 caractères.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Adresse email invalide.';
    if (form.password.length < 8) errors.password = 'Le mot de passe doit contenir au moins 8 caractères.';
    if (form.password !== form.confirmPassword) errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setError('');
    try {
      const user = await register(form);
      toast.success(`Compte créé. Bienvenue, ${user.name} !`);
      navigate('/app', { replace: true });
    } catch (requestError) {
      const details = requestError?.response?.data?.details;
      if (Array.isArray(details)) {
        setFieldErrors(Object.fromEntries(details.map((item) => [item.field, item.message])));
      }
      setError(apiError(requestError, 'Inscription impossible.'));
    } finally {
      setSubmitting(false);
    }
  };

  const strength = Math.min(4, [form.password.length >= 8, /[A-Z]/.test(form.password), /[0-9]/.test(form.password), /[^A-Za-z0-9]/.test(form.password)].filter(Boolean).length);

  return (
    <div className="animate-fade-up">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Rejoignez Smart Parking</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Créer un compte</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Réservez votre première place en moins d’une minute.
      </p>

      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="name" className="field-label">Nom complet</label>
          <div className="relative">
            <UserRound size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={onChange}
              placeholder="Votre nom"
              className="field-input pl-11"
            />
          </div>
          {fieldErrors.name && <p className="mt-1.5 text-[11px] font-semibold text-danger">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="email" className="field-label">Adresse email</label>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={onChange}
              placeholder="vous@exemple.com"
              className="field-input pl-11"
            />
          </div>
          {fieldErrors.email && <p className="mt-1.5 text-[11px] font-semibold text-danger">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="password" className="field-label">Mot de passe</label>
          <div className="relative">
            <LockKeyhole size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.password}
              onChange={onChange}
              placeholder="8 caractères minimum"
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
          <div className="mt-2 flex gap-1.5">
            {[0, 1, 2, 3].map((item) => (
              <span key={item} className={`h-1 flex-1 rounded-full transition-colors ${item < strength ? 'bg-primary' : 'bg-white/10'}`} />
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-white/30">8 caractères min. · majuscule, chiffre et symbole recommandés</p>
          {fieldErrors.password && <p className="mt-1.5 text-[11px] font-semibold text-danger">{fieldErrors.password}</p>}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="field-label">Confirmation du mot de passe</label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={onChange}
            placeholder="Répétez le mot de passe"
            className="field-input"
          />
          {fieldErrors.confirmPassword && <p className="mt-1.5 text-[11px] font-semibold text-danger">{fieldErrors.confirmPassword}</p>}
        </div>

        {error && (
          <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/[0.07] px-4 py-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-4 text-sm">
          {submitting ? 'Création du compte…' : 'Créer mon compte'} {!submitting && <ArrowRight size={16} />}
        </button>
      </form>

      <div className="mt-4 flex items-start gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
        <Check size={14} className="mt-0.5 shrink-0 text-primary" />
        <p className="text-[10px] leading-relaxed text-white/35">
          Le rôle « utilisateur » est attribué automatiquement. Aucun compte ne peut s’attribuer
          les droits administrateur depuis le formulaire.
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Déjà un compte ? <Link to="/login" className="font-bold text-primary hover:underline">Se connecter</Link>
      </p>
    </div>
  );
}
