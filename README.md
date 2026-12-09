# Atomberg Dashboard

React + Vite + TypeScript dashboard intended for Cloudflare Pages. The browser talks to the Quart backend over HTTPS; it never talks UDP to the fan.

## Configure

Create `.env` before building:

```bash
VITE_API_BASE_URL=https://atomberg-api.example.com
```

This must be the HTTPS URL of your backend's reverse proxy / Cloudflare Tunnel. Do not put the backend password or a bearer token in this file: Vite variables are public build-time values. Users enter the controller password at runtime; the signed token is kept in `sessionStorage`.

## Local development

```bash
npm install
npm run dev
```

## Build and deploy

```bash
npm run build
```

Deploy the `dist` directory to Cloudflare Pages. Set `VITE_API_BASE_URL` as a Pages build environment variable and trigger a new build.

## Install as an app

The build ships a web app manifest, maskable icons, and an offline app-shell service worker. On HTTPS (or `localhost`) the dashboard can be installed from the browser's Install / Add to Home screen menu.

- **Android / desktop Chrome or Edge:** use the Install button in the header, or the browser menu.
- **iPhone / iPad:** open the site in Safari, tap Share, then **Add to Home Screen**. Other iOS browsers cannot install web apps.
- Installed builds run full-screen with safe-area padding, a collapsed header, larger touch targets, and a single-column fan list.

The interface is strictly monochrome in both themes. It follows the system light/dark preference until you use the sun/moon toggle (header and login screen), after which the choice is saved locally. Both themes keep the raised-key depth treatment: light keys on dark, and inverted porcelain surfaces on light.

The service worker only intercepts same-origin app files; API and WebSocket traffic always goes straight to the network.

## Notes

- HTTPS is required when the dashboard is served by Cloudflare Pages.
- The backend must allow the exact Pages origin through `CORS_ORIGINS`.
- The UI displays UDP commands as sent, not confirmed. Actual state is updated only when the fan's next state broadcast is received.
- This is a minimal LAN controller. The fan must be a Wi-Fi-enabled smart Renesa and already provisioned to the home network.
