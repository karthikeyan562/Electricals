export function buildWhatsAppBillUrl(bill, workshopName, lang, t) {
  const c = t.common.currencySymbol;
  const dateStr = new Date(bill.billDate).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN');

  const partLines =
    bill.parts && bill.parts.length > 0
      ? [
          `*${t.billing.step4Title}:*`,
          ...bill.parts.map((p) => {
            const name = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
            return `- ${name} x ${p.quantity} = ${c}${p.subtotal}`;
          }),
        ]
      : [];

  const labourLines =
    bill.labourItems && bill.labourItems.length > 0
      ? [
          `*${t.billing.step5Title}:*`,
          ...bill.labourItems.map((l) => `- ${l.description}: ${c}${l.amount}`),
        ]
      : [];

  const lines = [
    `*${workshopName}*`,
    `${t.billing.billNoLabel}: ${bill.billNumber}`,
    `${t.billing.billDateLabel}: ${dateStr}`,
    `${t.billing.customerLabel}: ${bill.customerName}`,
    bill.vehicleRegistration ? `${t.billing.vehicleLabel}: ${bill.vehicleRegistration}` : '',
    `${t.billing.complaintLabel}: ${bill.complaint}`,
    partLines.length > 0 ? '' : '',
    ...partLines,
    labourLines.length > 0 ? '' : '',
    ...labourLines,
    '',
    bill.otherCharges > 0 ? `${t.billing.otherChargesLabel}: ${c}${bill.otherCharges}` : '',
    bill.discount > 0 ? `${t.billing.discountLabel}: -${c}${bill.discount}` : '',
    `*${t.billing.totalAmountLabel}: ${c}${bill.totalAmount}*`,
    `${t.billing.amountReceivedLabel}: ${c}${bill.amountReceived}`,
    `${t.billing.balanceDueLabel}: ${c}${bill.balanceDue}`,
    `${t.billing.paymentStatuses[bill.paymentStatus]}`,
  ]
    .filter((line) => line !== '')
    .join('\n');

  const digits = String(bill.customerPhone || '').replace(/\D/g, '');
  const formattedPhone = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(lines);
  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadInvoiceFile(bill, workshopName, lang, t) {
  const c = t.common.currencySymbol;
  const dateStr = new Date(bill.billDate).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN');

  const partsRows = (bill.parts || [])
    .map((p) => {
      const name = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
      return `<tr><td>${escapeHtml(name)}</td><td>${p.quantity} x ${c}${p.unitPrice}</td><td style="text-align:right">${c}${p.subtotal}</td></tr>`;
    })
    .join('');

  const labourRows = (bill.labourItems || [])
    .map(
      (l) =>
        `<tr><td>${escapeHtml(l.description)}</td><td>Labour</td><td style="text-align:right">${c}${l.amount}</td></tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${lang === 'ta' ? 'ta' : 'en'}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(bill.billNumber)} - ${escapeHtml(workshopName)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #111827; max-width: 720px; margin: 24px auto; padding: 0 16px; }
  h1 { margin: 0; font-size: 22px; }
  .muted { color: #4b5563; font-size: 13px; }
  .box { background: #f3f4f6; padding: 12px; border-radius: 8px; margin: 16px 0; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  th, td { padding: 8px 6px; border-bottom: 1px solid #e5e7eb; text-align: left; }
  .tot { font-size: 18px; font-weight: bold; }
</style>
</head>
<body>
  <h1>${escapeHtml(workshopName)}</h1>
  <div class="muted">${escapeHtml(t.brand.workshopTitle)}</div>
  <div class="box">
    <div><strong>${escapeHtml(t.billing.billNoLabel)}:</strong> ${escapeHtml(bill.billNumber)}</div>
    <div><strong>${escapeHtml(t.billing.billDateLabel)}:</strong> ${escapeHtml(dateStr)}</div>
    <div><strong>${escapeHtml(t.billing.customerLabel)}:</strong> ${escapeHtml(bill.customerName)} (${escapeHtml(bill.customerPhone)})</div>
    <div><strong>${escapeHtml(t.billing.vehicleLabel)}:</strong> ${escapeHtml(bill.vehicleRegistration || '-')} ${escapeHtml(bill.vehicleBrand || '')} ${escapeHtml(bill.vehicleModel || '')}</div>
    <div><strong>${escapeHtml(t.billing.complaintLabel)}:</strong> ${escapeHtml(bill.complaint)}</div>
  </div>
  <table>
    <thead><tr><th>Item</th><th>Details</th><th style="text-align:right">Amount</th></tr></thead>
    <tbody>${partsRows}${labourRows}</tbody>
  </table>
  <div class="box">
    <div>${escapeHtml(t.billing.partsTotalLabel)}: ${c}${bill.partsTotal}</div>
    <div>${escapeHtml(t.billing.labourTotalLabel)}: ${c}${bill.labourTotal}</div>
    ${bill.otherCharges > 0 ? `<div>${escapeHtml(t.billing.otherChargesLabel)}: ${c}${bill.otherCharges}</div>` : ''}
    ${bill.discount > 0 ? `<div>${escapeHtml(t.billing.discountLabel)}: -${c}${bill.discount}</div>` : ''}
    <div class="tot">${escapeHtml(t.billing.totalAmountLabel)}: ${c}${bill.totalAmount}</div>
    <div>${escapeHtml(t.billing.amountReceivedLabel)}: ${c}${bill.amountReceived}</div>
    <div>${escapeHtml(t.billing.balanceDueLabel)}: ${c}${bill.balanceDue} (${escapeHtml(t.billing.paymentStatuses[bill.paymentStatus])})</div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${bill.billNumber || 'invoice'}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
