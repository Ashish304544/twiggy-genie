# Twiggy Genie — MCP food ordering starter

A TypeScript reference implementation with a commerce API, authenticated Streamable HTTP MCP endpoint, and a small Genie chat UI. The commerce functions are shared by the REST API, MCP tools and Genie tool-calling route.

> **Dataset:** The official Twiggy Genie v1 dataset is included under `./dataset/twiggy_genie_v1/` (120 restaurants, 3,000 dishes, 40 intents). `src/seed.ts` maps the exact supplied fields, including `veg_type`, `jain_friendly`, `lat/lng`, `is_open`, and semicolon/list allergens. IDs are preserved.

## Stack
- Node 20+, TypeScript, Express
- Official MCP TypeScript SDK (`@modelcontextprotocol/sdk`), Streamable HTTP
- JSON-file store for local assessment/demo. Replace with Postgres before production.
- OpenAI tool calling for Genie (optional; API/MCP can run without an LLM key)
- Next.js UI in `web/`

## Run locally

```bash
npm install
cp .env.example .env
# Official dataset is already included
npm run seed
npm run dev
```

API/MCP: `http://localhost:8000`; UI in another terminal:

```bash
cd web && npm install
# set NEXT_PUBLIC_API_URL=http://localhost:8000 if needed
npm run dev
```

Set `OPENAI_API_KEY` in `.env` to enable `/api/chat`. `OPENAI_MODEL` defaults to `gpt-4.1-mini`.

## Test token

The required evaluator endpoint creates a fresh isolated user for every call:

```bash
curl -X POST http://localhost:8000/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Response: `{"token":"..."}`. Pass it as `Authorization: Bearer <token>` to REST endpoints or MCP.

## MCP client configuration

Endpoint: `http://localhost:8000/mcp` (Streamable HTTP). Include `Authorization: Bearer <token>` in the MCP client's custom headers. For MCP Inspector, choose Streamable HTTP, enter the endpoint, and add the bearer header. Tool names and inputs:

| Tool | Inputs |
|---|---|
| `search_restaurants` | `city?`, `cuisine?`, `veg?`, `maxPrice?`, `minRating?`, `maxEta?` |
| `get_menu` | `restaurant_id` |
| `add_to_cart` | `dish_id`, `quantity` |
| `view_cart` | none |
| `preview_order` | none; returns a short-lived, single-use `confirmationId` |
| `place_order` | `confirmation_id` from the preview |
| `track_order` | `order_id` |
| `cancel_order` | `order_id` |

## Safety and ordering invariants

- User identity is resolved from the bearer token on every request. Carts and orders are keyed by user ID.
- Diet and allergen checks are enforced inside `addToCart` and rechecked at order placement; the LLM is not the security boundary.
- Closed restaurants cannot accept cart additions or orders.
- `previewOrder` snapshots the cart hash and creates a five-minute confirmation ID. `placeOrder` verifies owner, expiry, unused status and unchanged cart, then consumes the ID atomically within the store mutation.
- Genie instructions explicitly treat restaurant/menu descriptions as untrusted. The agent receives tool results as data, not policy.
- The current implementation blocks totals above ₹2,000. For the assessment's “ask again” flow, implement a second explicit high-value confirmation path rather than weakening the ₹2,000 guard.

## Order simulator

The local simulator advances active orders every 20 seconds through `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`. It is intentionally simple and deterministic for a demo.

## Evals

Run `npm run eval` after seeding. The harness reads the official `intents.json` and exercises profile-based restaurant search, menu eligibility, cart guardrails, preview/place confirmation and confirmation replay protection for all 40 intents. It reports task success, observed backend constraint violations, average tool calls and latency. `costUsd` is null because this deterministic backend harness does not call an LLM; do not present it as a full Genie natural-language evaluation. Run a separate instrumented LLM eval before claiming model cost or end-to-end agent success.

## Known gaps before a scored submission

1. Dataset is included and mapped; verify `npm run seed` reports exactly 120 restaurants and 3,000 dishes.
2. Replace JSON storage with Postgres transactions and add password-based login/session management. The demo signup and evaluator token endpoint are intentionally lightweight; the assignment's production-grade sign-up/login requirement needs real credentials and password hashing.
3. Add streaming chat/tool trace (SSE), persistent conversation state for multi-turn edits, and live order updates.
4. The current safe behavior blocks carts above ₹2,000. Add a distinct high-value re-confirmation state if the evaluator expects a second confirmation rather than a refusal.
5. Add integration tests with MCP Inspector/Claude Desktop and use the exact 40-intent dataset for evals.
6. Add deployment secrets, HTTPS, rate limiting, audit logs, and per-user database isolation before public deployment.

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md).

## Deploy

### Backend on Render

1. Push this repository to GitHub (the official `dataset/twiggy_genie_v1/` files are included).
2. In Render, choose **New → Blueprint**, connect the repository, and approve `render.yaml`.
3. Add `OPENAI_API_KEY` in the Render service environment. The blueprint uses a persistent disk at `/var/data` so the JSON database survives restarts.
4. After deploy, verify `https://YOUR-API.onrender.com/health` returns `ok: true`, `restaurants: 120`, and `dishes: 3000`. The MCP endpoint is `https://YOUR-API.onrender.com/mcp`.

### Frontend on Vercel

1. Import the same GitHub repository in Vercel.
2. Set **Root Directory** to `web`.
3. Add environment variable `NEXT_PUBLIC_API_URL=https://YOUR-API.onrender.com` (no trailing slash).
4. Deploy. Open the Vercel URL and create a profile.

For local frontend development, create `web/.env.local` from `web/.env.example` and keep `NEXT_PUBLIC_API_URL=http://localhost:8000`. Never commit `.env`, `.env.local`, or API keys.

The Render blueprint uses a paid Starter service and persistent disk. A free/ephemeral instance may sleep or lose local JSON data; use managed PostgreSQL for a production deployment.
