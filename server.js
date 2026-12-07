// Sigana Leather: storefront + admin dashboard + API in one Node server.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Minimal .env loader (so you do not need another package)
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach((l) => {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) { /* no .env file: fine */ }

const express = require('express');
const multer = require('multer');
const { db, UPLOAD_DIR, DEFAULT_SETTINGS, getSettings } = require('./src/db');
const auth = require('./src/auth');
const { seedCatalogue, ensureAdmin } = require('./src/seed');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

/* ---------- security headers ---------- */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; " +
    "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://wa.me mailto:");
  next();
});
app.use(express.json({ limit: '200kb' }));

/* ---------- helpers ---------- */
const bad = (msg, code = 400) => { const e = new Error(msg); e.status = code; return e; };
const str = (v, max, name = 'Value', required = false) => {
  const s = String(v == null ? '' : v).trim();
  if (required && !s) throw bad(`${name} is required.`);
  if (s.length > max) throw bad(`${name} is too long (max ${max} characters).`);
  return s;
};
const int = (v, min, max, name = 'Number') => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(`${name} must be a whole number between ${min} and ${max}.`);
  return n;
};
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 120;
const isHex = (s) => /^#[0-9a-fA-F]{6}$/.test(s);
const imgUrl = (f) => '/uploads/' + f;

function uniqueSlug(base, ignoreId) {
  let slug = slugify(base), n = 2;
  while (db.prepare('SELECT id FROM products WHERE slug = ? AND id != ?').get(slug, ignoreId || 0)) slug = `${slugify(base)}-${n++}`;
  return slug;
}

/* ---------- catalogue loading ---------- */
function loadProducts({ onlyPublished }) {
  const rows = db.prepare(`SELECT * FROM products ${onlyPublished ? 'WHERE published = 1' : ''} ORDER BY featured DESC, id DESC`).all();
  const variants = db.prepare('SELECT * FROM variants ORDER BY position, id').all();
  const images = db.prepare('SELECT * FROM images ORDER BY position, id').all();
  const vBy = {}, iBy = {};
  variants.forEach((v) => (vBy[v.product_id] ||= []).push({ id: v.id, name: v.name, hex: v.hex, stock: v.stock }));
  images.forEach((i) => (iBy[i.product_id] ||= []).push({ id: i.id, url: imgUrl(i.filename), variant_id: i.variant_id, position: i.position }));
  return rows.map((p) => ({
    id: p.id, slug: p.slug, name: p.name, category: p.category, collection: p.collection, material: p.material,
    description: p.description, price: p.price, badge: p.badge, dimensions: p.dimensions, weight: p.weight,
    featured: !!p.featured, published: !!p.published, sold: p.sold, created_at: p.created_at,
    variants: vBy[p.id] || [], images: iBy[p.id] || []
  }));
}

/* ---------- public API ---------- */
const publicLimit = auth.rateLimit(40, 10 * 60 * 1000);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/store', (req, res) => {
  const s = getSettings();
  const pub = {};
  ['announcement', 'whatsapp', 'phone', 'email', 'instagram', 'address', 'free_delivery_over', 'return_days'].forEach((k) => (pub[k] = s[k]));
  res.setHeader('Cache-Control', 'no-cache');
  res.json({
    settings: pub,
    categories: db.prepare('SELECT name FROM categories ORDER BY position, id').all().map((r) => r.name),
    collections: db.prepare('SELECT name, blurb FROM collections ORDER BY position, id').all(),
    products: loadProducts({ onlyPublished: true })
  });
});

// An enquiry order: saved so the owner can follow up. No payment happens on the site.
app.post('/api/orders', publicLimit, (req, res) => {
  const b = req.body || {};
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) throw bad('Your bag is empty.');
  const name = str(b.name, 80, 'Name');
  const phone = str(b.phone, 30, 'Phone');
  const email = str(b.email, 120, 'Email');
  if (email && !isEmail(email)) throw bad('That email address looks incomplete.');
  const items = [];
  let total = 0;
  for (const it of b.items) {
    const p = db.prepare('SELECT * FROM products WHERE slug = ? AND published = 1').get(String(it.slug || ''));
    if (!p) throw bad('One of the items is no longer available.');
    const v = db.prepare('SELECT * FROM variants WHERE product_id = ? AND name = ?').get(p.id, String(it.colour || ''));
    if (!v) throw bad(`${p.name} is not available in that colour.`);
    const qty = int(it.qty, 1, 20, 'Quantity');
    if (v.stock < qty) throw bad(v.stock === 0 ? `${p.name} (${v.name}) is sold out.` : `Only ${v.stock} of ${p.name} (${v.name}) left.`);
    items.push({ product_id: p.id, variant_id: v.id, slug: p.slug, name: p.name, colour: v.name, qty, price: p.price });
    total += p.price * qty;
  }
  const r = db.prepare('INSERT INTO orders (items, total, customer_name, phone, email) VALUES (?,?,?,?,?)')
    .run(JSON.stringify(items), total, name, phone, email);
  const code = 'SG-' + String(r.lastInsertRowid).padStart(4, '0');
  db.prepare('UPDATE orders SET code = ? WHERE id = ?').run(code, r.lastInsertRowid);
  res.json({ code, total, items });
});

app.post('/api/contact', publicLimit, (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot field: bots fill it, people do not see it
  const name = str(b.name, 80, 'Name', true);
  const email = str(b.email, 120, 'Email', true);
  if (!isEmail(email)) throw bad('That email address looks incomplete.');
  const subject = str(b.subject, 140, 'Subject', true);
  const message = str(b.message, 4000, 'Message', true);
  db.prepare('INSERT INTO messages (name,email,subject,message) VALUES (?,?,?,?)').run(name, email, subject, message);
  res.json({ ok: true });
});

app.post('/api/newsletter', publicLimit, (req, res) => {
  const email = str((req.body || {}).email, 120, 'Email', true).toLowerCase();
  if (!isEmail(email)) throw bad('That email address looks incomplete.');
  db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  res.json({ ok: true });
});

/* ---------- admin API ---------- */
const admin = express.Router();
admin.use(auth.csrfGuard);

admin.post('/login', auth.rateLimit(8, 15 * 60 * 1000), (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  const pw = String((req.body || {}).password || '');
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!u || !auth.verifyPassword(pw, u.password_hash)) throw bad('Email or password is not correct.', 401);
  auth.createSession(res, req, u.id);
  res.json({ email: u.email });
});
admin.post('/logout', (req, res) => { auth.destroySession(req, res); res.json({ ok: true }); });

admin.use(auth.requireAdmin);

admin.get('/me', (req, res) => res.json({ email: req.user.email }));
admin.put('/password', (req, res) => {
  const { current, next } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!auth.verifyPassword(String(current || ''), u.password_hash)) throw bad('Your current password is not correct.');
  if (String(next || '').length < 10) throw bad('Use at least 10 characters for the new password.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hashPassword(String(next)), u.id);
  res.json({ ok: true });
});

/* products */
function saveVariants(productId, list) {
  if (!Array.isArray(list)) return;
  if (list.length > 20) throw bad('A product can have up to 20 colours.');
  const keep = [];
  list.forEach((v, i) => {
    const name = str(v.name, 40, 'Colour name', true);
    const hex = isHex(String(v.hex)) ? String(v.hex) : '#8a4a22';
    const stock = int(v.stock, 0, 100000, 'Stock');
    if (v.id) {
      const r = db.prepare('UPDATE variants SET name=?, hex=?, stock=?, position=? WHERE id=? AND product_id=?').run(name, hex, stock, i, v.id, productId);
      if (r.changes) { keep.push(Number(v.id)); return; }
    }
    keep.push(db.prepare('INSERT INTO variants (product_id,name,hex,stock,position) VALUES (?,?,?,?,?)').run(productId, name, hex, stock, i).lastInsertRowid);
  });
  const existing = db.prepare('SELECT id FROM variants WHERE product_id = ?').all(productId).map((r) => r.id);
  existing.filter((id) => !keep.includes(id)).forEach((id) => db.prepare('DELETE FROM variants WHERE id = ?').run(id));
}
function productFields(b) {
  return {
    name: str(b.name, 80, 'Name', true),
    category: str(b.category, 60, 'Category'),
    collection: str(b.collection, 60, 'Collection'),
    material: str(b.material, 80, 'Material'),
    description: str(b.description, 2000, 'Description'),
    price: int(b.price, 0, 10000000, 'Price'),
    badge: str(b.badge, 24, 'Badge'),
    dimensions: str(b.dimensions, 80, 'Dimensions'),
    weight: str(b.weight, 40, 'Weight'),
    featured: b.featured ? 1 : 0,
    published: b.published === false || b.published === 0 ? 0 : 1
  };
}
admin.get('/products', (req, res) => res.json(loadProducts({ onlyPublished: false })));
admin.post('/products', (req, res) => {
  const f = productFields(req.body || {});
  const id = db.transaction(() => {
    const r = db.prepare(`INSERT INTO products (slug,name,category,collection,material,description,price,badge,dimensions,weight,featured,published)
      VALUES (@slug,@name,@category,@collection,@material,@description,@price,@badge,@dimensions,@weight,@featured,@published)`)
      .run({ ...f, slug: uniqueSlug(f.name) });
    saveVariants(r.lastInsertRowid, req.body.variants);
    return r.lastInsertRowid;
  })();
  res.json(loadProducts({ onlyPublished: false }).find((p) => p.id === id));
});
admin.put('/products/:id', (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  if (!db.prepare('SELECT id FROM products WHERE id = ?').get(id)) throw bad('Product not found.', 404);
  const f = productFields(req.body || {});
  db.transaction(() => {
    db.prepare(`UPDATE products SET name=@name,category=@category,collection=@collection,material=@material,description=@description,
      price=@price,badge=@badge,dimensions=@dimensions,weight=@weight,featured=@featured,published=@published WHERE id=@id`).run({ ...f, id });
    saveVariants(id, req.body.variants);
  })();
  res.json(loadProducts({ onlyPublished: false }).find((p) => p.id === id));
});
admin.delete('/products/:id', (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  const files = db.prepare('SELECT filename FROM images WHERE product_id = ?').all(id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  files.forEach((f) => fs.unlink(path.join(UPLOAD_DIR, f.filename), () => {}));
  res.json({ ok: true });
});

/* images */
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + (EXT[file.mimetype] || '.bin'))
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(bad('Only JPG, PNG or WebP photos are allowed.')))
});
function looksLikeImage(file) {
  const b = Buffer.alloc(12);
  const fd = fs.openSync(file, 'r'); fs.readSync(fd, b, 0, 12, 0); fs.closeSync(fd);
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const webp = b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP';
  return jpg || png || webp;
}
admin.post('/products/:id/images', upload.array('images', 12), (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  const files = req.files || [];
  if (!db.prepare('SELECT id FROM products WHERE id = ?').get(id)) { files.forEach((f) => fs.unlink(f.path, () => {})); throw bad('Product not found.', 404); }
  let variantId = req.body.variant_id ? Number(req.body.variant_id) : null;
  if (variantId && !db.prepare('SELECT id FROM variants WHERE id = ? AND product_id = ?').get(variantId, id)) variantId = null;
  let pos = db.prepare('SELECT COALESCE(MAX(position),-1) m FROM images WHERE product_id = ?').get(id).m;
  const added = [];
  for (const f of files) {
    if (!looksLikeImage(f.path)) { fs.unlink(f.path, () => {}); continue; }
    const r = db.prepare('INSERT INTO images (product_id,variant_id,filename,position) VALUES (?,?,?,?)').run(id, variantId, f.filename, ++pos);
    added.push({ id: r.lastInsertRowid, url: imgUrl(f.filename), variant_id: variantId, position: pos });
  }
  if (!added.length) throw bad('Those files were not valid photos. Use JPG, PNG or WebP.');
  res.json({ images: added });
});
admin.put('/products/:id/images/order', (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  db.transaction(() => ids.forEach((imgId, i) => db.prepare('UPDATE images SET position=? WHERE id=? AND product_id=?').run(i, Number(imgId), id)))();
  res.json({ ok: true });
});
admin.put('/images/:id', (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  const img = db.prepare('SELECT * FROM images WHERE id = ?').get(id);
  if (!img) throw bad('Photo not found.', 404);
  let v = req.body.variant_id ? Number(req.body.variant_id) : null;
  if (v && !db.prepare('SELECT id FROM variants WHERE id = ? AND product_id = ?').get(v, img.product_id)) v = null;
  db.prepare('UPDATE images SET variant_id = ? WHERE id = ?').run(v, id);
  res.json({ ok: true });
});
admin.delete('/images/:id', (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  const img = db.prepare('SELECT * FROM images WHERE id = ?').get(id);
  if (img) { db.prepare('DELETE FROM images WHERE id = ?').run(id); fs.unlink(path.join(UPLOAD_DIR, img.filename), () => {}); }
  res.json({ ok: true });
});

/* categories and collections */
function taxonomy(type) {
  const table = type === 'categories' ? 'categories' : 'collections';
  const col = type === 'categories' ? 'category' : 'collection';
  const list = () => db.prepare(`SELECT * FROM ${table} ORDER BY position, id`).all()
    .map((r) => ({ ...r, products: db.prepare(`SELECT COUNT(*) c FROM products WHERE ${col} = ?`).get(r.name).c }));
  admin.get('/' + type, (req, res) => res.json(list()));
  admin.post('/' + type, (req, res) => {
    const name = str(req.body.name, 60, 'Name', true);
    if (db.prepare(`SELECT id FROM ${table} WHERE name = ?`).get(name)) throw bad('That name already exists.');
    const pos = db.prepare(`SELECT COALESCE(MAX(position),-1)+1 p FROM ${table}`).get().p;
    if (table === 'collections') db.prepare('INSERT INTO collections (name, blurb, position) VALUES (?,?,?)').run(name, str(req.body.blurb, 160, 'Description'), pos);
    else db.prepare('INSERT INTO categories (name, position) VALUES (?,?)').run(name, pos);
    res.json(list());
  });
  admin.put('/' + type + '/:id', (req, res) => {
    const id = int(req.params.id, 1, 1e9);
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
    if (!row) throw bad('Not found.', 404);
    const name = str(req.body.name, 60, 'Name', true);
    if (db.prepare(`SELECT id FROM ${table} WHERE name = ? AND id != ?`).get(name, id)) throw bad('That name already exists.');
    db.transaction(() => {
      if (table === 'collections') db.prepare('UPDATE collections SET name=?, blurb=? WHERE id=?').run(name, str(req.body.blurb, 160, 'Description'), id);
      else db.prepare('UPDATE categories SET name=? WHERE id=?').run(name, id);
      if (name !== row.name) db.prepare(`UPDATE products SET ${col} = ? WHERE ${col} = ?`).run(name, row.name);
    })();
    res.json(list());
  });
  admin.delete('/' + type + '/:id', (req, res) => {
    const id = int(req.params.id, 1, 1e9);
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
    if (row) {
      const n = db.prepare(`SELECT COUNT(*) c FROM products WHERE ${col} = ?`).get(row.name).c;
      if (n) throw bad(`${n} product${n === 1 ? ' uses' : 's use'} "${row.name}". Move them first.`, 409);
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
    }
    res.json(list());
  });
}
taxonomy('categories');
taxonomy('collections');

/* orders */
const STATUSES = ['new', 'confirmed', 'paid', 'delivered', 'cancelled'];
const parseOrder = (o) => ({ ...o, items: JSON.parse(o.items), stock_applied: !!o.stock_applied });
admin.get('/orders', (req, res) => res.json(db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 500').all().map(parseOrder)));
admin.put('/orders/:id', (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!o) throw bad('Order not found.', 404);
  const status = req.body.status === undefined ? o.status : String(req.body.status);
  if (!STATUSES.includes(status)) throw bad('Unknown status.');
  const note = req.body.admin_note === undefined ? o.admin_note : str(req.body.admin_note, 1000, 'Note');
  const ref = req.body.payment_ref === undefined ? o.payment_ref : str(req.body.payment_ref, 40, 'M-Pesa code');
  db.transaction(() => {
    const items = JSON.parse(o.items);
    // Stock is taken off once, when you first confirm the order, and put back if you cancel it.
    if (status !== 'new' && status !== 'cancelled' && !o.stock_applied) {
      for (const it of items) {
        db.prepare('UPDATE variants SET stock = MAX(0, stock - ?) WHERE id = ?').run(it.qty, it.variant_id);
        db.prepare('UPDATE products SET sold = sold + ? WHERE id = ?').run(it.qty, it.product_id);
      }
      db.prepare('UPDATE orders SET stock_applied = 1 WHERE id = ?').run(id);
    } else if ((status === 'cancelled' || status === 'new') && o.stock_applied) {
      for (const it of items) {
        db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?').run(it.qty, it.variant_id);
        db.prepare('UPDATE products SET sold = MAX(0, sold - ?) WHERE id = ?').run(it.qty, it.product_id);
      }
      db.prepare('UPDATE orders SET stock_applied = 0 WHERE id = ?').run(id);
    }
    db.prepare('UPDATE orders SET status=?, admin_note=?, payment_ref=? WHERE id=?').run(status, note, ref, id);
  })();
  res.json(parseOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)));
});

/* messages, subscribers */
admin.get('/messages', (req, res) => res.json(db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 500').all()));
admin.put('/messages/:id', (req, res) => {
  const st = String(req.body.status);
  if (!['new', 'read', 'replied'].includes(st)) throw bad('Unknown status.');
  db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(st, int(req.params.id, 1, 1e9));
  res.json({ ok: true });
});
admin.delete('/messages/:id', (req, res) => { db.prepare('DELETE FROM messages WHERE id = ?').run(int(req.params.id, 1, 1e9)); res.json({ ok: true }); });
admin.get('/subscribers', (req, res) => res.json(db.prepare('SELECT * FROM subscribers ORDER BY id DESC').all()));
admin.get('/subscribers.csv', (req, res) => {
  const rows = db.prepare('SELECT email, created_at FROM subscribers ORDER BY id').all();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sigana-subscribers.csv"');
  res.send('email,subscribed_at\n' + rows.map((r) => `${r.email},${r.created_at}`).join('\n'));
});
admin.delete('/subscribers/:id', (req, res) => { db.prepare('DELETE FROM subscribers WHERE id = ?').run(int(req.params.id, 1, 1e9)); res.json({ ok: true }); });

/* settings */
admin.get('/settings', (req, res) => res.json(getSettings()));
admin.put('/settings', (req, res) => {
  const b = req.body || {};
  const up = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  db.transaction(() => {
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (b[k] === undefined) continue;
      let v = str(b[k], 200, k);
      if (k === 'whatsapp') { v = v.replace(/[^0-9]/g, ''); if (v.length < 9) throw bad('WhatsApp number must include the country code, e.g. 254115910361.'); }
      if (k === 'email' && !isEmail(v)) throw bad('That email address looks incomplete.');
      if (k === 'free_delivery_over' || k === 'return_days') v = String(int(v, 0, 10000000, k));
      up.run(k, v);
    }
  })();
  res.json(getSettings());
});

/* reports */
admin.get('/reports', (req, res) => {
  const counts = {};
  STATUSES.forEach((s) => (counts[s] = 0));
  db.prepare('SELECT status, COUNT(*) c FROM orders GROUP BY status').all().forEach((r) => (counts[r.status] = r.c));
  const revenue = db.prepare(`SELECT COALESCE(SUM(total),0) t FROM orders WHERE status IN ('paid','delivered')`).get().t;
  const pipeline = db.prepare(`SELECT COALESCE(SUM(total),0) t FROM orders WHERE status IN ('new','confirmed')`).get().t;
  const months = db.prepare(`SELECT substr(created_at,1,7) m, SUM(total) t, COUNT(*) c FROM orders WHERE status IN ('paid','delivered') GROUP BY m ORDER BY m DESC LIMIT 6`).all().reverse();
  const top = {};
  db.prepare(`SELECT items FROM orders WHERE status IN ('paid','delivered')`).all().forEach((o) =>
    JSON.parse(o.items).forEach((i) => { top[i.name] = (top[i.name] || { name: i.name, units: 0, revenue: 0 }); top[i.name].units += i.qty; top[i.name].revenue += i.qty * i.price; }));
  const low = db.prepare(`SELECT p.name product, v.name colour, v.stock FROM variants v JOIN products p ON p.id = v.product_id
    WHERE p.published = 1 AND v.stock <= 3 ORDER BY v.stock, p.name LIMIT 30`).all();
  res.json({
    counts, revenue, pipeline, months,
    top: Object.values(top).sort((a, b) => b.units - a.units).slice(0, 6),
    low,
    newMessages: db.prepare(`SELECT COUNT(*) c FROM messages WHERE status = 'new'`).get().c,
    subscribers: db.prepare('SELECT COUNT(*) c FROM subscribers').get().c,
    products: db.prepare('SELECT COUNT(*) c FROM products').get().c
  });
});

app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

/* ---------- static files ---------- */
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', immutable: true, index: false, dotfiles: 'deny' }));
app.use('/admin', (req, res, next) => { res.setHeader('Cache-Control', 'no-cache'); next(); },
  express.static(path.join(__dirname, 'admin'), { index: 'index.html' }));
app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html', maxAge: '5m' }));

/* ---------- errors ---------- */
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'That photo is larger than 8 MB.' : 'Upload problem: ' + err.message;
    return res.status(400).json({ error: msg });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  if (req.path.startsWith('/api')) return res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side.' : err.message });
  res.status(status).send(status >= 500 ? 'Server error' : err.message);
});

/* ---------- start ---------- */
seedCatalogue();
ensureAdmin();
const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Sigana Leather is running:`);
  console.log(`  Shop:  http://localhost:${PORT}/`);
  console.log(`  Admin: http://localhost:${PORT}/admin/`);
});
