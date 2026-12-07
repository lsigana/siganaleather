// First-run data: sample catalogue (so the shop is not empty) and the admin account.
const crypto = require('crypto');
const { db } = require('./db');
const { hashPassword } = require('./auth');

const CATS = ['Totes', 'Crossbody', 'Bucket bags', 'Clutches', 'Mini bags'];
const COLLS = [
  ['Everyday Staples', 'Pieces made to be carried daily.'],
  ['Savannah Tones', 'Honey, saddle and sand shades.'],
  ['Suede Edit', 'Soft, brushed, rich in colour.']
];
// [slug, name, category, collection, material, price, badge, featured, dimensions, weight, colours[name,hex,stock]]
const SAMPLE = [
  ['nyota-tote', 'Nyota Tote', 'Totes', 'Everyday Staples', 'Full-grain leather', 9800, 'Best seller', 1, 'W 38 × H 30 × D 12 cm', 'About 0.9 kg', [['Tan', '#b5722b', 6], ['Mustard', '#d99201', 3], ['Oxblood', '#7a2a1a', 0]]],
  ['hadithi-tote', 'Hadithi Tote', 'Totes', 'Savannah Tones', 'Full-grain leather', 12500, 'Limited', 1, 'W 42 × H 33 × D 14 cm', 'About 1.1 kg', [['Chestnut', '#8a4a22', 4], ['Sand', '#d8b98a', 2]]],
  ['zuri-crossbody', 'Zuri Crossbody', 'Crossbody', 'Everyday Staples', 'Full-grain leather', 7500, 'New', 1, 'W 24 × H 17 × D 8 cm', 'About 0.5 kg', [['Rust', '#a4471f', 8], ['Olive', '#6f6a3a', 5], ['Cream', '#e8d3b0', 2]]],
  ['asali-crossbody', 'Asali Crossbody', 'Crossbody', 'Savannah Tones', 'Full-grain leather', 6900, '', 0, 'W 22 × H 16 × D 7 cm', 'About 0.45 kg', [['Honey', '#c98a1a', 4], ['Cocoa', '#4e2a18', 1]]],
  ['kito-bucket', 'Kito Bucket', 'Bucket bags', 'Suede Edit', 'Premium suede', 8200, '', 1, 'W 26 × H 28 × D 18 cm', 'About 0.7 kg', [['Tobacco', '#8b5a2b', 5], ['Plum', '#6b2f4a', 3], ['Sage', '#8a8f5c', 0]]],
  ['tembo-bucket', 'Tembo Bucket', 'Bucket bags', 'Savannah Tones', 'Full-grain leather', 9200, '', 0, 'W 28 × H 30 × D 19 cm', 'About 0.9 kg', [['Saddle', '#a5622a', 3], ['Espresso', '#3d2216', 6]]],
  ['pendo-clutch', 'Pendo Clutch', 'Clutches', 'Everyday Staples', 'Full-grain leather', 4200, '', 0, 'W 27 × H 16 × D 3 cm', 'About 0.3 kg', [['Blush', '#d98a6c', 7], ['Mustard', '#d99201', 4], ['Cream', '#e8d3b0', 2]]],
  ['lulu-clutch', 'Lulu Clutch', 'Clutches', 'Suede Edit', 'Premium suede', 3600, 'New', 0, 'W 24 × H 14 × D 3 cm', 'About 0.25 kg', [['Plum', '#6b2f4a', 5], ['Tobacco', '#8b5a2b', 3]]],
  ['mwezi-half-moon', 'Mwezi Half-moon', 'Mini bags', 'Everyday Staples', 'Full-grain leather', 5600, '', 0, 'W 25 × H 16 × D 7 cm', 'About 0.4 kg', [['Rust', '#a4471f', 5], ['Cream', '#e8d3b0', 4], ['Olive', '#6f6a3a', 1]]],
  ['dhahabu-half-moon', 'Dhahabu Half-moon', 'Mini bags', 'Suede Edit', 'Premium suede', 6400, 'New', 0, 'W 25 × H 16 × D 7 cm', 'About 0.4 kg', [['Honey', '#c98a1a', 3], ['Sage', '#8a8f5c', 4]]]
];

function seedCatalogue() {
  if (db.prepare('SELECT COUNT(*) c FROM products').get().c > 0) return false;
  const tx = db.transaction(() => {
    CATS.forEach((n, i) => db.prepare('INSERT OR IGNORE INTO categories (name, position) VALUES (?,?)').run(n, i));
    COLLS.forEach(([n, b], i) => db.prepare('INSERT OR IGNORE INTO collections (name, blurb, position) VALUES (?,?,?)').run(n, b, i));
    for (const s of SAMPLE) {
      const desc = `${s[1]} is made in a small batch from ${s[4].toLowerCase()} and finished by hand. Simple lines, rich colour and careful construction, made to last.`;
      const r = db.prepare(
        `INSERT INTO products (slug,name,category,collection,material,description,price,badge,featured,dimensions,weight,sold)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
      ).run(s[0], s[1], s[2], s[3], s[4], desc, s[5], s[6], s[7], s[8], s[9], Math.floor(Math.random() * 20));
      s[10].forEach((c, i) => db.prepare('INSERT INTO variants (product_id,name,hex,stock,position) VALUES (?,?,?,?,?)').run(r.lastInsertRowid, c[0], c[1], c[2], i));
    }
  });
  tx();
  return true;
}

function ensureAdmin() {
  if (db.prepare('SELECT COUNT(*) c FROM users').get().c > 0) return;
  const email = (process.env.ADMIN_EMAIL || 'sigana@gmail.com').toLowerCase();
  let pw = process.env.ADMIN_PASSWORD;
  let generated = false;
  if (!pw) { pw = crypto.randomBytes(9).toString('base64url'); generated = true; }
  db.prepare('INSERT INTO users (email, password_hash) VALUES (?,?)').run(email, hashPassword(pw));
  console.log('\n  Admin account created');
  console.log('    Email:    ' + email);
  console.log('    Password: ' + (generated ? pw + '   (generated; change it after you sign in)' : '(from ADMIN_PASSWORD)') + '\n');
}

module.exports = { seedCatalogue, ensureAdmin };
