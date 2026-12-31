# Bafana Tuckshop Management System

## Run locally
Extract the ZIP, open the folder in VS Code, then use Live Server. Open `index.html`. Camera scanning requires HTTPS or localhost, browser camera permission, and an internet connection to load HTML5-QRCode from its CDN.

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
