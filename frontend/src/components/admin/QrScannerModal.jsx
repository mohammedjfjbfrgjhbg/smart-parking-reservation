import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  ImageUp,
  Keyboard,
  QrCode,
} from 'lucide-react';
import { Modal } from '../common/Modal.jsx';
import { reservationService } from '../../services/reservationService.js';
import { apiError } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../utils/cn.js';

const SCANNER_REGION_ID = 'smart-parking-qr-reader';
const FILE_SCANNER_REGION_ID = 'smart-parking-qr-file-reader';

export function QrScannerModal({ open, onClose, onSuccess }) {
  const toast = useToast();
  const scannerRef = useRef(null);
  const processingRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setCameraActive(false);
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      await instance.clear();
    } catch {
      // ignore cleanup errors if camera already stopped
    }
  }, []);

  const processCode = useCallback(
    async (rawCode) => {
      const cleaned = String(rawCode || '').trim();
      if (!cleaned || processingRef.current) return;
      processingRef.current = true;
      setSubmitting(true);

      try {
        const result = await reservationService.scanQr(cleaned);
        setManualCode('');
        await stopCamera();

        if (result.action === 'checked_in') {
          toast.success(result.message || 'Entrée validée par QR Code.', 5500);
        } else {
          toast.success(result.message || 'Sortie validée et place libérée.', 6500);
        }

        // Refresh Admin live floor map & queue and immediately close the QR modal
        onSuccess?.(result);
        onClose?.();
      } catch (error) {
        toast.error(apiError(error, 'Impossible de valider ce QR Code.'));
      } finally {
        setSubmitting(false);
        setTimeout(() => {
          processingRef.current = false;
        }, 600);
      }
    },
    [onClose, onSuccess, stopCamera, toast],
  );

  const startCamera = useCallback(async () => {
    setCameraError('');
    await stopCamera();

    const scanConfig = {
      fps: 12,
      qrbox: (viewfinderWidth, viewfinderHeight) => {
        const edge = Math.max(160, Math.min(240, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72)));
        return { width: edge, height: edge };
      },
    };

    try {
      const html5Qr = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = html5Qr;

      try {
        // Prefer rear camera on mobile phones
        await html5Qr.start(
          { facingMode: 'environment' },
          scanConfig,
          (decodedText) => processCode(decodedText),
          () => {},
        );
      } catch {
        // Fallback for Windows laptops / desktops with front webcam only
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras?.length) {
          throw new Error('Aucune caméra détectée sur cet appareil.');
        }
        const preferred =
          cameras.find((c) => /back|rear|environment/i.test(c.label || '')) || cameras[0];
        await html5Qr.start(
          preferred.id,
          scanConfig,
          (decodedText) => processCode(decodedText),
          () => {},
        );
      }

      setCameraActive(true);
    } catch (err) {
      scannerRef.current = null;
      setCameraActive(false);
      setCameraError(
        err?.message || "Caméra indisponible ou permission refusée. Utilisez « Image QR » ou saisissez le code ci-dessous.",
      );
    }
  }, [processCode, stopCamera]);

  const handleImageFileScan = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCameraError('');
    setSubmitting(true);
    await stopCamera();

    try {
      const fileScanner = new Html5Qrcode(FILE_SCANNER_REGION_ID);
      const decodedText = await fileScanner.scanFile(file, false);
      try {
        fileScanner.clear();
      } catch {
        // ignore clear error
      }
      setSubmitting(false);
      await processCode(decodedText);
    } catch {
      setSubmitting(false);
      toast.error("Aucun QR Code détecté dans cette image. Essayez une capture plus nette ou entrez le code.");
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraError('');
      setManualCode('');
    }
    return () => {
      stopCamera();
    };
  }, [open, stopCamera]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    processCode(manualCode);
  };

  return (
    <Modal open={open} onClose={onClose} title="Scanner QR Pass (Entrée & Sortie)" size="md">
      <div className="space-y-5 p-6">
        {/* Hidden container used strictly for QR image file decoding */}
        <div id={FILE_SCANNER_REGION_ID} className="hidden" />

        {/* Camera & QR Image Scanner Panel */}
        <div className="relative overflow-hidden rounded-3xl border border-primary/25 bg-[#090E13] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
              <QrCode size={15} /> Scan Caméra ou Image QR
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-extrabold text-white transition hover:border-primary/40 hover:text-primary">
                <ImageUp size={13} /> Image QR
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={submitting}
                  onChange={handleImageFileScan}
                />
              </label>

              <button
                type="button"
                onClick={cameraActive ? stopCamera : startCamera}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition',
                  cameraActive
                    ? 'border border-danger/35 bg-danger/15 text-danger hover:bg-danger/25'
                    : 'bg-primary text-[#07140A] hover:bg-primary-soft',
                )}
              >
                {cameraActive ? (
                  <>
                    <CameraOff size={13} /> Arrêter
                  </>
                ) : (
                  <>
                    <Camera size={13} /> Caméra
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#05080B]">
            <div id={SCANNER_REGION_ID} className="min-h-[210px] w-full" />
            {!cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                  <QrCode size={22} />
                </div>
                <p className="mt-3 text-xs font-bold text-white">
                  Activez la caméra, importez une capture du QR, ou tapez le code
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  1er scan = Entrée · 2ème scan = Sortie &amp; Facture (fermeture auto)
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="mt-3 rounded-xl border border-danger/35 bg-danger/10 px-3 py-2 text-[11px] font-semibold text-danger">
              {cameraError}
            </p>
          )}
        </div>

        {/* Manual Code Input Fallback */}
        <form onSubmit={handleManualSubmit} className="space-y-2.5">
          <label className="field-label flex items-center gap-1.5">
            <Keyboard size={13} className="text-primary" /> Saisir le code du Pass (ex: SP-YB201)
          </label>
          <div className="flex gap-2">
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
              placeholder="Ex: SP-YB201"
              className="field-input flex-1 font-mono text-sm uppercase tracking-wider"
            />
            <button
              type="submit"
              disabled={submitting || manualCode.trim().length < 3}
              className="btn-primary shrink-0 px-5 text-xs disabled:opacity-45"
            >
              {submitting ? 'Validation...' : 'Valider'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
