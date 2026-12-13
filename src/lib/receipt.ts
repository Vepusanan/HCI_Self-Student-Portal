import { student, UNIVERSITY } from '../data/mockData';
import type { Transaction } from '../types';
import { formatDateTime, formatMoney } from './format';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function receiptHtml(t: Transaction): string {
  const rows: [string, string][] = [
    ['Receipt / transaction reference', t.ref],
    ['Status', t.status],
    ['Date and time', formatDateTime(t.date)],
    ['Student', `${student.firstName} ${student.lastName}`],
    ['Registration number', student.regNo],
    ['Programme', student.programme],
    ['Fee', t.description],
    ['Payment method', t.methodDetail],
    ['Amount paid', formatMoney(t.amount)],
  ];
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Receipt ${esc(t.ref)}</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;max-width:640px;margin:40px auto;padding:0 24px}
h1{font-size:22px;margin:0}.sub{color:#475569;margin:4px 0 24px}
.demo{border:2px dashed #b45309;background:#fffbeb;color:#78350f;padding:12px 16px;border-radius:8px;font-weight:600;margin-bottom:24px}
table{width:100%;border-collapse:collapse}td{padding:10px 0;border-bottom:1px solid #e2e8f0;vertical-align:top}
td:first-child{color:#475569;width:45%}.amt{font-size:20px;font-weight:700}
footer{margin-top:28px;color:#475569;font-size:13px}
</style></head><body>
<h1>${esc(UNIVERSITY.name)}</h1>
<p class="sub">Payment receipt · ${esc(UNIVERSITY.portal)}</p>
<div class="demo">DEMONSTRATION RECEIPT – This was a simulated payment in an HCI prototype. No real money was transferred and this is not a valid proof of payment.</div>
<table>${rows
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td${k === 'Amount paid' ? ' class="amt"' : ''}>${esc(v)}</td></tr>`)
    .join('')}</table>
<footer>Generated ${esc(formatDateTime(new Date().toISOString()))}. Keep this reference for any enquiries.</footer>
</body></html>`;
}

export function downloadReceipt(t: Transaction) {
  const blob = new Blob([receiptHtml(t)], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Receipt-${t.ref}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printReceipt(t: Transaction) {
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  frame.setAttribute('aria-hidden', 'true');
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(receiptHtml(t));
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 200);
}
