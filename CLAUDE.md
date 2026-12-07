# TowerHaat — project context for Claude Code

TowerHaat is a phone-first PWA where residents of an apartment society discover every home business in the society and order from cloud kitchens and product sellers. Launch society: **Ace Divino** (Noida). The data model is multi-society from day one.

Full spec and plan (source of truth for requirement IDs like C-01, B-03, A-02):
- MVP Spec: https://claude.ai/artifact/LE78jh9Ps16tMrbHoziaa2
- Development Plan: https://claude.ai/artifact/GoQUrZD2RsSnbgr5uSP9BC

## Stack

- **Backend:** ASP.NET Core Web API, .NET 10 (LTS), modular monolith, EF Core 10, SignalR
- **Database:** SQL Server (MonsterASP hosting). Keep code provider-neutral: no SQL Server–specific SQL, so switching to PostgreSQL later is a provider change only.
- **Frontend:** Angular (latest), standalone components, PWA (service worker, web push)
- **Auth:** phone + SMS OTP, JWT access + refresh tokens
- **Storage:** images on disk/blob abstraction (`IFileStorage`), so S3 can be added later
- **Hosting:** MonsterASP Premium (Windows/IIS). API serves the Angular build from `wwwroot`. Custom domain `towerhaat.com`, staging on a subdomain.
- **CI:** GitHub Actions — build + test backend and frontend on every push

## Solution layout (target)

```
src/
  TowerHaat.Domain/          entities, enums, domain rules (no EF, no ASP.NET)
  TowerHaat.Application/     use cases, DTOs, validation, interfaces
  TowerHaat.Infrastructure/  EF Core DbContext, migrations, OTP/SMS, push, file storage
  TowerHaat.Api/             endpoints, auth, SignalR hubs, hosts Angular build
tests/
  TowerHaat.Tests/           xUnit: domain + application + tenancy tests
web/                         Angular PWA (retired in N5, replaced by mobile/)
mobile/                      KBK app for Android and iPhone (Expo, React Native)
```

**KBK mobile app** (`mobile/`, plan in `docs/kbk-mobile-plan.md`): Expo SDK 58, TypeScript, Expo Router (routes in `src/app`, `(app)` behind sign-in with `Stack.Protected`), TanStack Query for server data, Zustand for the session and cart. UI comes from `src/ui` (theme tokens, `Text`, `Button`, `Card`, `Screen`, pills, chips, form controls; Plus Jakarta Sans per-weight families, Feather icons plus a few Material Community food icons). Every API call goes through `src/api/client.ts`, which sends `X-KBK-Client: app`: the API then returns the refresh token in the body instead of a cookie, and the app keeps it in Expo SecureStore. Read `mobile/AGENTS.md` before touching Expo APIs (they change every SDK; check the versioned docs). Before calling app work done: `npm run typecheck`, `npx expo lint`, `npm test`, and `npx expo export --platform android --platform ios`.

## Non-negotiable rules

1. **Tenancy:** society-owned data implements `ITenantEntity` with `SocietyId`: resident profiles, towers and flats. `AppDbContext` applies the named query filter `AppDbContext.TenancyFilter` from `ICurrentSociety`, and on save stamps new rows with the current society and refuses writes to another society. To work in a society other than the user's own (the public sign-up picker, platform admin screens), call `ISocietyScope.Use(societyId)`: the filter stays on and points at that society; residents get 403 for a society that is not theirs. The filter may be ignored, explicitly, with `IgnoreQueryFilters([TenancyFilter.Name])`, only in platform admin endpoints and in `MeService.LoadOwnProfileAsync` (reading the user's own profile to put their society in the token). **Kitchens serve several societies**, so kitchens (`Business`, with `HomeSocietyId`), their photos, menus, `DeliveryArea`s, `DeliveryRequest`s and orders (with `CustomerSocietyId`) are platform data, guarded by ownership in the services: a customer reaches only their own orders, an owner only their kitchen's, a platform admin all. A customer can order only from a kitchen with a delivery area for the customer's society. Entities shared by all societies must be added to the allow-list in `TenancyModelTests`.
2. **Money never flows through the platform.** UPI is a direct deep link/QR to the business's UPI ID; COD is cash. Platform only tracks payment status.
3. **Snapshots:** orders copy item name, price and delivery address at order time.
4. **Privacy:** a business sees a customer's phone and address only on that customer's orders with that business.
5. **Order status flow:** Placed → Accepted → Preparing → OutForDelivery → Delivered; closed states Rejected, Expired, CancelledByCustomer (only while Placed), CancelledByOwner (reason required). UPI payment is shown only after Accepted.
6. **Idempotency key** on order creation.
7. Business types and categories are data (admin-managed), never hardcoded enums.

## Decisions that refine the spec

- **Delivery areas (KBK, N1):** a kitchen delivers to its own society from registration and to any active society the owner adds (`PUT /api/my/business/delivery-areas/{societyId}`), each with an optional delivery charge and minimum order that replace the kitchen's own there; at least one area always remains. Customers see every active kitchen: those delivering to their society first (orderable), the rest browsable with "request delivery" (`POST /api/directory/businesses/{id}/delivery-request`, one per resident and kitchen). Owners see open requests counted per society, never who asked; adding the society fulfils them and returns the residents to notify. Orders snapshot the customer's society name with the address.
- **Images:** stored on disk behind `IFileStorage` (the spec's "Stored in S3" is superseded).
- **Auto-expiry (M3):** IIS on MonsterASP can unload the app when idle, so expiry does not rely only on the in-process `OrderExpiryWorker`. A MonsterASP scheduled task calls `POST /api/jobs/expire-orders` with the `X-Job-Key` header (`Jobs:Key`, at least 32 characters; the endpoint is off without it), and `OrderViews.ExpireDueAsync` expires due orders of the society before any order is read. An expired order is stamped at its due time (placed + 30 minutes).
- **SMS (until DLT approval):** `LoggingSmsSender` sends nothing. It logs the code only in Development (logs are kept for weeks; codes are secrets); elsewhere it logs an error without the code. Outside Production the API can return the code (`Auth:Otp:ExposeCodeInResponse`) and the login screen shows it, so staging works before SMS; Production never returns it. Swap in a real `ISmsSender` before the pilot; nothing else changes.
- **Sessions:** 30-minute JWT access token kept in memory by the PWA; 60-day refresh token in an HTTP-only, Secure, SameSite=Strict cookie on `/api/auth`, rotated on every use, and reuse of a rotated token ends all the user's sessions.
- **Platform admins:** phones listed in `Auth:AdminPhones` become admins when they sign in.
- **Consent (DPDP):** asked at sign-up in M1 rather than M6, stored as `ResidentProfile.ConsentedAt`.
- **Photos (M2):** resized in the browser (longest side 1600 px, JPEG) before upload; the server accepts JPEG, PNG or WebP up to 2 MB, checked by their first bytes, and stores them through `IFileStorage` (`DiskFileStorage` under `Storage:RootPath`, default `App_Data/uploads`). `/media/{key}` serves them publicly with a one-year cache, since image tags cannot send a token and keys are random.
- **Businesses (M2):** one business per owner; Pending until a platform admin approves it; a rejected business goes back to Pending when the owner edits it; deactivated businesses cannot be edited. Settings (hours, last order time, minimum order, delivery charge) are columns on `Business`, not a separate table. Hours are daily, in Indian time, and may pass midnight; opening and closing at the same time means open all day.
- **Ordering (M3):** orders are placed only while the business is accepting orders (active, switched on, within hours, before the last order time); a preferred time may be later today or tomorrow, within opening hours and at least 15 minutes ahead. One business per cart, kept in the browser's localStorage. Order numbers are sequential per business. Daily limits count today's (India) order items except rejected, expired and cancelled ones (`SoldToday`). Customers cannot order from their own business.
- **Live alerts (M5):** order services call `OrderNotifications`, which builds complete `UserNotification`s (title, body, URL, `OrderChangedEvent`) and queues them on `INotificationQueue`. `NotificationWorker` (in-memory bounded channel, drop-oldest) sends each as a SignalR `orderChanged` event to the user (`/hubs/orders`, token in `access_token` for WebSockets, user id = token `sub`) and as web push to every `PushSubscription` of the user; subscriptions the push service reports gone (404/410) are deleted. Requests never wait on push services; a lost queue on restart only loses the alert, never the order. Screens refresh on `orderChanged` and keep a 60-second poll as a fallback. Owners get a chime and banner for new orders, and one reminder push after 10 minutes (`Order.ReminderSentAt`, sent by the expiry job).
- **Web push (M5):** VAPID with aes128gcm through Lib.Net.Http.WebPush (`WebPushSender`); keys in `Push:PublicKey` / `Push:PrivateKey` (generate with `dotnet run --project src/TowerHaat.Api -- generate-vapid-keys`; without them push is off and `/api/push/public-key` is 404). The payload is Angular's service worker format (`notification` with `data.onActionClick` to open the order). Push text carries no phone numbers. Subscriptions belong to the user (global), at most 10 devices each; signing out removes this device's subscription. On iPhone push needs the installed PWA (iOS 16.4+), so the PWA shows "Add to Home Screen" steps there.
- **App notifications (KBK, N4):** phones register their Expo push token (`POST /api/push/devices`, `AppDevice`, at most 10 per user, moved to whoever signs in on the phone, removed on sign-out); `NotificationWorker` sends each `UserNotification` through `ExpoPushSender` (Expo push service, which reaches FCM and APNs; optional `Push:Expo:AccessToken`) as well as web push, and deletes devices Expo reports `DeviceNotRegistered`. Notification links are app routes (`AppUrl` maps the web ones). The app keeps a SignalR connection on `/hubs/orders` while open, refreshes screens on `orderChanged`, shows a banner with a buzz for new orders, and follows notification taps. Residents whose delivery request is fulfilled get "{kitchen} now delivers to {society}".
- **Rate limits:** only `/api/auth/otp` and `/api/auth/verify` are limited per IP (30 a minute), because a whole society may share one public IP and refresh runs on every app load. The PWA ends a session only when refresh returns 401.
- **Entity ids:** generated in code, and every `Id` is configured `ValueGeneratedNever`, so EF inserts child rows added to a loaded parent (an order's history) instead of updating them.
- **Hosting (M6):** see `docs/deploy-monsterasp.md`. MonsterASP runs sites as 32-bit processes, so the app is published without a runtime identifier (any CPU, `dotnet` in `web.config`); a self-contained build uses `win-x86`. `publish.cmd` deploys the same way from a Windows PC. Deploys run from the manual GitHub Actions "Deploy" workflow (Linux build and tests, then Web Deploy from a Windows runner with AppOffline, never deleting `App_Data` or `appsettings.{Production,Staging}.json`, which hold photos, logs, backups and secrets and are never committed). `Database:MigrateOnStartup` applies migrations when the site starts. HTTPS redirection and HSTS in Production; security headers everywhere; hashed bundles cached a year, `index.html` and service worker files `no-cache` (`StaticFileCaching`). Serilog writes `App_Data/logs/app-*.log` (14 days) and `errors-*.log` (warnings and errors, 60 days, shown in Admin → Error log); expected `AppException`s are not logged as errors.
- **Backups (M6):** `DatabaseBackup` exports every table to `App_Data/backups/towerhaat-backup-*.zip` (JSON lines per table plus a manifest) daily: from a scheduled task (`POST /api/jobs/backup`) and from `BackupWorker` if none exists from the last 23 hours. Kept 14 days; the admin downloads them from Admin → Backups. A system export, so it reads every society without the query filter; only platform admins can list or download.
- **Account deletion (M6, DPDP):** `DELETE /api/me` removes the profile, sessions, push devices and OTPs and anonymises the user (`User.DeletedAt`, phone replaced so the number can sign up again). Orders keep their snapshots. Refused while the user owns a business or has open orders.
- **Pilot stats (M6):** Admin → Pilot stats shows orders per day by outcome, disputes and per-business numbers (an early A-05).
- **Design (food-first redesign):** the customer app reads like a food-delivery app: home with the delivery flat, search over kitchens and dish names, a pure veg filter, kitchens grouped "Order now" / "Opening later" / "More from your society" (listing-only types); kitchen page with photo header, facts (delivery, minimum, last order) and dish rows with ADD on the photo; floating cart bar; checkout cards with a sticky "Place order"; order tracker. `BusinessCard` carries `IsAcceptingOrders`, `MinOrderValue`, `DeliveryCharge`, `IsPureVeg` (every visible item veg) and `Dishes` (visible item names, at most 40) for this. Bottom tabs: Home, Orders, My kitchen (only when the resident has a business), Admin, Account; sign-out and legal links live on Account. Never show made-up signals (ratings, delivery times) the data does not have. Kitchens without photos get `KitchenArt` (a gradient from the name).
- **Payments (M4):** one `Payment` row per order, created with it. UPI: Pending → CustomerMarkedPaid (optional UTR) → Confirmed; the owner may confirm straight from Pending, or mark a claim Disputed (note shown to the customer), after which the customer can mark it paid again. COD: Pending → Collected, only once the order is out for delivery or delivered. Any payment that changed hands can be marked Refunded. The rules live on `Order` (`MarkPaidByCustomer`, `ConfirmUpiReceived`, `MarkCashCollected`, `DisputePayment`, `MarkRefunded`).
- **UPI details (M4):** sent only while `Order.IsUpiPayable` (accepted through delivered, and not yet paid), built from the business's current UPI ID. `UpiLink` makes a `upi://pay` link with ID, name, amount and "TowerHaat order #N", no `tr` (apps reject it for personal UPI IDs); the PWA shows it as a button, a QR code (`qrcode`, loaded on demand) and the UPI ID to copy.

## Conventions

- C# nullable enabled and warnings as errors (`Directory.Build.props`), package versions in `Directory.Packages.props`, file-scoped namespaces, async all the way, `CancellationToken` on public async APIs.
- Minimal APIs grouped per module (`MapGroup("/api/orders")`).
- Ids are `Guid.CreateVersion7()` (set in `Entity`). Stored times are UTC `DateTime` (SQLite cannot compare `DateTimeOffset`); `TimeProvider` gives the clock so tests can move it.
- Use cases live in Application services (`AuthService`, `MeService`, …) over `IAppDbContext`; endpoints stay thin. Expected failures throw `AppException(ErrorKind, message)`, which the API turns into problem details whose `detail` the PWA shows as is.
- Tests run against SQLite in memory (`TestDatabase`) so queries go through real SQL translation; keep the model provider-neutral so this keeps working.
- Every business rule gets a unit test. Tenancy and order rules must have tests before merge.
- Migrations live in `Infrastructure/Persistence/Migrations`; name them by feature (`AddOrders`). CI fails if the model changes without a migration.
- Angular: standalone components, signals, OnPush, lazy routes per area (`customer`, `owner`, `admin`), mobile-first SCSS. `web/src/styles.scss` is the design system (tokens, cards, buttons, pills, chips, options, menu rows, callouts, empty states); components keep only their own layout, within the 4 kB style budget. Plus Jakarta Sans is bundled (`@fontsource-variable`), icons are `app-icon` (inline SVG paths in `shared/icon.ts`), screens start with `app-page-header`. `ng build` writes into `src/TowerHaat.Api/wwwroot` (gitignored). Prettier formats `web/src`. Forms that use `(ngSubmit)` need `[formGroup]`, otherwise the browser submits and reloads the page.
- Times stored in UTC; display in Asia/Kolkata (`IndiaTime` on the server, business hours are compared in Indian time). Money is `decimal(10,2)` rupees.
- Reference requirement IDs in commit messages and PR titles (e.g. `M3: order creation (C-06)`).

## Milestones

M0 Foundation → M1 Login and residents → M2 Businesses and catalog → M3 Ordering → M4 Payments → M5 Live alerts → M6 Pilot launch → M7 Full MVP. Work milestone by milestone; finish tests before moving on.
