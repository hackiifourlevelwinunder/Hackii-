Hackii - OpenSSL RNG (0-9 digit) - Replit-ready
-----------------------------------------------
Features:
- Server uses Node's crypto.randomBytes() (OpenSSL-backed) to produce secure random bytes.
- Server schedules a preview 40s before each minute and reveals at the minute boundary.
- Uses Socket.IO to push preview and reveal events to connected clients.
- Frontend shows US & India clocks and upcoming/current digits.

Run on Replit:
1. Create a new Node.js Replit.
2. Upload and extract contents of this zip into the workspace.
3. Replit will install dependencies; run the project (Start / npm start).
4. Open the web URL to see automatic previews & reveals.

Notes:
- This demo uses crypto.randomBytes() which is backed by OpenSSL in Node.
- The digit is derived deterministically from the first bytes of the generated buffer (mod 10).
- Suitable for public draws; do NOT use as sole source for secret keys.
