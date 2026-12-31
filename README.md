# Bafana Tuckshop Management System

## Run locally
Run the app through its Node.js server; opening `index.html` with Live Server is no longer supported because shop data and sign-in are handled by the backend. Camera scanning requires HTTPS or localhost, browser camera permission, and an internet connection to load HTML5-QRCode from its CDN.

Use Node.js 22. Run `npm ci`, copy `.env.example` to `.env`, and set:
- `DATABASE_URL` to your Neon PostgreSQL connection string with TLS enabled.
- `SHOP_USERNAME` and `SHOP_PASSWORD` to the single shop account credentials.
- `SESSION_SECRET` to a unique random value of at least 32 characters (for example, generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`).

Run `npm start` and open `http://localhost:3000`. Keep `.env` secret and never commit or share it. `npm test` runs the tests and `npm run build` prepares the frontend in the ignored `public` directory.

The first authenticated visit creates the shop data table in PostgreSQL. All product, customer, credit, bookkeeping, and sales records are stored in that database. The site uses an HTTP-only, same-site session cookie; sessions expire after eight hours. API updates use version checks to reject stale writes from another device instead of silently overwriting them. `GET /api/health` returns `{"status":"ok"}` when the database responds, or HTTP 503 with `{"status":"unavailable"}` when it does not.

## Vercel setup
Set the project root to the repository root and configure `DATABASE_URL`, `SHOP_USERNAME`, `SHOP_PASSWORD`, and `SESSION_SECRET` as sensitive environment variables for the intended Vercel environments. Deploy over HTTPS and check `/api/health`. The build copies frontend files to the static output; `/api/health` and the authenticated data APIs are serverless functions. Never commit deployment secrets.

## Import data from the old version
Sign in on a browser profile that contains the previous app's data and open Settings. Choose **Import existing data** to upload its records to the database. Import is accepted only once and only while the online shop has no records. After a successful import, the two legacy browser-storage entries are removed from that browser. Repeat only if you had separate records in other browsers/devices, and do so before adding online records; the import cannot merge into a non-empty shop. Customer and business records are sensitive.

## Pages
- `index.html` — dashboard
- `products.html` — inventory, search and stock/expiry filters
- `add-product.html` — add/edit product, barcode, expiry, stock, prices and image
- `scan.html` — camera/manual barcode price checker
- `sales.html` — POS checkout, camera barcode scan, product search, cart, cash/card payment, receipt and stock deduction
- `purchase-history.html` — completed sales, search, transaction detail and printable receipts
- `customers.html` — customer records
- `credit-book.html` — customer credit and payment status
- `bookkeeping.html` — manual income/expense cashbook
- `best-selling.html` — product ranking calculated from completed sales
- `login.html` — single shop account sign-in
- `settings.html` — store profile and one-time legacy data import

## Important limitations
This is a single-shop account, not a multi-seller role system. Keep database backups; do not rely on the app as the only copy of business records.
Bookkeeping is still a manual cashbook; completed POS sales are stored in sales history and are not automatically duplicated into bookkeeping income. The barcode camera uses HTML5-QRCode from a CDN.
