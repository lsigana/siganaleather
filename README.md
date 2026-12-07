# Sigana Leather

A complete online shop for Sigana Leather: the storefront, a private admin dashboard, and the server and database behind them.

- **Shop** (`/`): home, shop with filters/search/sorting, product pages, collections, About, Contact, care guide, FAQs, policies.
- **Bag**: customers build a bag and send an *enquiry*. It is saved in your dashboard and handed to WhatsApp or email. **No payment is taken on the site**; customers pay you by M-Pesa after you confirm.
- **Admin** (`/admin/`): add and edit products, upload photos, set colours and stock, manage orders, read messages, export subscribers, change settings.
- **Server**: Node.js + Express. **Database**: one SQLite file (the SQLite built into Node, so nothing to compile). Photos are stored on disk next to it.

## Run it on your computer

1. Install Node.js 22.13 or newer (the current LTS version is fine) from nodejs.org.
2. In this folder:
   ```
   npm install
   cp .env.example .env      (then open .env and set ADMIN_PASSWORD)
   npm start
   ```
3. Open http://localhost:3000 (shop) and http://localhost:3000/admin/ (dashboard).

The first start creates the database, adds 10 sample bags so the shop is not empty, and creates your admin login:
email from `ADMIN_EMAIL`, password from `ADMIN_PASSWORD`. If you leave the password out, a random one is printed in the terminal once.
Forgot it? `npm run reset-admin -- you@example.com "a-new-long-password"`

## Using the dashboard

- **Products > Add a product**: name, category, price, description, then at least one **colour** with its own stock. Save, then upload photos.
- **Photos**: JPG, PNG or WebP up to 8 MB. Use the arrows to reorder (first = main photo). Link a photo to a colour and it appears when shoppers choose that colour. Photos with "All colours" show for every colour. With no photos the shop shows a drawn placeholder.
- **Hide / Show**: untick "Show on the shop" to hide a product without deleting it. Tick "Feature on the homepage" to put it in Best sellers.
- **Orders**: each enquiry gets a code (SG-0001). Set the status as it moves: New, Confirmed, Paid, Delivered, Cancelled. Record the M-Pesa code. Stock comes off the first time you move an order past *New* and goes back if you cancel. Revenue reports count Paid and Delivered orders.
- **Messages**: contact-form messages, with a reply-by-email button.
- **Subscribers**: newsletter signups, with CSV download.
- **Categories**: the bag types and collections that appear as shop filters.
- **Settings**: banner text, WhatsApp number, phone, email, Instagram, address, free-delivery threshold, return window. These flow through the whole shop. Change your password here too.

## Put it online

You need a host that runs Node.js **and keeps a disk between restarts**, because the database and photos are files. Free tiers that wipe the disk on every restart will lose your data.

Options that work: a small VPS (DigitalOcean, Hetzner, Linode), or Render / Railway / Fly.io with a **persistent disk or volume** attached. Check each host's current pricing.

Settings to use on any host:
- Start command: `npm start`
- Environment variables: `NODE_ENV=production`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DATA_DIR=<path of the persistent disk>`
- Port: the host sets `PORT` for you; the server reads it.
- Serve it over HTTPS (all of these hosts do this for you, or use Caddy/nginx on a VPS). Admin sign-in cookies are marked Secure in production.

On a VPS: install Node, copy this folder, run `npm install --omit=dev`, then keep it running with `pm2 start server.js --name sigana` and put Caddy or nginx in front for your domain and HTTPS.

## Backups

Everything that matters is inside `DATA_DIR` (default `./data`): `sigana.db` and the `uploads/` folder. Copy that folder regularly. To move to a new host, copy it across.

## What is built in for safety

Passwords are hashed (scrypt). Admin sessions use HttpOnly cookies. All database queries are parameterised. Admin writes require a same-site header. Login and public forms are rate limited. Uploads are checked by file signature, not just the filename. Prices and stock are always re-checked on the server, never trusted from the browser.

## Not included (ask if you want them)

Online card or M-Pesa checkout (STK push needs a Safaricom Daraja account), email notifications when an enquiry arrives (you see them in the dashboard), automatic photo resizing, multiple admin users.

## Files

```
server.js        server and API
src/             database, login, sample data
public/          the shop (index.html, styles.css, app.js)
admin/           the dashboard
data/            created on first run: sigana.db and uploads/
```
