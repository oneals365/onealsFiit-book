# Ripped 2 Shredz for iPhone

The Ripped 2 Shredz coaching app (Android 141.0) as a web app for iPhone.
Open https://oneals365.github.io/onealsFiit-book/app/ in Safari, tap Share, then Add to Home Screen.

- Same screens and scripts as the Android app's assets. `ios.js` stands in for the Android shell
  (NativeSync): fetch for sync/AI/wger, IndexedDB for pictures, the share sheet for exports,
  a calendar file (.ics) instead of writing to the phone calendar, WhatsApp chats through the
  WhatsApp app (`whatsapp://`), exercise videos in a page beside the app.
- `ios-late.js`: notch and home-bar spacing, the Add to Home Screen hint, first sign-in with email and
  password when Google sign-in isn't set up, and the "Add to iPhone Calendar" button.
- Google sign-in needs a Web OAuth client ID in `window.R2S_IOS.googleClientId` (index.html).
- `sw.js` keeps the app working offline. Bump `V` in it with every update.
- Updating: copy the newest APK's `assets/` over this folder (keep ios.js, ios-late.js, sw.js,
  manifest.json, the icons and this README), rebuild index.html's `R2S_SCRIPTS` list from the APK's
  script tags with `ios-late.js` last, set the label to `vNNN iPhone`, refresh `CORE` and `V` in sw.js.
- GPL-3.0 (exercise library based on GymMane by InlitX; drawings CC BY-SA 4.0), see licences/.
