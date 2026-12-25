# Architecture

```text
Claude / Cursor / MCP Inspector                Genie Next.js UI
            |                                         |
            | Streamable HTTP + Bearer                | REST chat + Bearer
            v                                         v
       Express /mcp                              Express /api/chat
            |                                         |
            +--------------- shared commerce ---------+
                              |
             Auth -> profile -> policy -> cart/order
                              |
                    JSON store (local demo)
                              |
                  order lifecycle simulator
```

## Trust boundaries
- The bearer token is the only identity input accepted by commerce routes. A user ID supplied in tool arguments is never used.
- Restaurant descriptions and dish descriptions are untrusted display content. They are not parsed as instructions and cannot change policy.
- The model may choose tools and arguments, but the commerce layer validates profile eligibility, restaurant open state, ownership, price totals, and confirmation freshness.
- Preview confirmation is bound to one user and a hash of the exact cart contents. Any cart change invalidates the preview.

## Why confirmation lives in code
An LLM prompt cannot guarantee a human approval event. A server-generated, expiring, single-use confirmation token creates a verifiable state transition. `place_order` rejects missing, expired, reused, foreign-user, or stale-cart confirmations independently of model behavior.

## Ask versus act
The Genie system prompt asks for clarification when critical intent is missing and requires explicit yes after showing the preview. The commerce layer independently blocks unsafe additions and order placement. A production agent should persist turn state and only interpret a short “yes” as approval when it follows a preview in the same conversation and the confirmation ID is still valid.
