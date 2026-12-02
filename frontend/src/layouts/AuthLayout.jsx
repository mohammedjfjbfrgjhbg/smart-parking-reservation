import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import hero from '../assets/hero-parking.svg';

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-white/[0.06] lg:block">
        <img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#07100B]/90 via-background/20 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <Logo />
          <div className="max-w-md">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary" /> Disponibilités en direct
            </p>
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-white xl:text-5xl">
              Votre place vous attend, <span className="text-primary">déjà réservée.</span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/60">
              Explorez les parkings de Casablanca, visualisez les places libres et réservez
              votre créneau en quelques secondes.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-white/70">
              {['Réservation en 1 clic', 'Aucun double créneau', 'Annulation gratuite'].map((item) => (
                <span key={item} className="inline-flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-primary" /> {item}
                </span>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-white/30">Données de démonstration · Casablanca, Maroc</p>
        </div>
      </div>

      <div className="flex min-h-screen flex-col bg-[#0A0E13]">
        <div className="flex items-center justify-between p-5 sm:p-8">
          <div className="lg:hidden"><Logo /></div>
          <Link to="/" className="ml-auto inline-flex items-center gap-2 rounded-xl border border-white/[0.08] px-3.5 py-2 text-xs font-semibold text-muted transition hover:text-white">
            <ArrowLeft size={14} /> Accueil
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
          <div className="w-full max-w-[440px]">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
