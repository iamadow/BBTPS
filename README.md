# Bafana Tuckshop Management System

## Run locally
Extract the ZIP, open the folder in VS Code, then use Live Server. Open `index.html`. Camera scanning requires HTTPS or localhost, browser camera permission, and an internet connection to load HTML5-QRCode from its CDN.

The optional backend foundation requires Node.js 22. Run `npm ci`, copy `.env.example` to `.env`, set `DATABASE_URL` to your Neon connection string, then run `npm start` and open `http://localhost:3000`. Never commit `.env` or share its contents. `npm test` runs the foundation tests and `npm run build` prepares the frontend in the ignored `public` directory.

`GET /api/health` returns `{"status":"ok"}` when the database responds, or HTTP 503 with `{"status":"unavailable"}` when it does not. The health endpoint does not expose connection details.

## Vercel setup
Set the project root to the repository root and configure `DATABASE_URL` as a sensitive environment variable for the intended Vercel environments, using a Neon connection string with TLS enabled. Deploy the project and check `/api/health` over HTTPS. The build copies only frontend HTML, CSS and JavaScript into the static output; `/api/health` is a separate serverless function. Configure `DATABASE_URL` in the deployment environment rather than committing it.

The backend foundation does not yet provide authentication or store application data. A successful health check only confirms that the deployed function can connect to the database; it does not mean the POS is ready for shared or production use.

## Back up existing browser data
Before changing browsers or migrating data, use the browser's developer tools on the existing site to copy the values of the `bafanaTuckshopDB_v1` and `bafanaStoreSettings` Local Storage entries into a secure backup. Repeat for each device and browser profile that contains data. These records may contain sensitive business and customer information. No import or migration has been implemented yet.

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
- `settings.html` — store profile and local reset

## Important limitations
This remains a frontend prototype using LocalStorage on one browser/device. It does not sync between sellers/devices. A shared backend/database and seller accounts are required for multi-device use. Do not rely on it as the only copy of business records.
Bookkeeping is still a manual cashbook; completed POS sales are stored in sales history and are not automatically duplicated into bookkeeping income. The barcode camera uses HTML5-QRCode from a CDN.
