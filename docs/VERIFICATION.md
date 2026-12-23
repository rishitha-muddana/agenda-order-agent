# Verification record

Checked on December 22, 2026 from a clean `npm ci`, using Node 22.24.0 on Linux and installed Google Chrome. Lint, strict TypeScript and the production build passed.

| Suite | Passed | Scope |
| --- | ---: | --- |
| Messages, engine and server | 37 | Sixteen ways to phrase an order, option costs, the full order lifecycle, counter-offers, spending limits, all three mishaps, double payment, customer isolation, expiry, replay from any point, 1,600 random actions against stock and oven limits, simultaneous polling, branches, and model output that is wrong or missing |
| PostgreSQL | 1 | A temporary local database: simultaneous polling, four taps on Pay, rewind and kept history |
| Browser | 10 | Order to final payment, repair with approval, rewind, the spending limit, phone and laptop together, private data kept off the phone, and layout at 320, 390, 768, 1024 and 1440 pixels |
| **Total** | **48** | **No failures** |

Automated accessibility checks (axe) ran on the main screen, the approval state, the customer’s phone view and the method page, with no violations. That does not establish full accessibility conformance.

## Not checked

- A hosted deployment, or a hosted database.
- Reading messages with a live model. Tests use stand-in responses.
- Speaking an order. The button uses the browser’s own speech recognition, where it exists.
- Physical phones, Safari and Firefox.
