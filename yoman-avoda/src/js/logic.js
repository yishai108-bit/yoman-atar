// חישובים טהורים (בלי DOM): נוכחות, מטריצת חודש, CSV, טקסט לוואטסאפ
export const ROLES = { worker: { label: "פועל", plural: "פועלים", section: "1. דיווח פועלים" }, operator: { label: "מפעיל", plural: "מפעילים", section: "3. דיווח מפעילים" } };
export const STATUS = { in: "עבד", out: "לא עבד" };
export const fullName = p => [p.first, p.last].map(s => (s || "").trim()).filter(Boolean).join(" ") || p.name || "—";
export const norm = s => (s || "").trim();

// הדוח של יום ואתר (דוח אחד ליום לכל אתר)
export function reportFor(reports, date, site){ return reports.find(r => r.date === date && norm(r.site) === norm(site)) || null; }

// מי שייך לאתר: אנשים פעילים שהאתר שלהם הוא זה, או שאין להם אתר
export function peopleForSite(people, site){
  const s = norm(site);
  return people.filter(p => p.active !== false && (!norm(p.site) || !s || norm(p.site) === s))
    .sort((a, b) => (a.role === "operator") - (b.role === "operator") || fullName(a).localeCompare(fullName(b), "he"));
}

// רשימות מהדוח: עבדו / לא עבדו, לפי תפקיד. att = { personId: {name, role, contractor, s:"in"|"out", note} }
export function attendance(report){
  const rows = Object.entries(report.att || {}).map(([id, a]) => ({ id, ...a }));
  rows.sort((a, b) => (a.role === "operator") - (b.role === "operator") || (a.name || "").localeCompare(b.name || "", "he"));
  return { present: rows.filter(r => r.s === "in"), absent: rows.filter(r => r.s === "out"), rows };
}
export function counts(report){ const a = attendance(report); return { present: a.present.length, absent: a.absent.length, total: a.rows.length }; }

// מטריצת נוכחות לחודש: שורה לאדם, עמודה ליום. month = YYYY-MM
export function monthMatrix(reports, month, site, days){
  const rs = reports.filter(r => r.date.startsWith(month) && (!norm(site) || norm(r.site) === norm(site)));
  const people = new Map();
  for (const r of rs) for (const [id, a] of Object.entries(r.att || {})){
    if (!people.has(id)) people.set(id, { id, name: a.name || "—", role: a.role || "worker", contractor: a.contractor || "", days: {}, present: 0, absent: 0 });
    const p = people.get(id); const prev = p.days[r.date];
    p.days[r.date] = a.s === "in" || prev === "in" ? "in" : "out";   // שני דוחות באותו יום (אתרים): עבד גובר
  }
  for (const p of people.values()){ p.present = Object.values(p.days).filter(v => v === "in").length; p.absent = Object.values(p.days).filter(v => v === "out").length; }
  const rows = [...people.values()].sort((a, b) => (a.role === "operator") - (b.role === "operator") || a.name.localeCompare(b.name, "he"));
  const reportDays = [...new Set(rs.map(r => r.date))].sort();
  const perDay = Object.fromEntries(days.map(d => [d, rows.filter(p => p.days[d] === "in").length]));
  return { month, site: norm(site), days, reportDays, rows, perDay, reports: rs.length };
}
const csvCell = v => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csvLine = cells => cells.map(csvCell).join(",");
export const CSV_BOM = "\uFEFF";
// CSV לאקסל: שם, תפקיד, קבלן, יום־יום (1 = עבד, 0 = לא עבד, ריק = לא דווח), סה״כ
export function matrixCsv(mx, fmtDay = d => d.slice(8) + "." + d.slice(5, 7)){
  const lines = [csvLine(["שם", "תפקיד", "קבלן", ...mx.days.map(fmtDay), "ימי עבודה", "ימי היעדרות"])];
  for (const p of mx.rows) lines.push(csvLine([p.name, ROLES[p.role] ? ROLES[p.role].label : p.role, p.contractor, ...mx.days.map(d => p.days[d] === "in" ? 1 : p.days[d] === "out" ? 0 : ""), p.present, p.absent]));
  lines.push(csvLine(["סה״כ עבדו", "", "", ...mx.days.map(d => mx.reportDays.includes(d) ? mx.perDay[d] : ""), "", ""]));
  return CSV_BOM + lines.join("\r\n") + "\r\n";
}
// CSV של דוח יומי אחד: מי עבד ומי לא, עם ההערות
export function reportCsv(r){
  const a = attendance(r);
  const lines = [csvLine(["תאריך", "אתר", "שם", "תפקיד", "קבלן", "נוכחות", "הערה"])];
  for (const p of a.rows) lines.push(csvLine([r.date, r.site, p.name, ROLES[p.role] ? ROLES[p.role].label : p.role, p.contractor, STATUS[p.s] || "", p.note || ""]));
  return CSV_BOM + lines.join("\r\n") + "\r\n";
}
// טקסט קצר לוואטסאפ
export function whatsappText(r, fmtDate = d => d.split("-").reverse().join(".")){
  const a = attendance(r); const L = [];
  L.push("*יומן עבודה · " + (r.site || "") + " · " + fmtDate(r.date) + "*");
  if (r.task) L.push("משימה: " + r.task);
  const grp = (list, label) => { if (!list.length) return; L.push(""); L.push("*" + label + " (" + list.length + "):*"); for (const p of list) L.push("• " + p.name + (p.role === "operator" ? " (מפעיל)" : "") + (p.note ? " – " + p.note : "")); };
  grp(a.present, "עבדו"); grp(a.absent, "לא עבדו");
  if (!a.rows.length){ L.push(""); L.push("לא סומנה נוכחות."); }
  const q = (r.quantities || []).filter(x => norm(x.type) || x.qty !== "" && x.qty !== undefined);
  if (q.length){ L.push(""); L.push("*כמויות:*"); for (const x of q) L.push("• " + x.type + (x.qty !== "" && x.qty !== undefined ? ": " + x.qty : "")); }
  const e = (r.equipment || []).filter(x => norm(x.plate) || norm(x.operator));
  if (e.length){ L.push(""); L.push("*כלי צמ״ה:*"); for (const x of e) L.push("• " + (x.plate || "") + (x.operator ? " – " + x.operator : "")); }
  if (norm(r.notes)){ L.push(""); L.push("*הערות:* " + r.notes.trim()); }
  const who = [r.leadBel && "ר״צ בלקטריק: " + r.leadBel, r.leadCon && "ר״צ קבלן: " + r.leadCon].filter(Boolean);
  if (who.length){ L.push(""); L.push(who.join(" · ")); }
  return L.join("\n");
}
// רשימות ייחודיות להשלמה אוטומטית
export const uniq = arr => [...new Set(arr.map(norm).filter(Boolean))].sort((a, b) => a.localeCompare(b, "he"));
