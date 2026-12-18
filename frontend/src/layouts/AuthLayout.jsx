import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import authHero from '../assets/auth-hero.jpg';

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-white/[0.06] bg-[#091119] lg:block">
        <img
          src={authHero}
          alt="SmartParking Casablanca"
          className="h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#0A0E13] to-transparent" />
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
