// בדיקות יחידה לחישובים (node בלבד, בלי דפדפן)
const test = require("node:test");
const assert = require("node:assert");
const fixture = require("./fixture");
let L, U;
test.before(async () => { L = await import("../src/js/logic.js"); U = await import("../src/js/util.js"); });
const list = o => Object.values(o);
const month = () => fixture.reports.r_1.date.slice(0, 7);

test("אנשים לאתר: פעילים של האתר + בלי אתר, פועלים לפני מפעילים, לא פעיל לא נכנס", () => {
  const ps = L.peopleForSite(list(fixture.people), "אתר בדיקה");
  assert.deepStrictEqual(ps.map(p => p.id), ["p_a", "p_b", "p_c", "p_o"]);
  assert.deepStrictEqual(L.peopleForSite(list(fixture.people), "אתר שני").map(p => p.id), ["p_c", "p_s2"]);
  assert.strictEqual(L.peopleForSite(list(fixture.people), "").length, 5, "בלי אתר: כל הפעילים");
});
test("דוח ליום ואתר: נמצא לפי תאריך + אתר, רווחים לא משנים", () => {
  const rs = list(fixture.reports);
  assert.strictEqual(L.reportFor(rs, fixture.reports.r_1.date, " אתר בדיקה ").id, "r_1");
  assert.strictEqual(L.reportFor(rs, fixture.reports.r_1.date, "אתר שני").id, "r_3");
  assert.strictEqual(L.reportFor(rs, "2020-01-01", "אתר בדיקה"), null);
});
test("נוכחות בדוח: 3 עבדו, 1 לא; מפעילים אחרונים", () => {
  const a = L.attendance(fixture.reports.r_1);
  assert.strictEqual(a.present.length, 3); assert.strictEqual(a.absent.length, 1); assert.strictEqual(a.absent[0].name, "בני בדיקה"); assert.strictEqual(a.absent[0].note, "מחלה");
  assert.strictEqual(a.rows[a.rows.length - 1].role, "operator");
  assert.deepStrictEqual(L.counts(fixture.reports.r_1), { present: 3, absent: 1, total: 4 });
});
test("מטריצת חודש: שורה לאדם עם ימי עבודה / היעדרות, סה״כ ליום, סינון לפי אתר", () => {
  const m = month(); const days = U.monthDays(m);
  // שני היומנים של אתר בדיקה באותו חודש? רק אם d1 ו-d2 באותו חודש; אחרת הבדיקה מסתפקת ב-d1
  const rs = list(fixture.reports).filter(r => r.date.startsWith(m));
  const mx = L.monthMatrix(rs, m, "אתר בדיקה", days);
  const a = mx.rows.find(p => p.id === "p_a"); assert.ok(a); assert.strictEqual(a.present, rs.filter(r => r.site === "אתר בדיקה").length);
  const b = mx.rows.find(p => p.id === "p_b"); assert.strictEqual(b.days[fixture.reports.r_1.date], "out"); assert.strictEqual(b.absent, 1);
  assert.strictEqual(mx.perDay[fixture.reports.r_1.date], 3);
  assert.ok(!mx.rows.some(p => p.id === "p_s2"), "אתר שני לא נכנס");
  const all = L.monthMatrix(rs, m, "", days); assert.ok(all.rows.some(p => p.id === "p_s2")); assert.strictEqual(all.perDay[fixture.reports.r_1.date], 4);
  assert.strictEqual(all.reports, rs.length);
});
test("CSV לאקסל: BOM, כותרת עם ימים, 1/0/ריק, שורת סה״כ; פסיקים ומרכאות נמלטים", () => {
  const m = month(); const days = U.monthDays(m);
  const rs = list(fixture.reports).filter(r => r.date.startsWith(m));
  const csv = L.matrixCsv(L.monthMatrix(rs, m, "אתר בדיקה", days));
  assert.ok(csv.startsWith("\uFEFF"));
  const lines = csv.trim().split("\r\n"); assert.strictEqual(lines[0].split(",").length, 3 + days.length + 2);
  const rowB = lines.find(l => l.startsWith("בני בדיקה")); assert.ok(rowB); const cells = rowB.split(","); assert.strictEqual(cells[1], "פועל"); assert.strictEqual(cells[3 + Number(fixture.reports.r_1.date.slice(8)) - 1], "0");
  assert.ok(lines[lines.length - 1].startsWith("סה״כ עבדו"));
  const one = L.reportCsv({ ...fixture.reports.r_1, att: { p: { name: 'שם, עם "מרכאות"', role: "worker", contractor: "", s: "in", note: "" } } });
  assert.ok(one.includes('"שם, עם ""מרכאות"""'));
});
test("טקסט לוואטסאפ: כותרת, עבדו / לא עבדו עם הערות, כמויות, צמ״ה, הערות", () => {
  const t = L.whatsappText(fixture.reports.r_1);
  assert.ok(t.startsWith("*יומן עבודה · אתר בדיקה · " + fixture.reports.r_1.date.split("-").reverse().join(".") + "*"));
  assert.ok(t.includes("*עבדו (3):*") && t.includes("• אבי דוגמה") && t.includes("• דני מפעיל (מפעיל)") && t.includes("• גדי ניסוי – חצי יום"));
  assert.ok(t.includes("*לא עבדו (1):*\n• בני בדיקה – מחלה"));
  assert.ok(t.includes("• שולחנות: 4") && t.includes("• 12-345-67 – דני מפעיל") && t.includes("*הערות:* ביקורת בטיחות"));
  assert.ok(t.includes("ר״צ קבלן: ר״צ קבלן א"));
  assert.ok(L.whatsappText({ date: "2026-12-20", site: "x", att: {} }).includes("לא סומנה נוכחות"));
});
test("עזרי תאריך: ימי חודש, חודש הבא/קודם, שם יום", () => {
  assert.strictEqual(U.monthDays("2026-02").length, 28); assert.strictEqual(U.monthDays("2026-12")[30], "2026-12-31");
  assert.strictEqual(U.addMonths("2026-12", 1), "2027-01"); assert.strictEqual(U.addMonths("2026-01", -1), "2025-12");
  assert.strictEqual(U.dayName("2026-12-20"), "ראשון"); assert.strictEqual(U.monthName("2026-12"), "דצמבר 2026");
});
