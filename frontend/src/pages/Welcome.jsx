import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronRight,
  Clock3,
  MapPin,
  MousePointerClick,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import hero from '../assets/hero-parking.svg';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const features = [
  {
    icon: MapPin,
    title: 'Carte interactive',
    text: 'Localisez les parkings de Casablanca et explorez leurs places sur une carte sombre et fluide.',
    tone: 'bg-primary/10 text-primary',
  },
  {
    icon: MousePointerClick,
    title: 'Grille des places',
    text: 'Visualisez instantanément les places libres, réservées ou indisponibles pour le créneau choisi.',
    tone: 'bg-sky-400/10 text-sky-300',
  },
  {
    icon: ShieldCheck,
    title: 'Zéro double réservation',
    text: 'Un index MongoDB unique partiel protège chaque créneau, même en cas de demandes simultanées.',
    tone: 'bg-primary/10 text-primary',
  },
  {
    icon: Zap,
    title: 'Confirmation immédiate',
    text: 'Choisissez une date, une heure et une place. Votre réservation est confirmée en quelques secondes.',
    tone: 'bg-warning/10 text-warning',
  },
];

const steps = [
  {
    number: '01',
    icon: MapPin,
    title: 'Trouvez un parking',
    text: 'Recherchez par nom ou par ville, ou repérez les parkings sur la carte interactive.',
  },
  {
    number: '02',
    icon: CalendarCheck2,
    title: 'Choisissez votre place',
    text: 'Sélectionnez une date et un créneau fixe d’une heure, puis cliquez sur une place libre.',
  },
  {
    number: '03',
    icon: Check,
    title: 'Confirmez et garez-vous',
    text: 'Votre place est bloquée pour vous. Retrouvez-la à tout moment dans Mes réservations.',
  },
];

export function Welcome() {
  useDocumentTitle('Réservation intelligente de parking');
  const { isAuthenticated, user } = useAuth();
  const dashboardLink = user?.role === 'admin' ? '/admin' : '/app';

  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20 lg:pb-24">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/[0.055] blur-[120px]" />
        <div className="relative grid items-center gap-14 lg:grid-cols-[1.02fr_.98fr]">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/[0.07] px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
              <Sparkles size={13} /> Nouveau · Casablanca
            </p>
            <h1 className="mt-6 max-w-xl text-[2.7rem] font-extrabold leading-[1.04] tracking-[-0.04em] text-white sm:text-6xl lg:text-[4.15rem]">
              Votre place.
              <br />
              <span className="text-primary">Sans chercher.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Smart Parking vous aide à trouver, visualiser et réserver une place de stationnement
              à Casablanca. En temps réel. Sans stress. Sans double réservation.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={isAuthenticated ? dashboardLink : '/register'} className="btn-primary px-6 py-4 text-sm">
                {isAuthenticated ? 'Accéder à mon espace' : 'Get started'} <ArrowRight size={17} />
              </Link>
              <Link to={isAuthenticated ? '/parkings' : '/login'} className="btn-secondary px-6 py-4 text-sm">
                Explorer les parkings <ChevronRight size={16} />
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  {['YB', 'SI', 'OA'].map((initials, index) => (
                    <span
                      key={initials}
                      className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-background bg-card text-[10px] font-extrabold text-white/80"
                      style={{ zIndex: 3 - index }}
                    >
                      {initials}
                    </span>
                  ))}
                </div>
                <div>
                  <div className="flex items-center gap-1 text-primary">
                    {[0, 1, 2, 3, 4].map((item) => <Star key={item} size={11} fill="currentColor" />)}
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-muted">4 parkings de démonstration</p>
                </div>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <p className="text-lg font-extrabold leading-none text-white">40</p>
                <p className="mt-1 text-[11px] font-semibold text-muted">places disponibles à réserver</p>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <p className="text-lg font-extrabold leading-none text-white">1 h</p>
                <p className="mt-1 text-[11px] font-semibold text-muted">créneaux fixes, simples</p>
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[560px] animate-fade-up [animation-delay:120ms]">
            <div className="absolute -inset-6 rounded-[3rem] bg-primary/[0.06] blur-3xl" />
            <div className="relative overflow-hidden rounded-[2.2rem] border border-white/10 bg-surface shadow-card">
              <img src={hero} alt="Parking souterrain moderne avec signalétique néon verte" className="h-[430px] w-full object-cover sm:h-[500px]" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080C10]/80 via-transparent to-transparent" />

              <div className="absolute left-5 top-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0C131A]/80 px-3 py-2 backdrop-blur-md">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/15 text-primary"><MapPin size={12} /></span>
                <div>
                  <p className="text-[10px] font-bold text-white">Casablanca, Maroc</p>
                  <p className="text-[8px] uppercase tracking-wider text-primary">En direct</p>
                </div>
              </div>

              <div className="absolute right-4 top-4 rounded-2xl border border-primary/20 bg-[#0C1710]/90 px-3.5 py-2.5 backdrop-blur-md">
                <p className="text-[9px] font-bold uppercase tracking-wider text-primary">Disponibles</p>
                <p className="mt-0.5 text-xl font-extrabold leading-none text-white">24<span className="text-xs text-muted">/40</span></p>
              </div>

              <div className="absolute inset-x-4 bottom-4 rounded-3xl border border-white/10 bg-[#111921]/90 p-4 backdrop-blur-xl sm:inset-x-5 sm:bottom-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Prochaine réservation</p>
                    <p className="mt-1 text-sm font-extrabold text-white">Parking Centre-Ville</p>
                  </div>
                  <span className="badge bg-primary/15 text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Confirmée</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-white/[0.04] px-2.5 py-2">
                    <p className="text-[8px] uppercase tracking-wider text-muted">Place</p>
                    <p className="mt-0.5 text-xs font-extrabold text-primary">A05</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] px-2.5 py-2">
                    <p className="text-[8px] uppercase tracking-wider text-muted">Date</p>
                    <p className="mt-0.5 text-xs font-extrabold text-white">Aujourd’hui</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] px-2.5 py-2">
                    <p className="text-[8px] uppercase tracking-wider text-muted">Créneau</p>
                    <p className="mt-0.5 text-xs font-extrabold text-white">18:00</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute -right-3 top-1/3 hidden rounded-2xl border border-white/10 bg-[#18212B]/95 px-3.5 py-3 shadow-xl backdrop-blur-md sm:block">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/15 text-primary"><ShieldCheck size={15} /></span>
                <div>
                  <p className="text-[10px] font-extrabold text-white">Créneau sécurisé</p>
                  <p className="text-[9px] text-muted">Anti double réservation</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature strip */}
      <section className="border-y border-white/[0.05] bg-white/[0.015]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/[0.05] px-5 sm:grid-cols-4 sm:px-8">
          {[
            ['4', 'parkings'],
            ['40', 'places'],
            ['1 h', 'créneaux fixes'],
            ['0', 'double réservation'],
          ].map(([value, label]) => (
            <div key={label} className="px-4 py-6 text-center sm:py-7">
              <p className="text-2xl font-extrabold text-white sm:text-3xl">{value}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Conçu pour être simple</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Tout ce qu’il faut pour <span className="text-primary">se garer sereinement.</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
            Une expérience fluide du premier clic jusqu’à votre place. Pensée pour les automobilistes,
            les étudiants et les gestionnaires de parkings.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="group rounded-3xl border border-white/[0.06] bg-card/70 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/20 hover:bg-card"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${feature.tone}`}>
                  <Icon size={21} />
                </span>
                <h3 className="mt-5 text-base font-extrabold text-white">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{feature.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-white/[0.05] bg-[#0A0F14]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid gap-12 lg:grid-cols-[.85fr_1.15fr]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">En trois étapes</p>
              <h2 className="mt-3 max-w-md text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                De la recherche à la place, <span className="text-primary">en moins d’une minute.</span>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
                Pas d’attente, pas d’appel, pas d’incertitude. Smart Parking rend la réservation
                aussi simple qu’un clic.
              </p>
              <Link to="/register" className="btn-primary mt-7 px-5 py-3 text-xs">
                Commencer maintenant <ArrowRight size={15} />
              </Link>
            </div>
            <div className="space-y-3">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.number} className="group flex gap-5 rounded-3xl border border-white/[0.06] bg-card/60 p-5 transition hover:border-primary/20 hover:bg-card sm:p-6">
                    <div className="flex flex-col items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Icon size={20} /></span>
                      <span className="text-[10px] font-extrabold tracking-[0.16em] text-white/25">{step.number}</span>
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-white">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="relative overflow-hidden rounded-[2.5rem] border border-primary/25 bg-gradient-to-br from-[#16261B] via-[#0F1A14] to-[#0A1115] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[520px] -translate-x-1/2 rounded-full bg-primary/15 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-10 right-0 h-48 w-48 rounded-full border border-primary/10" />
          <div className="pointer-events-none absolute -bottom-20 right-10 h-64 w-64 rounded-full border border-primary/10" />
          <p className="relative inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            <Clock3 size={12} /> Votre prochain créneau est libre
          </p>
          <h2 className="relative mx-auto mt-5 max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Prêt à ne plus tourner en rond ?
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/55 sm:text-base">
            Créez votre compte, choisissez votre place et laissez Smart Parking s’occuper du reste.
          </p>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to={isAuthenticated ? dashboardLink : '/register'} className="btn-primary px-6 py-4 text-sm">
              {isAuthenticated ? 'Ouvrir mon espace' : 'Créer mon compte'} <ArrowRight size={16} />
            </Link>
            <Link to={isAuthenticated ? '/parkings' : '/login'} className="btn-secondary px-6 py-4 text-sm">
              Se connecter
            </Link>
          </div>
          <p className="relative mt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/25">
            Démonstration universitaire · Aucun paiement réel
          </p>
        </div>
      </section>
    </div>
  );
}
