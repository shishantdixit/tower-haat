# KBK – Khana Banao Kamao: mobile app plan

TowerHaat becomes **KBK**, a mobile app for Android and iPhone. The .NET backend stays and grows;
the Angular web app is retired once the mobile app does everything it does.

## Decisions

| Topic | Decision |
| --- | --- |
| Apps | One app for customers, kitchen owners and admins. A phone in `Auth:AdminPhones` gets an Admin tab. No web app. |
| Technology | React Native with Expo (TypeScript). iPhone builds run in Expo's cloud (EAS Build), so no Mac is needed. |
| Backend | ASP.NET Core .NET 10, SQL Server on MonsterASP, as today. It becomes an API only. |
| Brand | KBK – Khana Banao Kamao. New icon, splash screen and store listing. |
| Who orders from whom | Kitchens choose the societies they deliver to (and can add more later). Customers order from kitchens that deliver to their society, can browse every other kitchen, and can ask one to deliver to their society. |

## How delivery areas work

- **Registering a kitchen:** the owner's own society is a delivery area from the start. The owner
  picks more societies from the list, now or later, each with its own delivery charge and minimum
  order if they want (a farther society can cost more).
- **Customer home:**
  1. *Delivers to Ace Divino*: kitchens that deliver to the customer's society, the ones taking
     orders first. These can be ordered from.
  2. *More kitchens*: every other approved kitchen, with its menu to browse and a
     **Request delivery to my society** button instead of ADD.
- **Delivery requests:** each resident can ask a kitchen once. The kitchen sees "14 residents of
  Ace Divino want you to deliver there" and can add that society with one tap. The residents who
  asked get a notification when it does.
- **Admin:** approves kitchens as today. Adding a delivery society needs no approval; the admin
  can remove one.

## What changes in the backend

- **Tenancy rethink.** Today every kitchen, menu and order belongs to one society and is filtered
  by it. Kitchens now serve several societies, so:
  - Society-owned data stays filtered by society: residents, flats, towers.
  - Kitchens, menus, photos, delivery areas and delivery requests become platform data with a
    home society.
  - Orders record both the kitchen and the customer's society. Access follows ownership: the
    customer sees their own orders, the owner sees their kitchen's orders, the admin sees all.
  - Existing kitchens keep working: a migration adds each kitchen's own society as its first
    delivery area.
  - The tenancy rule in `CLAUDE.md` and its tests are rewritten to match.
- **Ordering checks:** an order is accepted only if the kitchen delivers to the customer's society,
  with that society's charge and minimum.
- **Sign-in for apps:** the refresh token comes back in the response body and lives in the phone's
  secure storage (Keychain on iPhone, Keystore on Android), instead of a browser cookie. Rotation
  and reuse detection stay.
- **Notifications:** Expo push (one service for Android and iPhone) replaces web push. Live order
  screens keep using SignalR.
- **Legal pages:** a plain privacy notice and terms page stay on the server, because Google Play
  and the App Store require public links to them.

## The app

- **Libraries:** Expo Router (screens and tabs), TanStack Query (data and caching), Zustand
  (cart), Expo SecureStore (tokens), Expo Notifications (push), Expo Image Picker (photos),
  `@microsoft/signalr` (live updates).
- **Design:** the design from the web redesign, rebuilt for phones: KBK colours, Plus Jakarta Sans,
  bottom tabs, a floating cart bar, bottom sheets for choices, haptics on key taps.
- **UPI:** on Android, "Pay by UPI" opens the chooser of the UPI apps on the phone. On iPhone,
  buttons for GPay, PhonePe and Paytm, plus the QR code and the UPI ID to copy.
- **Tabs:**
  - Customer: Home, Orders, Account.
  - Kitchen owner: adds a Kitchen tab (orders with a sound alert, menu, delivery societies,
    requests, hours).
  - Admin: adds an Admin tab (societies and flats, approvals, kitchen types, stats, backups,
    error log).

## Milestones

| | Milestone | Done when |
| --- | --- | --- |
| N0 | App foundation | Expo app with KBK branding, design system, sign-in with OTP, API client, CI checks; an Android test build (APK) installs on your phone. |
| N1 | Delivery areas (backend) | Kitchens serve several societies, delivery requests, tenancy rework, data migration, tests. |
| N2 | Customer app | Home with both sections, kitchen page, cart, checkout, order tracking, UPI payment, request delivery. |
| N3 | Kitchen owner app | Register, delivery societies, menu with photos, hours, orders, prep list, payments, requests. |
| N4 | Notifications | Expo push for new orders, status changes and delivery requests; live updates; web push removed. |
| N5 | Admin and launch | Admin tab, Angular app removed, store listings, signed release builds for Play Store and App Store. |

Each milestone is committed and pushed, with backend tests and app tests passing.

## What you will need

- **Expo account** (free) to build the app in the cloud.
- **Google Play developer account:** USD 25, one time.
- **Apple developer account:** USD 99 a year. Needed for TestFlight and the App Store.
- **SMS provider with DLT approval:** still needed for real OTPs. Until then, test builds show the
  code on screen, as staging does today.
- **Store listing:** an app icon, screenshots and a short description. I can prepare drafts.

## How it is tested

- **Backend:** xUnit tests, as today, including the new delivery-area and tenancy rules.
- **App:** TypeScript checks and Jest tests for screens and rules (cart, delivery checks). The
  screens are also rendered here for screenshots.
- **On your phone:** an Android APK to install directly. iPhone through TestFlight once the Apple
  account exists.
