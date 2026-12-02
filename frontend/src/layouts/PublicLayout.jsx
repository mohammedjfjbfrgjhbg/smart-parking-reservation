import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Logo } from '../components/common/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const links = [
  { to: '/parkings', label: 'Explorer' },
  { to: '/map', label: 'Carte' },
  { to: '/#how', label: 'Comment ça marche' },
];

export function PublicLayout() {
  const { isAuthenticated, user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.05] bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-muted transition hover:bg-white/5 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-2 sm:flex">
            {isAuthenticated ? (
              <Link to={user?.role === 'admin' ? '/admin' : '/app'} className="btn-primary px-5 py-2.5 text-xs">
                Mon espace <ArrowUpRight size={14} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost text-xs">Connexion</Link>
                <Link to="/register" className="btn-primary px-5 py-2.5 text-xs">
                  Get started <ArrowUpRight size={14} />
                </Link>
              </>
            )}
          </div>
          <button
            type="button"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white sm:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label="Menu"
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
        {open && (
          <div className="border-t border-white/[0.06] bg-background/95 px-5 py-4 sm:hidden">
            <div className="flex flex-col gap-1">
              {links.map((link) => (
                <Link key={link.label} to={link.to} className="rounded-xl px-3 py-3 text-sm font-semibold text-muted hover:bg-white/5 hover:text-white">
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 flex gap-2 border-t border-white/[0.06] pt-4">
                {isAuthenticated ? (
                  <Link to={user?.role === 'admin' ? '/admin' : '/app'} className="btn-primary flex-1 text-xs">Mon espace</Link>
                ) : (
                  <>
                    <Link to="/login" className="btn-secondary flex-1 text-xs">Connexion</Link>
                    <Link to="/register" className="btn-primary flex-1 text-xs">Créer un compte</Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="pt-[74px]">
        <Outlet />
      </main>

      <footer className="border-t border-white/[0.06] bg-[#090D12]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
              La façon la plus simple de trouver et réserver une place de parking à Casablanca.
              Disponibilités en temps réel, réservation instantanée, zéro double réservation.
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white">Plateforme</p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm text-muted">
              <Link to="/parkings" className="hover:text-primary">Rechercher un parking</Link>
              <Link to="/map" className="hover:text-primary">Carte interactive</Link>
              <Link to="/reservations" className="hover:text-primary">Mes réservations</Link>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white">Projet</p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm text-muted">
              <span>Développement Web Avancé</span>
              <span>React · Express · MongoDB</span>
              <span className="inline-flex items-center gap-2 text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Données de démonstration</span>
            </div>
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-5 py-5 text-center text-[11px] text-white/35 sm:px-8">
          © {new Date().getFullYear()} Smart Parking — Projet universitaire. Les parkings affichés sont fictifs.
        </div>
      </footer>
    </div>
  );
}
