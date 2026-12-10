// Demo sırasında yüklenecek örnek belge dosyalarını üretir.
// Çıktı: <proje>/demo-dosyalar/*.pdf
// Türkçe karakterler için WinAnsi üzerine /Differences ile ğ Ğ ş Ş ı İ eklenir.

const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'demo-dosyalar');

const DIFF_MAP = {
  'ğ': '\\200', 'Ğ': '\\201', 'ş': '\\202', 'Ş': '\\203', 'ı': '\\204', 'İ': '\\205',
};

// PDF metin dizgisi için kaçışlar + Türkçe karakter eşlemesi.
function esc(s) {
  return String(s)
    .replace(/[\\()]/g, (c) => '\\' + c)
    .replace(/[ğĞşŞıİ]/g, (c) => DIFF_MAP[c]);
}

// İçerik akışı yazmak için küçük çizim yardımcıları.
function Canvas() {
  this.ops = [];
}
Canvas.prototype.rect = function (x, y, w, h, fill, stroke) {
  if (fill) this.ops.push(`${fill.join(' ')} rg`);
  if (stroke) this.ops.push(`${stroke.join(' ')} RG`);
  this.ops.push(`${x} ${y} ${w} ${h} re ${fill && stroke ? 'B' : fill ? 'f' : 'S'}`);
  return this;
};
Canvas.prototype.line = function (x1, y1, x2, y2, color, width) {
  this.ops.push(`${(color || [0.8, 0.8, 0.8]).join(' ')} RG`, `${width || 0.6} w`,
    `${x1} ${y1} m ${x2} ${y2} l S`);
  return this;
};
Canvas.prototype.text = function (x, y, size, str, color, bold) {
  this.ops.push('BT', `/${bold ? 'F2' : 'F1'} ${size} Tf`,
    `${(color || [0, 0, 0]).join(' ')} rg`, `${x} ${y} Td`, `(${esc(str)}) Tj`, 'ET');
  return this;
};
Canvas.prototype.toString = function () {
  return this.ops.join('\n') + '\n';
};

function buildPdf(canvas) {
  const content = canvas.toString();
  const encoding = '<</Type/Encoding/BaseEncoding/WinAnsiEncoding/Differences[128/gbreve/Gbreve/scedilla/Scedilla/dotlessi/Idotaccent]>>';

  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R/F2 6 0 R>>>>/Contents 5 0 R>>',
    `<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding ${encoding}>>`,
    `<</Length ${Buffer.byteLength(content, 'latin1')}>>\nstream\n${content}endstream`,
    `<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding ${encoding}>>`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefStart = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => { pdf += `${String(o).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

const NAVY = [0.10, 0.20, 0.34];
const GRAY = [0.45, 0.45, 0.45];
const LIGHT = [0.93, 0.93, 0.93];
const WHITE = [1, 1, 1];

// Başlık bandı, çerçeve, alan satırları ve altbilgiden oluşan ortak belge düzeni.
function documentPage({ title, subtitle, withPhoto, fields, footnote }) {
  const c = new Canvas();

  c.rect(40, 60, 515, 722, null, [0.75, 0.75, 0.75]);
  c.rect(40, 712, 515, 70, NAVY);
  c.text(62, 752, 18, title, WHITE, true);
  c.text(62, 730, 10, subtitle, [0.78, 0.84, 0.90]);

  let y = 660;
  let textX = 62;

  if (withPhoto) {
    c.rect(62, 540, 110, 140, LIGHT, [0.7, 0.7, 0.7]);
    c.text(92, 605, 9, 'FOTOGRAF', GRAY);
    textX = 200;
  }

  fields.forEach(([label, value]) => {
    c.text(textX, y, 8, label.toUpperCase(), GRAY);
    c.text(textX, y - 17, 13, value, [0.1, 0.1, 0.1], true);
    c.line(textX, y - 27, 533, y - 27, [0.88, 0.88, 0.88], 0.5);
    y -= 46;
  });

  for (let i = 0; i < 46; i++) {
    const w = (i % 3 === 0) ? 2.4 : 1.1;
    c.rect(62 + i * 10, 96, w, 26, [0.1, 0.1, 0.1]);
  }

  c.text(62, 78, 8, footnote, GRAY);
  return c;
}

const FILES = {
  'ehliyet.pdf': documentPage({
    title: 'T.C. SÜRÜCÜ BELGESİ',
    subtitle: 'TÜRKİYE CUMHURİYETİ · DRIVING LICENCE',
    withPhoto: true,
    fields: [
      ['Adı / Soyadı', 'MEHMET DEMİR'],
      ['T.C. Kimlik No', '12345678901'],
      ['Doğum Tarihi', '15.08.1990'],
      ['Sınıf', 'D1'],
      ['Veren Makam', 'ŞANLIURFA İL EMNİYET MÜDÜRLÜĞÜ'],
      ['Geçerlilik Tarihi', '15.08.2031'],
    ],
    footnote: 'Bu belge sunum demosu için üretilmiştir, resmî bir evrak değildir.',
  }),
  'src.pdf': documentPage({
    title: 'SRC MESLEKİ YETERLİLİK BELGESİ',
    subtitle: 'ULAŞTIRMA VE ALTYAPI BAKANLIĞI',
    withPhoto: true,
    fields: [
      ['Adı / Soyadı', 'MEHMET DEMİR'],
      ['T.C. Kimlik No', '12345678901'],
      ['Belge Türü', 'SRC2 · YOLCU TAŞIMACILIĞI'],
      ['Belge No', 'SRC2-63-004182'],
      ['Veriliş Tarihi', '20.04.2021'],
      ['Geçerlilik Tarihi', '20.04.2030'],
    ],
    footnote: 'Bu belge sunum demosu için üretilmiştir, resmî bir evrak değildir.',
  }),
  'ruhsat.pdf': documentPage({
    title: 'ARAÇ TESCİL BELGESİ',
    subtitle: 'MOTORLU ARAÇ TESCİL VE TRAFİK BELGESİ',
    withPhoto: false,
    fields: [
      ['Plaka', '63 ABC 123'],
      ['Sahibi', 'MEHMET DEMİR'],
      ['Marka / Tipi', 'FORD · TRANSIT 350 L'],
      ['Model Yılı', '2021'],
      ['Cinsi', 'MİNİBÜS · 16 KİŞİLİK'],
      ['Şasi No', 'NM0LXXTTGLKJ84619'],
      ['Tescil Tarihi', '04.03.2021'],
    ],
    footnote: 'Bu belge sunum demosu için üretilmiştir, resmî bir evrak değildir.',
  }),
  'muayene.pdf': documentPage({
    title: 'ARAÇ MUAYENE RAPORU',
    subtitle: 'PERİYODİK ARAÇ MUAYENE İSTASYONU',
    withPhoto: false,
    fields: [
      ['Plaka', '63 ABC 123'],
      ['Marka / Tipi', 'FORD · TRANSIT 350 L'],
      ['Muayene Tarihi', '10.09.2026'],
      ['Muayene Sonucu', 'UYGUN'],
      ['İstasyon', 'ŞANLIURFA - HALİLİYE'],
      ['Rapor No', 'MR-2026-0914773'],
      ['Geçerlilik Tarihi', '10.09.2028'],
    ],
    footnote: 'Bu belge sunum demosu için üretilmiştir, resmî bir evrak değildir.',
  }),
};

// Seed'de arka planda onaylı duracak belgeler — kişi adı geçmeyen genel düzen.
function genericDoc(title, subtitle, no, duzenleme, gecerlilik, kurum) {
  return documentPage({
    title,
    subtitle,
    withPhoto: false,
    fields: [
      ['Belge No', no],
      ['Düzenleme Tarihi', duzenleme],
      ['Geçerlilik Tarihi', gecerlilik],
      ['Düzenleyen Kurum', kurum],
    ],
    footnote: 'Bu belge sunum demosu için üretilmiştir, resmî bir evrak değildir.',
  });
}

Object.assign(FILES, {
  'psikoteknik.pdf': genericDoc('PSİKOTEKNİK DEĞERLENDİRME RAPORU', 'YETKİLİ PSİKOTEKNİK MERKEZİ',
    'PSK-2024-118320', '12.03.2024', '12.03.2029', 'ŞANLIURFA PSİKOTEKNİK MERKEZİ'),
  'hayat-boyu-ogrenim.pdf': genericDoc('HAYAT BOYU ÖĞRENİM BELGESİ', 'MİLLÎ EĞİTİM BAKANLIĞI',
    'HBÖ-63-220914', '08.06.2023', 'SÜRESİZ', 'HALK EĞİTİM MERKEZİ'),
  'mesleki-yeterlilik.pdf': genericDoc('MESLEKİ YETERLİLİK BELGESİ', 'MESLEKİ YETERLİLİK KURUMU',
    'MYK-17UY0351-4', '19.01.2024', '19.01.2029', 'MESLEKİ YETERLİLİK KURUMU'),
  'saglik-raporu.pdf': genericDoc('SÜRÜCÜ SAĞLIK RAPORU', 'AİLE SAĞLIĞI MERKEZİ',
    'SR-2026-004471', '02.02.2026', '02.02.2028', 'HALİLİYE 3 NOLU ASM'),
  'sabika-kaydi.pdf': genericDoc('ADLİ SİCİL KAYDI', 'ADALET BAKANLIĞI',
    'ASK-2026-887312', '15.01.2026', '15.07.2026', 'ŞANLIURFA ADLİYESİ'),
  'trafik-sigortasi.pdf': genericDoc('KARAYOLLARI ZORUNLU MALİ SORUMLULUK SİGORTASI', 'TRAFİK SİGORTASI POLİÇESİ',
    'POL-7781204466', '01.04.2026', '01.04.2027', 'SİGORTA A.Ş.'),
  'koltuk-sigortasi.pdf': genericDoc('KOLTUK FERDİ KAZA SİGORTASI', 'ZORUNLU KOLTUK SİGORTASI POLİÇESİ',
    'POL-7781204467', '01.04.2026', '01.04.2027', 'SİGORTA A.Ş.'),
  'ukome-izin.pdf': genericDoc('SERVİS ARACI İZİN BELGESİ', 'UKOME KARARI İLE DÜZENLENMİŞTİR',
    'UK-63-2026-1174', '20.02.2026', '20.02.2027', 'ŞANLIURFA BÜYÜKŞEHİR BELEDİYESİ'),
});

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, canvas] of Object.entries(FILES)) {
  const target = path.join(OUT_DIR, name);
  fs.writeFileSync(target, buildPdf(canvas));
  console.log('olusturuldu: ' + target);
}
