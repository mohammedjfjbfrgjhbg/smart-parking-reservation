import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { ParkingCard } from '../components/parking/ParkingCard.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { parkingService } from '../services/parkingService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function Parkings() {
  useDocumentTitle('Explorer les parkings');
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    parkingService
      .list({ search: search || undefined, city: city || undefined })
      .then((data) => { if (!cancelled) setParkings(data); })
      .catch((error) => { if (!cancelled) toast.error(apiError(error, 'Impossible de charger les parkings.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [search, city, toast]);

  const cities = useMemo(() => [...new Set(parkings.map((parking) => parking.city).filter(Boolean))], [parkings]);
  const totalAvailable = parkings.reduce((sum, parking) => sum + (parking.availableNow || 0), 0);

  const applyFilters = (event) => {
    event.preventDefault();
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (city) params.city = city;
    setSearchParams(params);
  };

  const reset = () => {
    setSearch('');
    setCity('');
    setSearchParams({});
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Explorer"
        title="Trouvez votre prochaine place"
        description="Parcourez les parkings de Casablanca et voyez les places libres en temps réel."
        actions={
          <div className="flex items-center gap-2 rounded-2xl border border-primary/15 bg-primary/[0.06] px-4 py-2.5 text-xs font-bold text-primary">
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary" />
            {totalAvailable} places libres
          </div>
        }
      />

      <form onSubmit={applyFilters} className="surface-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un parking, une adresse…"
            className="field-input pl-11"
            aria-label="Rechercher un parking"
          />
        </div>
        <div className="relative sm:w-52">
          <MapPin size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <select value={city} onChange={(event) => setCity(event.target.value)} className="field-select pl-11" aria-label="Filtrer par ville">
            <option value="">Toutes les villes</option>
            {(cities.length ? cities : ['Casablanca']).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-primary shrink-0 py-3.5 text-xs"><SlidersHorizontal size={15} /> Rechercher</button>
        {(search || city) && <button type="button" onClick={reset} className="btn-ghost shrink-0 text-xs"><X size={14} /> Réinitialiser</button>}
      </form>

      {loading ? (
        <LoadingScreen label="Recherche des parkings disponibles…" />
      ) : parkings.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {parkings.map((parking, index) => <ParkingCard key={parking.id} parking={parking} index={index} />)}
        </div>
      ) : (
        <EmptyState
          icon={Compass}
          title="Aucun parking trouvé"
          description="Essayez un autre nom ou une autre ville, ou réinitialisez les filtres."
          actionLabel="Voir tous les parkings"
          onAction={reset}
        />
      )}
    </div>
  );
}
