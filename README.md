# Bill Desk

Bill Desk is an invoice review MVP for small operations teams. It supports bulk
image uploads, Gemini Vision extraction, review statuses, invoice filters, and
CSV export.

## Run locally

```powershell
npm install
Copy-Item .env.example .env.local
```

Add a Gemini API key to `.env.local`:

```env
GEMINI_API_KEY=your_key
```

Then start the app:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current MVP scope

- Upload multiple JPG, PNG, or WebP bill images (up to 4 MB each).
- Extract invoice details and line items through the server-side Gemini API
  route. Uploaded images are sent to Google Gemini for processing.
- Review extracted invoices, filter by status/category/date/amount, update
  status, and export the current view as CSV.
- Demo invoices and new records are saved in browser local storage.

The Gemini API key is only read by the server and is not exposed to the browser.
Without `GEMINI_API_KEY`, invoice uploads return an explicit setup error. Shared
database persistence, authentication, and production deployment are not yet
configured; browser data is local to one browser profile.
