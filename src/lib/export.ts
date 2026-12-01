"use client";
// Exports côté navigateur : Excel (xlsx) et PDF (jsPDF) avec logo DGMK. Chargés à la demande (pas dans le bundle initial).

export type ExportCol<T> = { header: string; value: (r: T) => string | number };

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");

export async function exportExcel<T>(rows: T[], cols: ExportCol<T>[], name: string, sheet = "Export") {
  const XLSX = await import("xlsx");
  const aoa = [cols.map((c) => c.header), ...rows.map((r) => cols.map((c) => c.value(r)))];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = cols.map((c, i) => ({ wch: Math.min(40, Math.max(c.header.length, ...rows.slice(0, 200).map((r) => String(cols[i].value(r)).length)) + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  XLSX.writeFile(wb, `${name}-${stamp()}.xlsx`);
}

async function logoDataUrl(): Promise<{ url: string; w: number; h: number } | null> {
  try {
    const img = new Image();
    img.src = "/brand/lockup.webp";
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0);
    return { url: c.toDataURL("image/jpeg", 0.92), w: c.width, h: c.height };
  } catch { return null; }
}

export async function exportPdf<T>(opts: { title: string; subtitle?: string; rows: T[]; cols: ExportCol<T>[]; name: string; summary?: [string, string][] }) {
  const [{ jsPDF }, { default: autoTable }, logo] = await Promise.all([import("jspdf"), import("jspdf-autotable"), logoDataUrl()]);
  const doc = new jsPDF({ orientation: opts.cols.length > 6 ? "landscape" : "portrait", unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const m = 36;
  if (logo) { const h = 46; doc.addImage(logo.url, "JPEG", m, 24, (logo.w / logo.h) * h, h); }
  doc.setTextColor(1, 9, 97); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
  doc.text(opts.title, W - m, 44, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(91, 97, 144);
  doc.text(opts.subtitle ?? "", W - m, 58, { align: "right" });
  doc.text(`Généré le ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(new Date())}`, W - m, 70, { align: "right" });
  // bandeau tricolore
  const y = 82, seg = (W - 2 * m) / 3;
  [[2, 107, 252], [253, 207, 2], [251, 2, 2]].forEach((c, i) => { doc.setFillColor(c[0], c[1], c[2]); doc.rect(m + i * seg, y, seg, 3, "F"); });

  let startY = y + 20;
  if (opts.summary?.length) {
    doc.setFontSize(9);
    opts.summary.forEach(([k, v], i) => {
      const x = m + (i % 4) * ((W - 2 * m) / 4), yy = startY + Math.floor(i / 4) * 34;
      doc.setTextColor(91, 97, 144); doc.text(k.toUpperCase(), x, yy);
      doc.setTextColor(1, 9, 97); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(v, x, yy + 15);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    });
    startY += Math.ceil(opts.summary.length / 4) * 34 + 8;
  }
  autoTable(doc, {
    startY, margin: { left: m, right: m },
    head: [opts.cols.map((c) => c.header)], body: opts.rows.map((r) => opts.cols.map((c) => String(c.value(r)))),
    styles: { fontSize: 8.5, cellPadding: 5, textColor: [10, 15, 58] },
    headStyles: { fillColor: [1, 9, 97], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 246, 251] },
    didDrawPage: () => {
      const n = doc.getNumberOfPages();
      doc.setFontSize(8); doc.setTextColor(91, 97, 144);
      doc.text(`DGMK · Direction de Gestion des Marchés de Kinshasa · Page ${doc.getCurrentPageInfo().pageNumber}/${n}`, m, doc.internal.pageSize.getHeight() - 18);
    },
  });
  doc.save(`${opts.name}-${stamp()}.pdf`);
}

/** Lecture d'un fichier .xlsx / .csv → lignes d'objets (1re ligne = en-têtes). */
export async function readSheet(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
}
export async function downloadTemplate(headers: string[], sample: (string | number)[][], name: string) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([headers, ...sample]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Modèle");
  XLSX.writeFile(wb, `${name}.xlsx`);
}

/** Ticket de paiement (format reçu 80 mm) : jour, date, agent, marché, espace, QR. */
export async function exportTicketPdf(t: { ticketNo: string; day: string; date: string; agent: string; market: string; commune: string; stall: string; amount: string; method: string; qr: string }) {
  const [{ jsPDF }, Q, logo] = await Promise.all([import("jspdf"), import("qrcode"), logoDataUrl()]);
  const doc = new jsPDF({ unit: "mm", format: [80, 140] });
  let top = 12;
  if (logo) { const w = 50, h = (logo.h / logo.w) * w; doc.addImage(logo.url, "JPEG", (80 - w) / 2, 4, w, h); top = 4 + h + 2; }
  else { doc.setTextColor(1, 9, 97); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("DGMK", 40, 10, { align: "center" }); top = 14; }
  doc.setTextColor(1, 9, 97); doc.setFontSize(6.5); doc.setFont("helvetica", "normal"); doc.text("Direction de Gestion des Marchés de Kinshasa", 40, top + 2, { align: "center" });
  [[2, 107, 252], [253, 207, 2], [251, 2, 2]].forEach((c, i) => { doc.setFillColor(c[0], c[1], c[2]); doc.rect(6 + i * (68 / 3), top + 5, 68 / 3, 1.2, "F"); });
  const rows: [string, string][] = [["Ticket", t.ticketNo], ["Jour", t.day], ["Date", t.date], ["Agent", t.agent], ["Marché", t.market], ["Commune", t.commune], ["Espace", t.stall], ["Paiement", t.method]];
  doc.setFontSize(8); let y = top + 14;
  rows.forEach(([k, v]) => { doc.setTextColor(91, 97, 144); doc.text(k, 6, y); doc.setTextColor(10, 15, 58); doc.text(v, 74, y, { align: "right", maxWidth: 46 }); y += 5.5; });
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(1, 9, 97); doc.text(t.amount, 40, y + 4, { align: "center" });
  const url = await Q.toDataURL(t.qr, { margin: 1, width: 300, color: { dark: "#010961", light: "#ffffff" } });
  doc.addImage(url, "PNG", 24, y + 9, 32, 32);
  doc.setFont("helvetica", "normal"); doc.setFontSize(6); doc.setTextColor(91, 97, 144); doc.text("Conservez ce ticket · merci.", 40, y + 46, { align: "center" });
  doc.save(`ticket-${t.ticketNo}.pdf`);
}
