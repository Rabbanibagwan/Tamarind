import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export async function shareHtmlAsPdf(
  html: string,
  _filename: string
): Promise<{ uri: string }> {
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Share PDF',
      UTI: 'com.adobe.pdf',
    });
  }
  return { uri };
}

export async function printHtml(html: string): Promise<void> {
  await Print.printAsync({ html });
}

export function farmerPattiHtml(data: {
  businessName: string;
  businessDate: string;
  farmerName: string;
  serialNo: number;
  netWeight: number;
  farmerRate: number;
  gross: number;
  hamali: number;
  bhada: number;
  stationery: number;
  netPayable: number;
}): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
  <style>
    body{font-family:Georgia,serif;padding:24px;color:#3b2414}
    h1{font-size:22px;margin:0 0 8px}
    .row{display:flex;justify-content:space-between;margin:6px 0}
    .total{font-size:20px;font-weight:bold;border-top:2px solid #8b5a2b;padding-top:8px;margin-top:12px}
  </style></head><body>
  <h1>${escapeHtml(data.businessName)} — Farmer Patti</h1>
  <div>Date: ${escapeHtml(data.businessDate)}</div>
  <div>Farmer: ${escapeHtml(data.farmerName)}</div>
  <div>Serial: ${data.serialNo}</div>
  <hr/>
  <div class="row"><span>Net Weight</span><span>${data.netWeight} kg</span></div>
  <div class="row"><span>Farmer Rate</span><span>₹${data.farmerRate}/kg</span></div>
  <div class="row"><span>Gross</span><span>₹${data.gross.toFixed(2)}</span></div>
  <div class="row"><span>Hamali</span><span>−₹${data.hamali.toFixed(2)}</span></div>
  <div class="row"><span>Bhada</span><span>−₹${data.bhada.toFixed(2)}</span></div>
  <div class="row"><span>Stationery</span><span>−₹${data.stationery.toFixed(2)}</span></div>
  <div class="row total"><span>Net Payable</span><span>₹${data.netPayable.toFixed(2)}</span></div>
  </body></html>`;
}

export function vendorBillHtml(data: {
  businessName: string;
  businessDate: string;
  vendorName: string;
  serialNo: number;
  netWeight: number;
  soldRate: number;
  soldValue: number;
  commission: number;
  cess: number;
  total: number;
}): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
  <style>
    body{font-family:Georgia,serif;padding:24px;color:#3b2414}
    h1{font-size:22px;margin:0 0 8px}
    .row{display:flex;justify-content:space-between;margin:6px 0}
    .total{font-size:20px;font-weight:bold;border-top:2px solid #8b5a2b;padding-top:8px;margin-top:12px}
  </style></head><body>
  <h1>${escapeHtml(data.businessName)} — Vendor Bill</h1>
  <div>Date: ${escapeHtml(data.businessDate)}</div>
  <div>Vendor: ${escapeHtml(data.vendorName)}</div>
  <div>Serial: ${data.serialNo}</div>
  <hr/>
  <div class="row"><span>Net Weight</span><span>${data.netWeight} kg</span></div>
  <div class="row"><span>Sold Rate</span><span>₹${data.soldRate}/kg</span></div>
  <div class="row"><span>Sold Value</span><span>₹${data.soldValue.toFixed(2)}</span></div>
  <div class="row"><span>Commission 2%</span><span>₹${data.commission.toFixed(2)}</span></div>
  <div class="row"><span>Cess 1%</span><span>₹${data.cess.toFixed(2)}</span></div>
  <div class="row total"><span>Total Receivable</span><span>₹${data.total.toFixed(2)}</span></div>
  </body></html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
