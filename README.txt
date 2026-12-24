SMARTROUTE ANDROID-FIRST APP
============================

What this build does
- Installable Android home-screen app (PWA) when hosted on HTTPS.
- Interactive OpenStreetMap map.
- Phone GPS location (browser permission required).
- Address geocoding using Nominatim.
- Real road-network route geometry and distance using OSRM.
- Compares a planned journey with a delivery pickup -> drop -> destination route.
- Shows extra routed distance, start-to-pickup distance, drop-to-destination distance, and an explanatory heuristic score.
- Draws planned route and order detour on the map.

Important limitations
- This is an Android-installable web app, not a compiled native APK.
- It cannot read Choice notifications from other apps. A native Android NotificationListenerService and APK are required for that.
- It does not auto-accept orders.
- Public Nominatim and OSRM demo services are best for testing and may impose usage limits, rate limits, or availability constraints. They do not provide guaranteed live traffic or production SLAs.
- GPS and PWA installation require HTTPS (or localhost). Do not open index.html directly from the file manager and expect GPS/install features to work.
- Internet is required for map tiles, geocoding, and road routing. The app shell can be cached, but maps and routing are not fully offline.

HOW TO RUN ON ANDROID
1. Upload the contents of this folder to an HTTPS static host (for example, a GitHub Pages site).
2. Open the HTTPS site in Chrome on your Samsung phone.
3. Allow location permission when asked.
4. Chrome menu (three dots) -> Add to Home screen / Install app.
5. Launch SmartRoute from the home screen.
6. Tap Use GPS or enter a start address, enter destination, then Build my route.
7. Enter order pickup and drop addresses and tap Analyse order against my route.

LOCAL TESTING
A local development server can be used on a computer, but the phone must reach it over HTTPS for reliable geolocation and PWA installation. For simple UI testing only, Python's http.server can serve the files on a LAN; GPS may not work over a non-secure HTTP origin on the phone.

DATA AND PRIVACY
- No app backend or account is included.
- Address queries go to Nominatim; route coordinates go to the public OSRM demo service; map tile requests go to OpenStreetMap tile servers.
- Do not enter sensitive customer information unnecessarily.
