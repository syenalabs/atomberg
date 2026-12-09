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

## Notes

- HTTPS is required when the dashboard is served by Cloudflare Pages.
- The backend must allow the exact Pages origin through `CORS_ORIGINS`.
- The UI displays UDP commands as sent, not confirmed. Actual state is updated only when the fan's next state broadcast is received.
- This is a minimal LAN controller. The fan must be a Wi-Fi-enabled smart Renesa and already provisioned to the home network.
