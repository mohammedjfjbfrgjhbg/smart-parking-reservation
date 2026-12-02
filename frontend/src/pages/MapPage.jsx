import { useEffect, useState } from 'react';
import { ParkingMap } from '../components/parking/ParkingMap.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { parkingService } from '../services/parkingService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function MapPage() {
  useDocumentTitle('Carte des parkings');
  const toast = useToast();
  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    parkingService.list()
      .then((data) => { if (!cancelled) setParkings(data); })
      .catch((error) => { if (!cancelled) toast.error(apiError(error, 'Impossible de charger la carte.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [toast]);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Géolocalisation"
        title="Carte des parkings"
        description="Repérez les parkings de Casablanca et leurs disponibilités sur la carte."
      />
      {loading ? <LoadingScreen label="Chargement de la carte…" /> : <ParkingMap parkings={parkings} height="h-[560px]" />}
      <p className="text-[11px] leading-relaxed text-white/30">
        Carte fournie par OpenStreetMap. Les positions et parkings présentés sont des données de démonstration.
      </p>
    </div>
  );
}
