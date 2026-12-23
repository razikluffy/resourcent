'use client';

import React, { useState } from 'react';
import { Download, Printer, Share2, X } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Button, Card } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils/money';
import { formatDateTimeIST } from '@/lib/utils/date';
import type { Rental, Shop } from '@/types/database';

export function ReceiptModal({
  rental,
  shop,
  onClose,
}: {
  rental: Rental;
  shop: Shop;
  onClose: () => void;
}) {
  const [thermalMode, setThermalMode] = useState(false);
  const [receiptLang, setReceiptLang] = useState<'en' | 'ta'>('en');

  const downloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(shop.name, 14, 18);
    doc.setFontSize(10);
    doc.text(`${shop.address}, ${shop.city}, ${shop.state}`, 14, 24);
    doc.text(`Phone: ${shop.phone}`, 14, 29);

    doc.setFontSize(12);
    doc.text(`RENTAL INVOICE: ${rental.rental_number}`, 14, 40);
    doc.setFontSize(10);
    doc.text(`Customer: ${rental.customer_name} (${rental.customer_phone})`, 14, 47);
    doc.text(`Start: ${formatDateTimeIST(rental.start_at)}`, 14, 53);
    doc.text(`Expected Return: ${formatDateTimeIST(rental.expected_return_at)}`, 14, 59);

    autoTable(doc, {
      startY: 66,
      head: [['Asset ID', 'Machine', 'Rate', 'Status']],
      body: rental.items.map((it) => [
        it.machine_asset_code || '-',
        it.machine_name || '-',
        formatINR(it.rate_paise),
        it.status,
      ]),
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
    doc.text(`Total Rental: ${formatINR(rental.total_amount_paise)}`, 14, finalY + 10);
    doc.text(`Amount Paid: ${formatINR(rental.amount_paid_paise)}`, 14, finalY + 16);
    doc.text(`Outstanding: ${formatINR(rental.outstanding_paise)}`, 14, finalY + 22);
    doc.text(`Security Deposit Held: ${formatINR(rental.deposit_held_paise)}`, 14, finalY + 28);

    doc.save(`${rental.rental_number}.pdf`);
  };

  const shareWhatsApp = () => {
    const text = `ToolMate Receipt ${rental.rental_number}\nShop: ${shop.name}\nCustomer: ${rental.customer_name}\nTotal: ${formatINR(rental.total_amount_paise)}\nPaid: ${formatINR(rental.amount_paid_paise)}\nBalance: ${formatINR(rental.outstanding_paise)}\nDeposit: ${formatINR(rental.deposit_held_paise)}`;
    const phone = (rental.customer_phone || '').replace(/\D/g, '');
    const waPhone = phone.length === 10 ? `91${phone}` : phone;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="max-h-[92vh] w-full max-w-2xl overflow-y-auto p-5">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={thermalMode ? 'outline' : 'primary'}
              onClick={() => setThermalMode(false)}
            >
              A4 Format
            </Button>
            <Button
              size="sm"
              variant={thermalMode ? 'primary' : 'outline'}
              onClick={() => setThermalMode(true)}
            >
              80mm Thermal
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setReceiptLang(receiptLang === 'en' ? 'ta' : 'en')}
            >
              {receiptLang === 'en' ? 'தமிழ்' : 'English'}
            </Button>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Printable Area */}
        <div
          className={`mx-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 ${
            thermalMode ? 'max-w-[300px] text-xs' : 'w-full text-sm'
          }`}
        >
          <div className="border-b border-slate-200 pb-3 text-center">
            <h2 className="text-lg font-extrabold text-[#0F2942]">
              {receiptLang === 'ta' && shop.name_ta ? shop.name_ta : shop.name}
            </h2>
            <p className="text-xs text-slate-600">
              {shop.address}, {shop.city}
            </p>
            <p className="text-xs text-slate-600">Ph: {shop.phone}</p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-slate-500">{receiptLang === 'ta' ? 'ரசீது எண்' : 'Rental ID'}:</p>
              <p className="font-bold">{rental.rental_number}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">{receiptLang === 'ta' ? 'வாடிக்கையாளர்' : 'Customer'}:</p>
              <p className="font-bold">{rental.customer_name}</p>
              <p>{rental.customer_phone}</p>
            </div>
          </div>

          <div className="mt-3 border-y border-slate-200 py-2 text-xs">
            <p>
              <span className="text-slate-500">Start:</span> {formatDateTimeIST(rental.start_at)}
            </p>
            <p>
              <span className="text-slate-500">Due:</span>{' '}
              {formatDateTimeIST(rental.expected_return_at)}
            </p>
          </div>

          <table className="mt-3 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5">Machine</th>
                <th className="py-1.5 text-right">Rate</th>
              </tr>
            </thead>
            <tbody>
              {rental.items.map((it) => (
                <tr key={it.id} className="border-b border-slate-100">
                  <td className="py-1.5">
                    <span className="font-semibold">{it.machine_asset_code}</span> — {it.machine_name}
                  </td>
                  <td className="py-1.5 text-right font-semibold">{formatINR(it.rate_paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span>{receiptLang === 'ta' ? 'மொத்த வாடகை' : 'Total Rental'}:</span>
              <span className="font-bold">{formatINR(rental.total_amount_paise)}</span>
            </div>
            <div className="flex justify-between">
              <span>{receiptLang === 'ta' ? 'செலுத்திய தொகை' : 'Paid'}:</span>
              <span className="font-semibold text-emerald-700">
                {formatINR(rental.amount_paid_paise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>{receiptLang === 'ta' ? 'பாக்கி தொகை' : 'Outstanding'}:</span>
              <span className="font-bold text-red-600">{formatINR(rental.outstanding_paise)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1">
              <span>{receiptLang === 'ta' ? 'பாதுகாப்பு வைப்பு' : 'Security Deposit Held'}:</span>
              <span className="font-bold">{formatINR(rental.deposit_held_paise)}</span>
            </div>
          </div>

          {shop.terms_and_conditions && (
            <p className="mt-4 whitespace-pre-line border-t border-slate-200 pt-2 text-[10px] text-slate-500">
              {shop.terms_and_conditions}
            </p>
          )}
        </div>

        <div className="no-print mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onClick={shareWhatsApp}>
            <Share2 className="h-4 w-4" /> WhatsApp
          </Button>
          <Button variant="outline" size="sm" onClick={downloadPdf}>
            <Download className="h-4 w-4" /> PDF
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
        </div>
      </Card>
    </div>
  );
}
