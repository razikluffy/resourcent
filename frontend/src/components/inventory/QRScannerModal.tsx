'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui/primitives';

export function QRScannerModal({
  onDetected,
  onClose,
}: {
  onDetected: (codeOrId: string) => void;
  onClose: () => void;
}) {
  const [manualCode, setManualCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<unknown>(null);

  useEffect(() => {
    let active = true;
    import('html5-qrcode')
      .then(({ Html5Qrcode }) => {
        if (!active) return;
        const html5QrCode = new Html5Qrcode('qr-reader-region');
        scannerRef.current = html5QrCode;
        html5QrCode
          .start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            (decodedText) => {
              try {
                const parsed = JSON.parse(decodedText);
                onDetected(parsed.code || parsed.id || decodedText);
              } catch {
                onDetected(decodedText);
              }
            },
            () => {}
          )
          .catch(() => {
            setError('Camera unavailable or permission denied. Enter Machine ID manually below.');
          });
      })
      .catch(() => {
        setError('QR scanner module could not load. Enter Machine ID manually.');
      });

    return () => {
      active = false;
      if (scannerRef.current) {
        (scannerRef.current as { stop: () => Promise<void> })
          .stop()
          .catch(() => {});
      }
    };
  }, [onDetected]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-teal-600" />
            <h3 className="text-base font-bold">Scan Machine QR Code</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div id="qr-reader-region" className="overflow-hidden rounded-xl bg-slate-900" />
        {error && <p className="text-xs text-amber-600">{error}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualCode.trim()) onDetected(manualCode.trim());
          }}
          className="flex gap-2"
        >
          <Input
            placeholder="Or enter Machine ID (e.g. BHD-001)"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            Lookup
          </Button>
        </form>
      </Card>
    </div>
  );
}
