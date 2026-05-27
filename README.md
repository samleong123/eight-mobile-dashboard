# Eight Mobile Account Dashboard

Next.js + Capacitor dashboard for Eight Telecom accounts. View account details, plan info, and usage history on mobile devices. PWA-ready with an Android APK build.

## Screenshots
<p align="center">
<img src="https://github.com/user-attachments/assets/ec28454a-3e67-4964-8520-445a86302096" width="24%"/>
<img src="https://github.com/user-attachments/assets/d075e9d9-240c-4ce2-a706-13b432995ee1" width="24%"/>
<img src="https://github.com/user-attachments/assets/0cf399a4-5652-4a6e-9d8d-22c5702f203b" width="24%"/>
<img src="https://github.com/user-attachments/assets/8977d7c9-a92b-4621-bc08-a7e9a4eb2ee2" width="24%"/>
</p>



## Features

- OTP login and session storage
- Account details, plan info, and usage history
- Light and dark theme toggle
- PWA-ready with web app manifest and icons
- Capacitor Android wrapper (APK)

## Tech Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS (via `@import "tailwindcss"`)
- Axios for API calls
- SweetAlert2 for alerts
- Font Awesome for icons
- Capacitor for Android builds

## Requirements

- Node.js 18+ recommended
- Android Studio + JDK (for APK builds)

## Getting Started

Install dependencies and run the dev server:

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Environment Variables

Set a public API base to control where the app sends API requests. This is used in both dev and production.

```bash
# .env.local
NEXT_PUBLIC_API_BASE=/api/v1
```

Examples:

- Local dev with Next.js rewrite proxy: `/api/v1`
- Public deployment behind a reverse proxy or Worker: `/api/v1`
- Remote Worker domain: `https://your-worker-domain.workers.dev/api/v1`

## PWA / Static Export

The project is configured for static export (`output: "export"`). Build to generate the `out/` folder:

```bash
npm run build
```

You can deploy the `out/` directory to any static host (Netlify, Cloudflare Pages, S3, etc.).

## Android (Capacitor)

Ensure the web build is up to date, then sync and open Android Studio:

```bash
npm run build
npx cap sync android
npx cap open android
```

From Android Studio, use **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

Optional CLI build:

```bash
cd android
./gradlew assembleDebug
```

The APK will be at:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## App Icons

`eightLogo.png` is the single source for favicon, PWA icons, and Android app icons.

- Web favicon: `public/eightLogo.png`
- PWA icons: `public/icons/*`
- Android icons: `android/app/src/main/res/mipmap-*`

To regenerate assets after updating the logo:

```bash
npx @capacitor/assets generate --android --pwa
```

## Cloudflare Workers Proxy (CORS Bypass)

Use a Worker to proxy requests to Eight and avoid browser CORS issues. Deploy this Worker and set your app to use it via `NEXT_PUBLIC_API_BASE`.

```js
export default {
  async fetch(request, env, ctx) {
    // If the worker is running on another domain and proxying TO account.eight.com.sg:
    const targetOrigin = "https://account.eight.com.sg";


    const url = new URL(request.url);
    const targetUrl = new URL(url.pathname + url.search, targetOrigin);

    // Handle CORS preflight (OPTIONS) requests
    if (request.method === "OPTIONS") {
      return handleOptions(request);
    }

    // Clone the incoming request with the new target URL
    const modifiedRequest = new Request(targetUrl, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      redirect: "manual"
    });

    try {
      // Fetch the response from the target server
      const response = await fetch(modifiedRequest);

      // Create a new response to allow header modifications
      const modifiedResponse = new Response(response.body, response);

      // Add CORS headers to the response
      modifiedResponse.headers.set("Access-Control-Allow-Origin", "*");
      modifiedResponse.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS");
      modifiedResponse.headers.set(
        "Access-Control-Allow-Headers", 
        request.headers.get("Access-Control-Request-Headers") || "*"
      );

      return modifiedResponse;
    } catch (error) {
      return new Response(`Proxy Error: ${error.message}`, { status: 502 });
    }
  }
};

// Helper function to handle preflight OPTIONS requests
function handleOptions(request) {
  const headers = new Headers();
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers", 
    request.headers.get("Access-Control-Request-Headers") || "*"
  );
  headers.set("Access-Control-Max-Age", "86400"); // Cache preflight response for 24 hours

  return new Response(null, {
    status: 204,
    headers: headers
  });
}
```

Example Worker route:

```
yourdomain.com/api/v1/*
```

Then set:

```bash
NEXT_PUBLIC_API_BASE=/api/v1
```

## Project Structure

```
src/app/page.tsx        Main UI and API integration
src/app/layout.tsx      App shell, metadata, favicon, manifest
public/manifest.webmanifest  PWA manifest
EightAPI.txt            API reference
```
