// Bir hesabı süperadmin yapar (ya da yetkiyi geri alır).
//
// Neden var: canlı kurulumda ilk süperadmin yoksa hiç kimse belge onaylayamaz,
// yani sistem hiç çalışmaz. Bunu elle SQL yazarak yapmak hem hataya açık
// (yanlış WHERE = herkes süperadmin) hem de her kurulumda tekrar eden bir iş.
//
// Kullanım:
//   node scripts/make-superadmin.js ornek@firma.com
//   node scripts/make-superadmin.js ornek@firma.com --revoke
//   node scripts/make-superadmin.js --list

require('dotenv').config({ quiet: true });

const db = require('../config/db');

const args = process.argv.slice(2);
const LIST = args.includes('--list');
const REVOKE = args.includes('--revoke');
const email = args.find((a) => !a.startsWith('--'));

function usage(msg) {
  if (msg) console.error('HATA: ' + msg + '\n');
  console.error('Kullanim:');
  console.error('  node scripts/make-superadmin.js <email>            yetki ver');
  console.error('  node scripts/make-superadmin.js <email> --revoke   yetkiyi al');
  console.error('  node scripts/make-superadmin.js --list             mevcutlari listele');
  process.exit(1);
}

async function listSuperadmins() {
  const [rows] = await db.query(
    `SELECT id, email, first_name, last_name, email_verified_at
       FROM users
      WHERE is_superadmin = TRUE AND deleted_at IS NULL
      ORDER BY id`
  );
  if (!rows.length) {
    console.log('Hic superadmin yok.');
    return;
  }
  console.log(`${rows.length} superadmin:`);
  for (const u of rows) {
    const dogrulandi = u.email_verified_at ? 'eposta dogrulandi' : 'EPOSTA DOGRULANMADI';
    console.log(`  #${u.id}  ${u.email}  (${u.first_name} ${u.last_name}) — ${dogrulandi}`);
  }
}

async function main() {
  if (LIST) {
    await listSuperadmins();
    return;
  }

  if (!email) usage('e-posta adresi vermedin.');
  if (!email.includes('@')) usage(`"${email}" bir e-posta adresine benzemiyor.`);

  const [rows] = await db.query(
    `SELECT id, email, first_name, last_name, is_superadmin, email_verified_at
       FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1`,
    [email]
  );
  const user = rows[0];

  if (!user) {
    console.error(`HATA: "${email}" ile kayitli (silinmemis) kullanici yok.`);
    console.error('Once uygulamadan kayit ol, sonra bu komutu calistir.');
    process.exit(1);
  }

  const target = REVOKE ? 0 : 1;
  if (Boolean(user.is_superadmin) === Boolean(target)) {
    console.log(`Degisiklik yok: ${user.email} zaten ${target ? 'superadmin' : 'normal kullanici'}.`);
    return;
  }

  await db.query('UPDATE users SET is_superadmin = ? WHERE id = ?', [target, user.id]);
  console.log(
    `${user.email} (#${user.id}) artik ${target ? 'SUPERADMIN' : 'normal kullanici'}.`
  );

  // Doğrulanmamış e-posta, panelde kalıcı bir uyarı bandı gösteriyor
  // (views/layouts/main.ejs). İlk kurulumda kafa karıştırmasın diye hatırlat.
  if (target && !user.email_verified_at) {
    console.log('');
    console.log('NOT: Bu hesabin e-postasi dogrulanmamis — panelde uyari bandi gorunur.');
    console.log('Dogrulama mailini uygulamadan gonderebilir veya SQL ile isaretleyebilirsin:');
    console.log(`  UPDATE users SET email_verified_at = NOW() WHERE id = ${user.id};`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('HATA:', e.message);
    process.exit(1);
  });
