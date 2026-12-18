import { CheckCircle2, Clock3, Layers, MapPin, Printer, Receipt, X } from 'lucide-react';
import brandLogo from '../../assets/logo.webp';
import { formatDateTime } from '../../utils/format.js';

function formatHoursAndMins(totalMinutes = 0) {
  const mins = Math.max(1, Number(totalMinutes) || 1);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min (1h facturée)`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export function ParkingReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  const rate = receipt.hourlyRate ?? receipt.parking?.pricePerHour ?? 10;
  const durationMins = receipt.durationMinutes || 1;
  const billableHours = Math.max(1, Math.ceil(durationMins / 60));
  const totalMad = receipt.totalAmountMad || billableHours * rate;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Ticket de Stationnement"
      onClick={onClose}
    >
      <div
        id="printable-parking-ticket"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#0F141A] text-white shadow-2xl"
      >
        {/* Close Button (hidden when printing) */}
        <button
          type="button"
          onClick={onClose}
          className="no-print absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:bg-white/15 hover:text-white"
          aria-label="Fermer"
        >
          <X size={15} />
        </button>

        {/* Top Official Ticket Header */}
        <div className="px-6 pb-5 pt-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-primary/35 bg-[#0B0E11] p-1.5">
            <img src={brandLogo} alt="SmartParking" className="h-full w-full object-contain" />
          </div>
          <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
            Smart Parking Casablanca
          </p>
          <h2 className="mt-1 text-xl font-black tracking-tight text-white">
            Ticket de Sortie &amp; Reçu
          </h2>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/12 px-3 py-1 text-[11px] font-extrabold text-primary">
            <CheckCircle2 size={13} /> Sortie Validée · Payé
          </span>
        </div>

        {/* Perforated Tear Divider */}
        <div className="relative flex items-center px-4">
          <span className="-ml-7 h-6 w-6 rounded-full bg-black/80" />
          <div className="mx-2 flex-1 border-t border-dashed border-white/20" />
          <span className="-mr-7 h-6 w-6 rounded-full bg-black/80" />
        </div>

        {/* Ticket Body Details */}
        <div className="space-y-4 px-6 py-5">
          {/* Parking & Reference */}
          <div className="rounded-2xl border border-white/10 bg-[#090E13] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Parking</p>
                <p className="mt-0.5 text-sm font-extrabold text-white">
                  {receipt.parking?.name || 'Smart Parking Casablanca'}
                </p>
                {receipt.parking?.address && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                    <MapPin size={11} className="shrink-0 text-primary" /> {receipt.parking.address}
                  </p>
                )}
              </div>
              <span className="rounded-xl border border-primary/35 bg-primary/10 px-2.5 py-1 font-mono text-xs font-black text-primary">
                {receipt.referenceCode}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-white/[0.07] pt-3 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted">Conducteur</p>
                <p className="mt-0.5 font-bold text-white">{receipt.user?.name || 'Client'}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase text-muted">Étage &amp; Place</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-primary">
                  <Layers size={12} /> {receipt.floorName}
                  {receipt.spot?.spotNumber ? ` · ${receipt.spot.spotNumber}` : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Entry / Exit Times & Duration Breakdown */}
          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#090E13] p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Heure d&apos;entrée</span>
              <span className="font-bold text-white">
                {formatDateTime(receipt.checkedInAt || receipt.reservedAt)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Heure de sortie</span>
              <span className="font-bold text-white">
                {formatDateTime(receipt.completedAt || new Date().toISOString())}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.07] pt-2.5">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <Clock3 size={13} className="text-primary" /> Durée de stationnement
              </span>
              <span className="font-extrabold text-white">{formatHoursAndMins(durationMins)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Tarif horaire</span>
              <span className="font-bold text-white">
                {billableHours} h × {rate} MAD/h
              </span>
            </div>
          </div>

          {/* Big Bold Total Box */}
          <div className="flex items-center justify-between rounded-2xl border border-primary/50 bg-primary/15 px-5 py-4">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">
                <Receipt size={13} /> Montant Total
              </p>
              <p className="mt-0.5 text-[11px] text-white/75">TTC · Paiement sur place</p>
            </div>
            <p className="font-mono text-3xl font-black tracking-tight text-primary">
              {totalMad} <span className="text-base font-extrabold">MAD</span>
            </p>
          </div>
        </div>

        {/* Footer Actions (hidden when printing) */}
        <div className="no-print flex items-center gap-2.5 border-t border-white/[0.08] bg-[#0A1016] px-6 py-4">
          <button
            type="button"
            onClick={handlePrint}
            className="btn-primary flex-1 py-3 text-xs"
          >
            <Printer size={15} /> Imprimer / Sauvegarder Ticket
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-5 py-3 text-xs"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
