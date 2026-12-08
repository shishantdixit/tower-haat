# The KBK app: building, testing and releasing

The app lives in `mobile/` (Expo, React Native, TypeScript). It talks to the API at
`https://kbk-haat.runasp.net` unless a build sets `EXPO_PUBLIC_API_URL`.

## One-time setup (on your Windows PC)

1. Install [Node.js 24](https://nodejs.org) and Git.
2. Create a free account at [expo.dev](https://expo.dev).
3. In the `mobile` folder:

   ```
   npm ci
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   `init` links the app to an Expo project and writes its id into `app.json`
   (`extra.eas.projectId`). Commit that change: notifications need it.

## Try it on your phone (Android test build)

Easiest: double-click `mobile\publish.cmd` (or run it in a terminal). It installs packages, signs
you in to Expo, links the project the first time, builds the APK in Expo's cloud and saves it in
`mobile\dist\`. `publish.cmd /local` builds on your PC instead (needs Android Studio; signed with a
test key, so only for testers), and `/api <url>` points a local build at another server.

By hand:

```
npx eas-cli@latest build --profile preview --platform android
```

The build runs in Expo's cloud (about 15 minutes) and ends with a link and a QR code. Open the
link on the Android phone and install the APK; Android asks once to allow installing from the
browser. Share the same link with the kitchens and friends who test with you.

Until SMS is set up, the API only shows sign-in codes outside Production: point a test build at the
staging site (`EXPO_PUBLIC_API_URL` in `eas.json`), or test with the site in staging mode.

## Notifications

- **Android** needs Firebase Cloud Messaging: create a Firebase project, add an Android app with
  package `com.kbk.khanabanaokamao`, create a service account key (FCM V1), and upload it with
  `npx eas-cli@latest credentials` → Android → Push Notifications. See Expo's guide
  "Obtain Google Service Account Keys using FCM V1".
- **iPhone** needs the Apple developer account; EAS creates the push key when you build for iOS.
- Optional: turn on "enhanced push security" in the Expo project and put its access token in the
  server settings as `Push:Expo:AccessToken`.

The API sends every notification through Expo's push service; nothing else to configure on the server.

## iPhone (TestFlight and the App Store)

1. Join the [Apple Developer Program](https://developer.apple.com/programs/) (USD 99 a year).
2. `npx eas-cli@latest build --profile production --platform ios`: EAS asks for your Apple ID and
   creates the certificates. No Mac needed.
3. `npx eas-cli@latest submit --platform ios` uploads it to App Store Connect. Add testers in
   TestFlight; when ready, fill in the listing and send it for review.

## Google Play

1. Create a [Google Play developer account](https://play.google.com/console) (USD 25 once).
2. `npx eas-cli@latest build --profile production --platform android` makes the AAB.
3. Create the app in Play Console, upload the first AAB by hand (internal testing track), then
   later ones with `npx eas-cli@latest submit --platform android`.

## Store listing

- **Name:** KBK – Khana Banao Kamao
- **Short description:** Home-cooked food from kitchens in your society. Or cook at home and earn.
- **Privacy policy:** `https://kbk-haat.runasp.net/privacy`
- **Terms:** `https://kbk-haat.runasp.net/terms`
- **Contact:** the email in `mobile/src/lib/legal.ts`
- **Screenshots:** take them on a phone with real kitchens: home, a kitchen page, checkout, order
  tracking, and the kitchen dashboard.
- **Data safety / privacy labels:** phone number, name and address (flat) for orders; no payments
  data (customers pay the kitchen in their own UPI app); no ads, no tracking.

The legal text lives in `mobile/src/lib/legal.ts`. After changing it, run `npm run pages` in
`mobile/` to update the public pages the API serves, and commit both. CI fails if they differ.

## Releasing an update

- **Only app screens or logic changed:** build again with the production profile and submit; or
  ship over the air with `npx eas-cli@latest update` (no store review, reaches phones on next
  launch). Native changes (new permissions or libraries) always need a new build.
- **The API changed:** deploy it first (`publish.cmd` or the Deploy workflow). Keep API changes
  additive so older app versions keep working until people update.

## Kitchen links (open in the app)

Kitchens share `https://<site>/k/<kitchen id>` on WhatsApp. Without the app it shows the menu and the store links; with the app installed the phone opens the kitchen in KBK. For the phone to trust the site, add to the server's `appsettings.Production.json` (or site environment variables):

```json
"AppLinks": {
  "AndroidPackage": "com.kbk.khanabanaokamao",
  "AndroidSha256Fingerprints": [ "<SHA-256 of the Play app signing key, from Play Console → App integrity>" ],
  "AppleTeamId": "<Apple developer team id>",
  "IosBundleId": "com.kbk.khanabanaokamao",
  "PlayStoreUrl": "https://play.google.com/store/apps/details?id=com.kbk.khanabanaokamao",
  "AppStoreUrl": "https://apps.apple.com/app/id<app id>"
}
```

As environment variables: `AppLinks__AndroidSha256Fingerprints__0`, `AppLinks__AppleTeamId`, and so on. Check `https://<site>/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association` afterwards. The app's `app.json` lists the host `kbk-haat.runasp.net`; change it there too when the custom domain arrives, and build again.

## Local IIS for development

`publish-iis.cmd` (repo root, run as administrator) runs the API on this PC's IIS so phones on the
same Wi-Fi can use it:

1. Turn on IIS, install the .NET 10 Hosting Bundle, the .NET SDK and SQL Server Express.
2. Run `publish-iis.cmd`. The first run writes `iis.local.cmd` (gitignored) with the defaults:
   site `KBK-Dev` in `C:\inetpub\kbk-dev` on port 5090, database `TowerHaatDev` on `.\SQLEXPRESS`,
   and `ADMIN_PHONE` (your number, to become admin). Edit it and run again to change them.
3. It tests, publishes as Development (sign-in codes shown in the app), puts the connection string
   and admin phone into the site's `web.config`, creates the app pool and site, gives the app pool
   access to `App_Data` and to SQL Server (`sqlcmd`), opens the port in the firewall for private
   networks, waits for `/api/health` (the first start creates the database) and prints the PC's
   addresses.
4. Build the app for it: `mobile\publish.cmd /local /api http://<PC address>:5090`. A build whose
   API address is `http://` allows plain http (`mobile/app.config.js`); store builds stay https-only.

Run it again after pulling changes; photos and logs in `App_Data` are kept.

## Developing

```
cd mobile
npm start          # then scan the QR code with a development build, or press w for a browser preview
npm run typecheck
npx expo lint
npm test
```

The browser preview is only for development; KBK ships as an Android and iPhone app.
