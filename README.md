# Hotel Offer Orchestrator

A small backend service that pulls hotel offers from two mock suppliers, works out the best price for each hotel, and lets you filter the result by price range. The comparison is orchestrated with **Temporal**, the de-duplicated list is stored in **Redis**, and the price filtering is done by Redis itself.

**Stack:** Node.js 20, TypeScript, Express 5, Temporal, Redis, Docker Compose

---

## What it does

You ask for hotels in a city. The service asks Supplier A and Supplier B for their lists **at the same time**, matches hotels by name, and keeps whichever offer is cheaper. Hotels that only one supplier has are kept as they are. The final list comes back sorted by price.

Example for `city=delhi`:

 for hotel Holtin - supplier A has 6000 price and supplier B has 5340 , result should be Suplier B=5340
---

## How it is put together

```
Client
  │
  ▼
Express API ── controller (validates input)
  │             └─ service (decides what to do)
  │                  ├─ Temporal gateway ──► Temporal server
  │                  └─ repository ────────► Redis
  │
  └─ also hosts the two mock suppliers: /supplierA/hotels, /supplierB/hotels

Worker (separate container, same image)
  hotelOffersWorkflow
    ├─ fetchSupplierOffers(A) ─┐  run in parallel,
    ├─ fetchSupplierOffers(B) ─┘  each retried up to 3 times
    ├─ pick best offer per hotel name
    └─ save the list in Redis
```

I followed a controller → service → repository pattern:


### What you need

- Docker Desktop (Compose v2)
- Node.js 20+ only if you want to run things outside Docker
- Postman for the API collection

### Option 1: everything in Docker (easiest)

```bash
git clone <your-repo-url>
cd hotel-offer-orchestrator
docker compose up --build
```

The very first build is slow. On my machine `npm ci` ran twice (build stage and runtime stage) and the whole build took about **7 minutes**. After that, rebuilds are quick because of layer caching.

Once the containers are up, **give it 15 to 30 seconds**. Temporal takes a while to initialise its database, and the `api` and `worker` containers will restart once or twice until it is ready. That is expected (they have `restart: unless-stopped`).

Start order, for reference:

1. postgres (Temporal's database)
2. temporal, temporal-ui, redis
3. api (also serves the mock suppliers)
4. worker (started last because it calls the suppliers through the API)

Check that everything is healthy:

```bash
curl http://localhost:3000/health
```

You should see `"status": "ok"`.


API - http://localhost:3000 
Temporal UI (see workflow runs) - http://localhost:8080 
Redis (from your machine) - localhost:**6380** 



### Option 2: run the app locally, infrastructure in Docker

Useful while developing, since you get fast restarts.

```bash
# infrastructure only
docker compose up -d postgres temporal temporal-ui redis

cp .env.example .env        # then set REDIS_URL=redis://localhost:6380
npm install

npm run dev:worker          # terminal 1
npm run dev:api             # terminal 2



Inside Docker Compose, `REDIS_URL` is `redis://redis:6379`. The containers talk to each other on Docker's internal network, so the `6380` host port only matters when *you* connect from your machine.



**How a request is handled**

1. Both variants start the Temporal workflow. It calls both suppliers in parallel, de-duplicates by name, and saves the list in Redis.
2. If you passed `minPrice` and/or `maxPrice`, the service then asks Redis for that range (`ZRANGEBYSCORE`). The filtering happens inside Redis, not in Node.
3. If one supplier fails after its retries, you still get a `200` with the other supplier's data and an `X-Degraded-Suppliers: Supplier B` header.


## Design decisions

- **Matching hotels:** by name after trimming, lower-casing and collapsing spaces, so `lemon tree` and `Lemon Tree` are the same hotel.
- **Ties:** the brief doesn't say what to do when both suppliers have the same price. I chose the higher commission, then the first one seen (Supplier A). The rule is one small function in `src/domain/offerSelector.ts` if you want it changed.
- **Partial failure:** a single supplier being down shouldn't take the whole endpoint down, so the workflow keeps going with whatever it got and flags the response. Only when both fail does the request fail.
- **Retries:** network errors, timeouts, 5xx and 429 are retried (3 attempts, 0.5 s growing to 5 s). 4xx responses and malformed payloads are not, since retrying won't fix them.
- **Redis layout:** per city, a sorted set (score = price) for range queries plus a hash holding the offer JSON. They are replaced together in one `MULTI/EXEC`, so a reader never sees a half-written list.
- **Short TTL for partial data:** a list built from one supplier expires after 30 s instead of 5 minutes, so incomplete data doesn't linger.
- **Workflow code stays deterministic:** it only imports pure functions. Every HTTP and Redis call lives in an activity.
- **Input safety:** the city is checked against a strict pattern (it ends up inside a Redis key name), the body size is limited, and `helmet` is on.

---

## Problems I ran into (and how I fixed them)

These are the real issues from setting this up on Windows with Docker Desktop. If you hit them too, here is what worked.

### 1. `failed to resolve reference "docker.io/temporalio/ui:2.31.2" ... timeout awaiting response headers`

Docker couldn't reach Docker Hub. It wasn't a problem with the project: one image pull timed out, and Compose cancelled the other pulls ("Interrupted") because of it.

What helped:

- Pull the images one at a time so one slow download doesn't cancel the rest, then run compose again:
  ```powershell
  docker pull postgres:16-alpine
  docker pull temporalio/auto-setup:1.25.2
  docker pull temporalio/ui:2.31.2
  docker pull redis:7-alpine
  docker compose up --build
  ```
- Set a public DNS in Docker Desktop (see the next point).
- Turn off any VPN or proxy, or try another network such as a phone hotspot.

### 2. Docker Desktop refused my `daemon.json` edit

I pasted the DNS snippet as a second object inside the existing JSON, which makes it invalid. It has to be **one** object with a comma between properties:

```json
{
  "builder": {
    "gc": {
      "defaultKeepStorage": "20GB",
      "enabled": true
    }
  },
  "experimental": false,
  "dns": ["8.8.8.8", "1.1.1.1"]
}
```



The fix is to publish this project's Redis on a different host port. That is why `docker-compose.yml` maps `6380:6379`. The app containers still use `redis:6379` internally, so nothing else changes. If another port conflicts (3000, 7233, 8080), change only the **left-hand** number, e.g. `"8081:8080"`.






---



## Project layout

```
src/
  config/            env parsing (zod) and logger (pino)
  common/            error classes, error-handling middleware
  domain/            types and pure functions (best-offer selection)
  infra/             Redis client
  modules/
    hotels/          controller, service, repository, validation
    suppliers/       mock supplier endpoints + HTTP client used by activities
    health/          /health endpoint
  temporal/
    workflows/       hotelOffersWorkflow
    activities/      fetchSupplierOffers, cacheHotelOffers
    hotelWorkflow.gateway.ts
  app.ts             Express app setup
  server.ts          API entry point
  worker.ts          Temporal worker entry point
postman/             Postman collection
Dockerfile
docker-compose.yml


i have faced issue while setting up temporal but at the end im not setup all things and called mock api successfully.
