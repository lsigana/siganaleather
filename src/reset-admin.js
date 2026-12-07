// Usage: npm run reset-admin -- you@example.com "a-new-long-password"
const { db } = require('./db');
const { hashPassword } = require('./auth');
const [email, pw] = process.argv.slice(2);
if (!email || !pw || pw.length < 10) {
  console.error('Usage: npm run reset-admin -- <email> "<password of at least 10 characters>"');
  process.exit(1);
}
const e = email.toLowerCase();
const u = db.prepare('SELECT id FROM users WHERE email = ?').get(e) || db.prepare('SELECT id FROM users LIMIT 1').get();
if (u) db.prepare('UPDATE users SET email = ?, password_hash = ? WHERE id = ?').run(e, hashPassword(pw), u.id);
else db.prepare('INSERT INTO users (email, password_hash) VALUES (?,?)').run(e, hashPassword(pw));
db.prepare('DELETE FROM sessions').run();
console.log('Admin login updated for ' + e);
