import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Ticket,
  UserRound,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { Avatar } from '../components/common/ProfileMenu.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { authService } from '../services/authService.js';
import { reservationService } from '../services/reservationService.js';
import { apiError } from '../services/api.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '../utils/format.js';

export function Profile() {
  useDocumentTitle('Mon profil');
  const { user, updateUser, logout, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: user?.name || '', currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ total: 0, active: 0, next: null });

  useEffect(() => {
    let cancelled = false;
    reservationService.mine()
      .then((items) => {
        if (cancelled) return;
        const active = items.filter((item) => item.status === 'confirmed');
        setStats({
          total: items.length,
          active: active.length,
          next: active.sort((a, b) => new Date(a.startAt) - new Date(b.startAt))[0] || null,
        });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const onChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      setError('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }
    if (form.newPassword && form.newPassword.length < 8) {
      setError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (form.newPassword && !form.currentPassword) {
      setError('Le mot de passe actuel est requis pour le modifier.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = { name: form.name.trim() };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      const updated = await authService.updateProfile(payload);
      updateUser(updated);
      setForm((current) => ({ ...current, currentPassword: '', newPassword: '', confirmPassword: '' }));
      toast.success('Profil mis à jour.');
    } catch (requestError) {
      setError(apiError(requestError, 'Mise à jour impossible.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Mon compte" title="Profil" description="Gérez vos informations personnelles et votre mot de passe." />

      <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <div className="space-y-4">
          <section className="surface-card overflow-hidden">
            <div className="relative h-24 bg-gradient-to-br from-primary/20 via-primary/5 to-transparent">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(117,247,121,.2),transparent_60%)]" />
            </div>
            <div className="-mt-9 px-6 pb-6">
              <div className="flex items-end justify-between gap-3">
                <div className="rounded-3xl border-4 border-[#1A222C] bg-[#1A222C]"><Avatar user={user} size="lg" /></div>
                <span className="badge mb-1 bg-primary/12 text-primary"><ShieldCheck size={12} /> {isAdmin ? 'Administrateur' : 'Membre'}</span>
              </div>
              <h2 className="mt-3 text-xl font-extrabold text-white">{user?.name}</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><Mail size={13} /> {user?.email}</p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-white/[0.035] p-3.5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-muted"><Ticket size={11} /> Réservations</p>
                  <p className="mt-1 text-xl font-extrabold leading-none text-white">{stats.total}</p>
                </div>
                <div className="rounded-2xl bg-white/[0.035] p-3.5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-muted"><CalendarDays size={11} /> Actives</p>
                  <p className="mt-1 text-xl font-extrabold leading-none text-primary">{stats.active}</p>
                </div>
              </div>

              {stats.next ? (
                <Link to="/reservations" className="mt-3 block rounded-2xl border border-primary/15 bg-primary/[0.06] p-3.5 transition hover:bg-primary/[0.1]">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-primary">Prochaine réservation</p>
                  <p className="mt-1 text-xs font-extrabold text-white">{stats.next.parking?.name || 'Parking'} · {stats.next.spot?.spotNumber || '—'}</p>
                  <p className="mt-0.5 text-[10px] text-muted">{formatDate(stats.next.date)} · {stats.next.startTime} – {stats.next.endTime}</p>
                </Link>
              ) : (
                <Link to="/parkings" className="mt-3 block rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-center transition hover:bg-white/[0.04]">
                  <p className="text-[11px] font-semibold text-muted">Aucune réservation à venir · <span className="text-primary">Réserver</span></p>
                </Link>
              )}
            </div>
          </section>

          <div className="surface-card space-y-2 p-3">
            <Link to="/reservations" className="flex items-center gap-3 rounded-2xl px-3.5 py-3 text-xs font-semibold text-muted transition hover:bg-white/5 hover:text-white">
              <Ticket size={16} /> Mes réservations
            </Link>
            {isAdmin && (
              <Link to="/admin" className="flex items-center gap-3 rounded-2xl px-3.5 py-3 text-xs font-semibold text-sky-300/85 transition hover:bg-sky-400/10">
                <ShieldCheck size={16} /> Console administrateur
              </Link>
            )}
            <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-xs font-semibold text-danger transition hover:bg-danger/10">
              <LogOut size={16} /> Se déconnecter
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="surface-card h-fit p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary"><UserRound size={18} /></span>
            <div>
              <h2 className="text-sm font-extrabold text-white">Informations personnelles</h2>
              <p className="text-[11px] text-muted">Votre nom et votre mot de passe.</p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="profile-name" className="field-label">Nom complet</label>
              <input id="profile-name" name="name" value={form.name} onChange={onChange} className="field-input" placeholder="Votre nom" />
            </div>
            <div>
              <label htmlFor="profile-email" className="field-label">Adresse email</label>
              <input id="profile-email" value={user?.email || ''} disabled className="field-input opacity-50" />
              <p className="mt-1.5 text-[10px] text-white/25">L’adresse email ne peut pas être modifiée.</p>
            </div>
          </div>

          <div className="my-6 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">
            <KeyRound size={13} /> Changer le mot de passe
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="currentPassword" className="field-label">Mot de passe actuel</label>
              <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" value={form.currentPassword} onChange={onChange} className="field-input" placeholder="••••••••" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="newPassword" className="field-label">Nouveau mot de passe</label>
                <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" value={form.newPassword} onChange={onChange} className="field-input" placeholder="8 caractères min." />
              </div>
              <div>
                <label htmlFor="confirmPassword" className="field-label">Confirmation</label>
                <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={onChange} className="field-input" placeholder="Répéter" />
              </div>
            </div>
          </div>

          {error && <div className="mt-4 rounded-2xl border border-danger/20 bg-danger/[0.07] px-4 py-3 text-xs font-semibold text-danger">{error}</div>}

          <button type="submit" disabled={saving} className="btn-primary mt-6 w-full py-3.5 text-sm">
            {saving ? 'Enregistrement…' : 'Enregistrer les modifications'} {!saving && <CheckCircle2 size={15} />}
          </button>
          <p className="mt-3 text-center text-[10px] leading-relaxed text-white/25">
            La modification du mot de passe nécessite votre mot de passe actuel.
          </p>
        </form>
      </div>
    </div>
  );
}
