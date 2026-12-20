// העיצוב של הדוח להדפסה (במבנה פנקס יומן העבודה), למסמך שנפתח בחלון חדש / יורד כקובץ
export const PRINT_CSS = `@import url("https://fonts.googleapis.com/css2?family=Alef:wght@400;700&display=swap");
body{margin:0;background:#f2f2f2;color:#000;font-family:"Alef",Arial,sans-serif;font-size:11pt}
.bar{position:sticky;top:0;display:flex;gap:12px;align-items:center;background:#121212;color:#fff;padding:10px 14px;font-size:10pt}
.bar button{background:#E40033;color:#fff;border:0;border-radius:4px;padding:10px 16px;font:inherit;font-weight:700;cursor:pointer;min-height:44px}
.pform{background:#fff;max-width:200mm;margin:10px auto;padding:12mm;box-shadow:0 1px 6px rgba(0,0,0,.15);page-break-after:always;break-after:page}
.pform:last-child{page-break-after:auto;break-after:auto}
.pform.wide{max-width:287mm}
.ph{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #E40033;padding-bottom:6px;margin-bottom:10px}
.ph .brand{font-weight:900;letter-spacing:.14em;color:#E40033;font-size:13pt}
.ph .brand small{display:block;letter-spacing:0;color:#666B6E;font-size:9pt;font-weight:700}
.ph .co{font-size:8.5pt;color:#666;text-align:left;line-height:1.35}
h1{font-size:15pt;margin:0 0 8px;text-align:center}
.hdr{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 12px;font-size:10.5pt;margin-bottom:10px}
.hdr div{border-bottom:1px solid #999;padding:3px 0;min-height:22px}
.hdr b{color:#333;font-weight:700}
.hdr .span2{grid-column:span 2}
h2{font-size:11pt;margin:10px 0 4px}
table{width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:6px}
th,td{border:1px solid #444;padding:4px 6px;text-align:start;vertical-align:top}
th{background:#eee;font-weight:700}
td.n{width:7mm;text-align:center;color:#666}
td.st{width:18mm;text-align:center;font-weight:700}
td.st.in{color:#4F7F0B} td.st.out{color:#E40033}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.lines{border:1px solid #444;min-height:28mm;padding:4px 6px;white-space:pre-wrap;font-size:10.5pt}
.psig{display:flex;align-items:flex-end;gap:14px;margin-top:10px;font-size:10.5pt}
.psig img{height:16mm;border-bottom:1px solid #444}
.psig .ln{display:inline-block;width:50mm;border-bottom:1px solid #444}
.ft{font-size:8.5pt;color:#666;margin-top:8px;display:flex;justify-content:space-between}
.mx th,.mx td{padding:2px 3px;font-size:8pt;text-align:center}
.mx td.nm,.mx th.nm{text-align:start;white-space:nowrap}
.mx td.in{background:#EEF5DE;color:#4F7F0B;font-weight:700} .mx td.out{background:#F9DEE3;color:#B30027;font-weight:700}
.mx th.we{background:#ddd} .mx tr.tot td{font-weight:700;background:#f4f4f4}
@media print{@page{size:A4;margin:12mm}body{background:#fff}.bar{display:none}.pform{max-width:none;margin:0;padding:0;box-shadow:none}.pform.wide{page:wide}@page wide{size:A4 landscape}}`;
