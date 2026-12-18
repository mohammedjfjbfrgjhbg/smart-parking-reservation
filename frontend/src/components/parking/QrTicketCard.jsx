import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Clock3, Copy, QrCode, ShieldCheck } from 'lucide-react';
import brandLogo from '../../assets/logo.webp';
import { cn } from '../../utils/cn.js';

function formatElapsed(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function QrTicketCard({ pass }) {
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isCheckedIn = pass?.status === 'checked_in';
  const rate = pass?.hourlyRate ?? pass?.parking?.pricePerHour ?? 10;

  useEffect(() => {
    if (!isCheckedIn) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isCheckedIn]);

  if (!pass) return null;

  const qrPayload = JSON.stringify({
    ref: pass.referenceCode,
    pid: pass.parkingId,
  });

  const startMs = pass.checkedInAt ? new Date(pass.checkedInAt).getTime() : nowMs;
  const elapsedMs = isCheckedIn ? Math.max(0, nowMs - startMs) : 0;
  const elapsedMinutes = Math.max(1, Math.ceil(elapsedMs / 60_000));
  const estimatedMad = Math.max(1, Math.ceil(elapsedMinutes / 60)) * rate;

  const handleCopy = () => {
    navigator.clipboard?.writeText(pass.referenceCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border bg-[#0E1318] p-5',
        isCheckedIn ? 'border-primary/40' : 'border-white/10',
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <QrCode size={16} />
          </span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-white">
              QR Pass d&apos;Accès
            </p>
            <p className="text-xs text-muted">
              {isCheckedIn
                ? 'Présentez ce QR au responsable à la sortie pour le ticket et le paiement'
                : 'À scanner au parking ou validé automatiquement dès votre arrivée'}
            </p>
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider',
            isCheckedIn
              ? 'border-primary/35 bg-primary/12 text-primary'
              : 'border-white/15 bg-white/[0.06] text-white/85',
          )}
        >
          {isCheckedIn ? 'Garé · Sortie QR' : 'En route'}
        </span>
      </div>

      {/* Main Body */}
      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="shrink-0 rounded-2xl border border-white/15 bg-white p-3">
          <QRCodeSVG
            value={qrPayload}
            size={152}
            level="H"
            bgColor="#FFFFFF"
            fgColor="#0B0E11"
            imageSettings={{
              src: brandLogo,
              height: 32,
              width: 32,
              excavate: true,
            }}
          />
        </div>

        <div className="w-full flex-1 space-y-3">
          <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#131920] px-4 py-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Code du Pass
              </p>
              <p className="mt-0.5 font-mono text-xl font-black tracking-[0.14em] text-white">
                {pass.referenceCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] font-bold text-white/85 transition hover:border-primary/40 hover:text-primary"
            >
              {copied ? <Check size={13} className="text-primary" /> : <Copy size={13} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-white/[0.07] bg-[#131920] p-3">
              <p className="text-[10px] font-bold uppercase text-muted">Étage &amp; Place</p>
              <p className="mt-1 text-sm font-extrabold text-primary">
                {pass.floorName} {pass.spot?.spotNumber ? `· ${pass.spot.spotNumber}` : ''}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#131920] p-3">
              <p className="text-[10px] font-bold uppercase text-muted">Tarif Horaire</p>
              <p className="mt-1 text-sm font-extrabold text-white">{rate} MAD / heure</p>
            </div>
          </div>

          {isCheckedIn && (
            <div className="flex items-center justify-between rounded-2xl border border-primary/35 bg-primary/10 px-4 py-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                  <Clock3 size={12} /> Durée en cours
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-white">
                  {formatElapsed(elapsedMs)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Montant actuel
                </p>
                <p className="mt-0.5 text-lg font-black text-primary">{estimatedMad} MAD</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tear Line */}
      <div className="my-4 border-t border-dashed border-white/15" />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-primary" />
          Validation arrivée GPS + Facturation QR à la sortie
        </span>
        <span className="font-mono text-[10px] uppercase text-white/40">
          Smart Parking Casablanca
        </span>
      </div>
    </div>
  );
}
