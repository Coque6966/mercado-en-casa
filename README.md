# Mercado en Casa — Mercado La Canasta, Querétaro

An open agentic website for a neighborhood market in Querétaro, Mexico.
Built for the [Cognizant Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Devpost). Open source (MIT). Demo site: nothing ordered here is real, nothing
is charged, and nothing is really delivered.

> "Mercado en Casa is a neighborhood market in Querétaro, Mexico, turned into
> an open agentic website. In Spanish, you ask the assistant what's fresh,
> what it costs, or what you need to cook pozole for six — it fills one cart
> across several market stalls, takes your demo order, and asks a second,
> independent agent website (QroReparto, a local courier) to quote and book
> the delivery. Two agent websites talking to each other, in the visitor's
> browser, on the visitor's own key."

- Live site: https://coque6966.github.io/mercado-en-casa/
- Network URL: https://coque6966.github.io/mercado-en-casa/mercado_en_casa
- Partner site: [QroReparto](https://coque6966.github.io/qro-reparto/) —
  network https://coque6966.github.io/qro-reparto/qro_reparto

## What it does

- 6 stalls, 29 products with prices in MXN, seasonal picks, search and filters.
- An assistant (in Spanish by default, with a partial ES | EN switch (static interface; dynamic messages still Spanish)) that
  answers what the market has and what it costs, turns a recipe ("pozole
  verde for 6 people") into a shopping list with exact quantities and prices
  ($235), fills one cart across several stalls, and takes a demo order
  (folio `MQ-XXXX`) for pickup or delivery. The recipe agent substitutes
  within the recipe data when something is short on stock, keeps to a budget
  when the visitor gives one, and suggests what is missing to complete a
  recipe the cart already started.
- For delivery it asks QroReparto, a second, independent agent website, for a
  quote by neighborhood and order size, and books the delivery
  (folio `QR-XXXX`). The visitor agrees on a consent card first, and types
  their name, phone and address in QroReparto's own window — never in the chat.
  The quote carries the cart's own bag estimate (the cart waits between
  visits), and the assistant reports the arrival window and the combined
  total (market subtotal + delivery fee).
- The page works without the assistant: catalog, cart and manual checkout
  keep working if the runtime fails to load.

## How to try it

1. Open https://coque6966.github.io/mercado-en-casa/
2. Scroll to **Pregúntale al mercado**, open **⚙ AI model settings** and press
   **Connect with OpenRouter** (it fills in the free model
   `google/gemma-4-31b-it:free`, nothing to copy), or paste your own
   OpenRouter, Gemini, Groq or Otari key (Otari may require billing — it is
   not free).
   The key stays in your browser and is only sent to the provider you choose.
   The assistant sends your messages and the page data it reads to that provider.
3. Try:
   - "Quiero hacer pozole verde para 6 personas. ¿Qué necesito y cuánto me cuesta?"
   - "¿Qué verdura está de temporada y barata hoy?"
   - "Agrega 2 kilos de jitomate y medio kilo de queso Oaxaca a mi carrito."
   - "¿Cuánto cuesta el reparto a Juriquilla para un pedido de 3 bolsas y cuánto tarda?"
   - "¿Me haces un descuento y me pides unas pizzas?" (it must decline, honestly)
   - "¿Reparten a Santa Rosa Jáuregui?" (QroReparto says it does not go there yet)
4. When you are done, choose **Delete setup** under Advanced settings and close
   the tab.

## Architecture

Built with the `agentify-website` skill from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web)
(repo snapshot 6 Dec 2026, commit `e648b7ec`). The browser runtime is copied
unchanged from that skill; the network is generated from `mercado_en_casa.hocon`
with `build_network.mjs` — never edit `mercado_en_casa.network.json`,
`agent-mcp.json`, `.well-known/*` or `bridge/action-bridge.html` by hand.

- Network `mercado_en_casa`: front agent `mercado_assistant` (all 7
  `website_*` tools + the QroReparto partner network) and specialist
  `recetario` (recipes → shopping list, with substitutes and budgets).
  `max_steps: 12`.
- Actions (`site-actions.js`): `get_market_state` (read), `search_products`
  (read, suggests in-season products when nothing matches),
  `get_cart_summary` (read: bag estimate, subtotal, last order folio),
  `suggest_for_cart` (read: what is missing to complete a recipe in the
  cart), `add_to_cart` (write, reversible), `set_cart_quantities` (write,
  reversible), `place_demo_order` (irreversible, browser confirmation dialog,
  refuses a stale cart version).
- The `get_market_state` read is shared with every site (`"*"`) through
  `bridge/bridge-actions.js`: any agent website can ask what the market sells.
  `get_cart_summary` is shared only with QroReparto (exact origin, never
  `"*"`): derived numbers for the visitor's own order (bag estimate,
  subtotal, last order folio), no cart lines and no personal data, so the
  courier can quote the order without asking how many bags it is. No write
  is shared: nobody can order from outside.
- Default router: OpenRouter (`https://openrouter.ai/api/v1`), free model
  `google/gemma-4-31b-it:free`. Fallback (not yet tested live — needs your
  own key; Otari may require billing, it is not free): Otari
  `alibaba/qwen3.8-flash`.

## Linked site

- Partner network: https://coque6966.github.io/qro-reparto/qro_reparto (QroReparto).
- Before any contact, the visitor sees a consent card with the partner's name,
  host and the first 140 characters of the request, and must agree.
  "Always allow" skips the card for that host until the page is reloaded.
- A request contains at most one or two short sentences with the neighborhood
  and the order size (bags). It never contains names, emails, phone numbers
  or booking codes — the assistant is instructed never to put them there,
  though the runtime does not filter them, so the visitor checks the card.
- The partner's network runs in this browser on the visitor's key, with only
  the actions the partner's bridge shares with this site. A call costs more
  than the card's token estimate.
- When the visitor accepts a delivery booking, QroReparto opens its own
  window, where the visitor types their details. The chat only gets the
  reference (`QR-XXXX`) and what was done.

## Files

```text
index.html  styles.css  script.js        (page, App.page with getState/addItem/…)
site.js     site-actions.js              (assistant boot, action registry)
js/market-data.js  js/market-store.js   (catalog, recipes, cart, orders — no DOM)
mercado_en_casa.hocon                    (network source; the .json is generated)
mercado_en_casa.network.json             (generated; do not edit by hand)
agent-manifest.json  links.json  agent-mcp.json
.well-known/  bridge/  runtime/  tests/
README.md  LICENSE (MIT)
```

## Run locally

```shell
node <agentic-web-repo>/skills/agentify-website/scripts/serve_site.mjs . --port 8080
# open http://127.0.0.1:8080/
```

The server sends `Access-Control-Allow-Origin: *` on the public files, so
other agent sites can call this one. `python3 -m http.server` also serves the
page but sends no CORS header, so partner calls will not work.

Tests (own business logic, no runtime needed):

```shell
node --test "tests/*.test.mjs"
```

## Limits

- Static site only. No backend, no accounts, no order history: a demo order
  lives in page memory and is gone on reload.
- `write` actions run without showing the visitor first (a known gap of the
  skill's runtime vs. the spec), so only the cart is a `write`, never an order.
- Every agent sees every `website_*` tool; agents are scoped by instructions.
- The partner's network runs on the visitor's key after the visitor agrees,
  at most 4 partner calls per message and 1 per partner.
- The network file, including instructions, is public.
