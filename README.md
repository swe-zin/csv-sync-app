# CSV Sync

A small full-stack app that lets two browsers upload, browse, search and resolve conflicts on the same CSV dataset in real time.

## Stack

- React 18 + TypeScript (Vite), served via nginx
- Node 20 + TypeScript + Express
- MySQL 8
- Socket.IO for the live updates

## Run it

```
docker compose up --build -d
```

Then:

- Frontend: http://localhost:3000
- Backend health: http://localhost:4000/api/health
- MySQL is on host port 3307 (mapped from container 3306)

To stop and wipe the DB volume:

```
docker compose down -v
```

## Realtime walkthrough

Open the app in two browsers. I usually use one normal and one incognito so they get different session IDs.

Upload `data.csv` in one of them. The table fills in on the other side within a second or two.

Now go edit `data.csv` in Excel or any text editor, change a few names and bodies, and upload again from one window. That window gets a conflict picker showing what changed. The other window just gets a little toast saying who's resolving it, and waits. Pick a side and both windows catch up.

If you end up with a bunch of conflicts at once, there's a "Keep all existing / Use all incoming" bar at the top so you don't have to click through every one.

## Run the tests

```
cd backend  && npm test    # Jest, 36 tests
cd frontend && npm test    # Vitest, 44 tests
```

## A few notes on the design

- `id` is the conflict key. `postId` is just the parent post FK.
- No login. Each browser gets a sticky session ID in localStorage; the conflicts table stores it as `ownerName` so only the uploader sees the picker.
- The diff view is read-only. Two buttons (Keep / Use), plus a bulk version. Per-field merge was in v1 and got cut.
- Bulk resolve goes through one endpoint, so it's one HTTP call and one socket broadcast no matter how many conflicts.
- CSV parser strips a leading UTF-8 BOM. Excel saves files with one and it broke my first version.

## API summary

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness |
| POST | `/api/upload` | Multipart CSV upload (`file`, `uploader`) |
| GET | `/api/records?page&pageSize&search` | Paginated, searchable list |
| DELETE | `/api/records` | Wipe all records and conflicts |
| GET | `/api/conflicts?owner=` | List open conflicts (filtered to this owner) |
| POST | `/api/conflicts/:id/resolve` | Body: `{ choice: 'old'\|'new', resolvedBy }` |
| POST | `/api/conflicts/resolve-bulk` | Body: `{ ids, choice, resolvedBy }` |

Socket.IO events: `records:changed`, `conflicts:new`, `conflicts:resolved`, `conflicts:bulk-resolved`.

## Things I'd do next

- Integration tests against a real MySQL (testcontainers) instead of mocking the pool.
- Reconnection UI when the websocket drops.
- Stream-parse very large CSVs instead of buffering them in memory.
