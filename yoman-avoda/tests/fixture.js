// נתוני דוגמה סינתטיים לבדיקות ולפיתוח (לא אנשים אמיתיים, לא נתוני אתר)
const today = new Date(); const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const daysAgo = n => { const d = new Date(today); d.setDate(d.getDate() - n); return iso(d); };
const d1 = daysAgo(1), d2 = daysAgo(2);
const att = (list) => Object.fromEntries(list.map(([id, name, role, contractor, s, note]) => [id, { name, role, contractor, s, note: note || "" }]));
module.exports = {
  settings: { main: { department: "הקמה", shareUrl: "https://example.test/avoda" } },
  people: {
    p_a: { id: "p_a", first: "אבי", last: "דוגמה", role: "worker", contractor: "קבלן א", site: "אתר בדיקה", phone: "", note: "", active: true, createdAt: "2026-11-01T06:00:00.000Z" },
    p_b: { id: "p_b", first: "בני", last: "בדיקה", role: "worker", contractor: "קבלן א", site: "אתר בדיקה", phone: "050-0000000", note: "", active: true, createdAt: "2026-11-01T06:00:00.000Z" },
    p_c: { id: "p_c", first: "גדי", last: "ניסוי", role: "worker", contractor: "קבלן ב", site: "", phone: "", note: "נהג טנדר", active: true, createdAt: "2026-11-01T06:00:00.000Z" },
    p_o: { id: "p_o", first: "דני", last: "מפעיל", role: "operator", contractor: "קבלן ב", site: "אתר בדיקה", phone: "", note: "", active: true, createdAt: "2026-11-01T06:00:00.000Z" },
    p_x: { id: "p_x", first: "הדר", last: "ישן", role: "worker", contractor: "קבלן א", site: "אתר בדיקה", phone: "", note: "", active: false, createdAt: "2026-10-01T06:00:00.000Z" },
    p_s2: { id: "p_s2", first: "ורד", last: "שני", role: "worker", contractor: "קבלן ג", site: "אתר שני", phone: "", note: "", active: true, createdAt: "2026-11-01T06:00:00.000Z" },
  },
  reports: {
    r_1: { id: "r_1", date: d1, site: "אתר בדיקה", department: "הקמה", task: "הרכבת קונסטרוקציה", leadBel: "ר״צ דוגמה", leadCon: "ר״צ קבלן א", createdAt: d1 + "T15:00:00.000Z",
      att: att([["p_a", "אבי דוגמה", "worker", "קבלן א", "in"], ["p_b", "בני בדיקה", "worker", "קבלן א", "out", "מחלה"], ["p_c", "גדי ניסוי", "worker", "קבלן ב", "in", "חצי יום"], ["p_o", "דני מפעיל", "operator", "קבלן ב", "in"]]),
      quantities: [{ type: "שולחנות", qty: "4" }, { type: "פאנלים", qty: "290" }], equipment: [{ plate: "12-345-67", operator: "דני מפעיל" }], notes: "ביקורת בטיחות בבוקר, בלי הערות", signer: "ר״צ קבלן א", signature: "" },
    r_2: { id: "r_2", date: d2, site: "אתר בדיקה", department: "הקמה", task: "קידוחים", leadBel: "ר״צ דוגמה", leadCon: "ר״צ קבלן א", createdAt: d2 + "T15:00:00.000Z",
      att: att([["p_a", "אבי דוגמה", "worker", "קבלן א", "in"], ["p_b", "בני בדיקה", "worker", "קבלן א", "in"], ["p_o", "דני מפעיל", "operator", "קבלן ב", "out", "הכלי במוסך"]]),
      quantities: [{ type: "כלונסאות", qty: "120" }], equipment: [], notes: "", signer: "", signature: "" },
    r_3: { id: "r_3", date: d1, site: "אתר שני", department: "הקמה", task: "גידור", leadBel: "ר״צ דוגמה", leadCon: "ר״צ קבלן ג", createdAt: d1 + "T15:00:00.000Z",
      att: att([["p_s2", "ורד שני", "worker", "קבלן ג", "in"]]), quantities: [], equipment: [], notes: "", signer: "", signature: "" },
  },
};
