# KBK – Khana Banao Kamao

Ghar ka khana, aapki society mein: an Android and iPhone app where residents of apartment societies order home-cooked food from kitchens that deliver to their society, and home cooks sell. Starting with Ace Divino, Noida. (The code still uses its first name, TowerHaat, inside.)

## Stack

API: ASP.NET Core (.NET 10) · EF Core · SQL Server · SignalR. App: Expo (React Native, TypeScript) for Android and iPhone, with Expo push notifications. Plan: [docs/kbk-mobile-plan.md](docs/kbk-mobile-plan.md).

See `CLAUDE.md` for architecture, rules and milestones.

## Prerequisites

- .NET SDK 10.0.100 or later (`global.json` pins the major version)
- Node.js 24 LTS, for the app in `mobile/`
- SQL Server: LocalDB on Windows (installed with Visual Studio), or Docker anywhere else

## Deploying and the pilot

- [docs/deploy-monsterasp.md](docs/deploy-monsterasp.md): one-time MonsterASP setup and the Deploy workflow (API)
- [docs/kbk-app.md](docs/kbk-app.md): building the app, test installs, notifications, Play Store and App Store
- [docs/pilot-checklist.md](docs/pilot-checklist.md): before launch, the three-phone bug bash, running the pilot
- [docs/kitchen-onboarding.md](docs/kitchen-onboarding.md): a short guide for kitchen owners (Hinglish)

## Production settings

Set these per environment (MonsterASP app settings or environment variables), never in committed files:

- `ConnectionStrings__Default`
- `Jwt__SigningKey`: random, at least 32 characters
- `Auth__Otp__HashKey`: random, at least 32 characters
- `Auth__AdminPhones__0`: your number
- `Jobs__Key`: random, at least 32 characters. Create a MonsterASP scheduled task that every 5 minutes sends `POST https://towerhaat.com/api/jobs/expire-orders` with the header `X-Job-Key: <the key>`; it expires orders nobody accepted within 30 minutes and wakes the site if IIS unloaded it.
- `Push__Expo__AccessToken`: optional, only if "enhanced push security" is on in the Expo project.
- `Storage__RootPath`: optional; folder for uploaded photos (default `App_Data/uploads` under the site). Include it in backups.

## Local setup

```bash
dotnet tool restore                 # installs dotnet-ef
cd mobile && npm ci && cd ..
```

### Database

**Windows with LocalDB:** nothing to configure. `appsettings.Development.json` points at `(localdb)\MSSQLLocalDB`.

**Docker (macOS, Linux, or Windows without LocalDB):**

```bash
docker compose up -d
dotnet user-secrets set "ConnectionStrings:Default" \
  "Server=localhost,1433;Database=TowerHaat;User Id=sa;Password=Dev_Passw0rd!;TrustServerCertificate=True" \
  --project src/TowerHaat.Api
```

Then create or update the schema:

```bash
dotnet ef database update --project src/TowerHaat.Infrastructure --startup-project src/TowerHaat.Api
```

`dotnet ef` uses the `ConnectionStrings__Default` environment variable when set, otherwise LocalDB.

## Signing in locally

SMS is not connected yet. In Development the login screen shows the code after "Get code" (it is also in the API log).

To make yourself a platform admin (society, tower and flat lists), add your number and sign in again:

```bash
dotnet user-secrets set "Auth:AdminPhones:0" "98765 43210" --project src/TowerHaat.Api
```

Then open the Admin tab in the app: upload Ace Divino's flat list under Societies (`Tower,Flat` per line), and approve kitchens under Approvals.

## Run

```bash
dotnet run --project src/TowerHaat.Api        # API on http://localhost:5080
cd mobile && npm start                        # Expo; open on a phone with a development build
```

For a phone on the same Wi-Fi, start the app with `EXPO_PUBLIC_API_URL=http://<your PC's IP>:5080`. See [docs/kbk-app.md](docs/kbk-app.md) for test builds.

## Test

```bash
dotnet test                                   # xUnit: tenancy, auth, ordering, delivery areas, API (SQLite in memory)
cd mobile && npm run typecheck && npx expo lint && npm test
```

CI (`.github/workflows/ci.yml`) runs both on every push, bundles the app for Android and iOS, checks the public pages match the legal text, and fails if the EF model has changes without a migration.

## Adding a migration

```bash
dotnet ef migrations add <FeatureName> --project src/TowerHaat.Infrastructure --startup-project src/TowerHaat.Api --output-dir Persistence/Migrations
```

## Layout

```
src/TowerHaat.Domain          entities and domain rules (no EF, no ASP.NET)
src/TowerHaat.Application     use cases (Auth, Residents, Societies), DTOs, interfaces
src/TowerHaat.Infrastructure  AppDbContext, tenancy filter, migrations, SMS sender
src/TowerHaat.Api             minimal API endpoints, SignalR hub; wwwroot holds the public home, privacy and terms pages
tests/TowerHaat.Tests         xUnit
mobile/                       KBK app (Expo Router screens in src/app, UI kit in src/ui)
```
