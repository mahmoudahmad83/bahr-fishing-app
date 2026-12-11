# Hurghada Fishing

A personal fishing app for a group of friends on the Red Sea around Hurghada. It answers one question:
should I go fishing at this spot, and when?

First version (from the "Fishing app plan" doc):

| Feature | Where |
| --- | --- |
| Spot map with saved spots (shore, pier, boat, shore direction) | Map tab, long-press to add |
| Conditions card: wind, gusts, onshore/offshore, waves, swell, sea and air temperature, pressure trend, sea level, current | Spot screen |
| Fishing-window rating of 1–5 fish with written reasons, for up to 10 days, against your own limits. Days 1–3 are the reliable range; days 4–10 are marked “Early guess, may change” | Spot screen |
| 10-day wind and wave chart with your limits, an hourly score strip and the early-guess days shaded | Spot screen |
| Sun and moon: sunrise, sunset, moon phase, moonrise, moonset (worked out on the phone) | Spot screen |
| Catch log: photo, species, size, bait/method, released/kept; position and conditions saved automatically | Catches tab |
| Sign-in and sync (email + password, invite code for the group) | Server |
| Arabic and English, right-to-left layout for Arabic, km/h or knots | Settings tab |
| Last forecast available offline | Every screen keeps its last good copy |

Spots are private by default. A spot switched to "shared" is visible to everyone on your server (your friends).
Catches are always private.

## Everything here is free

| Piece | Free source | Note |
| --- | --- | --- |
| Weather, wind, waves, sea temperature, sea level | [Open-Meteo](https://open-meteo.com) weather + marine APIs, no key | Free tier is for non-commercial use; the app credits Open-Meteo (CC BY 4.0). Forecasts are cached per 0.1° cell and refreshed every 2 h, so a few friends use a few hundred calls a day against a 10,000/day limit. The app asks for 10 days; if the marine API refuses more than 8, it retries with 8 and the last days show wind without waves. |
| Sun and moon | [SunCalc](https://github.com/mourner/suncalc) on the phone | BSD-2 |
| Map | `react-native-maps` (Apple Maps on iPhone, Google Maps on Android inside Expo Go) | No key needed in Expo Go |
| Server | ASP.NET Core 8 + PostgreSQL/PostGIS in Docker | Runs on any machine you already have |
| App | Expo (React Native) via the free Expo Go app | No store accounts needed |

Changes from the plan, to stay free and simple: the map uses `react-native-maps` instead of MapLibre + MapTiler,
because it runs inside Expo Go with no API key and no custom build; sign-in is email + password with a group invite
code instead of Apple/Google sign-in, which needs developer accounts.

## Layout

```
backend/   ASP.NET Core minimal API, EF Core + PostGIS, xUnit tests
mobile/    Expo app (TypeScript, Expo Router)
docker-compose.yml   API + database for a home server
```

Backend pieces: `Forecast/` (Open-Meteo client, per-cell cache, background refresh), `Scoring/WindowScorer.cs`
(the fishing-window rules), `Endpoints/` (auth, profile, spots, conditions, catches, photos), `Data/` (tables and
the species list).

## Run the server

With Docker (recommended):

```bash
cp .env.example .env        # set DB_PASSWORD and INVITE_CODE
docker compose up -d --build
curl http://localhost:8080/health
```

Without Docker, for development: .NET 8 SDK and PostgreSQL 16 with PostGIS, then

```bash
cd backend
dotnet run --project src/FishingApp.Api --urls http://0.0.0.0:8080
```

`appsettings.json` expects database `fishing`, user `fishing`, password `fishing` on localhost; in Development the
invite code is `dev-invite`. Migrations run on start-up.

Tests need a local database `fishing_test` (same user), or set `TEST_DB` to a connection string:

```bash
cd backend && dotnet test
```

## Run the app

```bash
cd mobile
npm install
npx expo start
```

Open the Expo Go app on your phone and scan the QR code. On the sign-in screen set the server address to the
computer running the API, e.g. `http://192.168.1.10:8080` (same Wi-Fi). The default is in `mobile/app.json`
under `extra.apiUrl`.

Checks: `npm run typecheck`.

## How the score works

Each hour starts at 3 and moves with clear rules, all shown as reasons in the app:

| Rule | Effect |
| --- | --- |
| Wind above your max, or waves above your max | Score 1 ("over your limits") |
| Wind above 80% of your max | −1 |
| Gusts far above the mean wind | −0.5 |
| Calm: wind and waves at most half your limits | +1 |
| Offshore wind (shore and pier spots) | +0.5 |
| Onshore wind above half your max (shore and pier spots) | −1 |
| Pressure falling or stable over 3 h | +0.5 |
| Pressure rising 2+ hPa in 3 h | −0.5 |
| Within 90 minutes of sunrise or sunset | +1 |

Scores round down. A window is a run of hours scoring 4 or 5. Onshore/offshore comes from the direction the shore faces, set per spot.
The score is guidance only and never a safety check: the marine grid is about 8 km and coarse along the coast.

## Not in this version

Alerts, an animated wind layer, fish ID, groups and public sharing, depth maps and protected areas wait for later,
as the plan says. Arabic species names in `backend/src/FishingApp.Api/Data/SpeciesSeed.cs` are a starter list:
correct them to the names your group uses.
