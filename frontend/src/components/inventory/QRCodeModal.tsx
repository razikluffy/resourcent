'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import { Button, Card } from '@/components/ui/primitives';
import type { Machine } from '@/types/database';

export function QRCodeModal({
  machine,
  onClose,
}: {
  machine: Machine;
  onClose: () => void;
}) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    QRCode.toDataURL(machine.qr_code_payload, {
      width: 240,
      margin: 2,
      color: { dark: '#0F2942', light: '#FFFFFF' },
    }).then(setDataUrl);
  }, [machine.qr_code_payload]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-sm space-y-4 p-6 text-center">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Machine QR Label</h3>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-slate-900">
          {dataUrl && <img src={dataUrl} alt={machine.asset_code} className="h-48 w-48" />}
          <p className="mt-2 text-lg font-extrabold tracking-wide text-[#0F2942]">
            {machine.asset_code}
          </p>
          <p className="text-xs font-semibold">{machine.name_en}</p>
          <p className="text-[11px] text-slate-500">{machine.name_ta}</p>
        </div>

        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print QR Label
          </Button>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </Card>
    </div>
  );
}
