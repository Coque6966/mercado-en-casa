// Registra las operaciones de Mercado en Casa con el runtime del asistente.
// agent-manifest.json carga este módulo con "actions.module". Solo los nombres
// de "actions.agentTools" se vuelven herramientas website_<nombre>.
//
// Cada acción envuelve un método de App.store, el mismo que usan los botones
// de la página, así que el asistente y la página siguen las mismas reglas.
// Las operaciones devuelven {ok: false, reason, field} cuando se niegan, sin
// cambiar nada, y solo lanzan errores ante fallos inesperados.
// Se importa script.js por la misma URL que usa index.html, para no crear una
// segunda copia del estado.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.searchProductsAction());
    actions.register(SiteActions.cartSummaryAction());
    actions.register(SiteActions.suggestForCartAction());
    actions.register(SiteActions.addToCartAction());
    actions.register(SiteActions.setCartQuantitiesAction());
    actions.register(SiteActions.placeDemoOrderAction());
  }

  static readStateAction() {
    return {
      name: "get_market_state",
      description: "Read the market today: date and time, the stalls and the full catalog (id, name, stall, unit, price in MXN, stock, in season), the recipes, opening hours, the QroReparto partner link, the cart with its version, and the latest demo order in this tab. Also returns the interface language (es or en): answer in that language. Call it before answering about the market or the cart, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.readState,
    };
  }

  static readState() {
    return App.store.getState(App.page ? App.page.idioma : "es");
  }

  static searchProductsAction() {
    return {
      name: "search_products",
      description: "Search the catalog by text or category, such as 'jitomate', 'verdura', 'sin gluten', or only in-season products. Returns matches with price and stock. When nothing matches, it returns up to 3 in-season suggestions instead of an empty answer, so offer one of those. Changes nothing. Call it to answer what the market has, what is cheap, or what fits a craving or restriction.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          texto: { type: "string", maxLength: 80, description: "Text to look for in names, descriptions, stalls and labels." },
          categoria: { type: "string", enum: ["verduras", "carnes", "tortillas", "polleria", "flores", "abarrotes"], description: "Stall category to filter by." },
          temporada: { type: "boolean", description: "True to return only in-season products." },
        },
      },
      execute: SiteActions.searchProducts,
    };
  }

  static searchProducts(args) {
    return App.store.searchProducts(args);
  }

  // Resumen compacto del carrito para el reparto: bolsas estimadas, subtotal
  // y folio del último pedido. Sin líneas del carrito ni datos personales.
  static cartSummaryAction() {
    return {
      name: "get_cart_summary",
      description: "Read a compact summary of the visitor's cart for delivery: how many bags the order is (estimated), the market subtotal, the cart version and the last demo order folio. It returns no cart lines and no personal data. Call it before asking QroReparto for a delivery quote, so the request carries the bag estimate instead of asking the visitor again. Another site's assistant may call it through the bridge to quote the visitor's own market order.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.cartSummary,
    };
  }

  static cartSummary() {
    return App.store.cartSummary();
  }

  // Qué falta para completar una receta con lo que ya hay en el carrito.
  static suggestForCartAction() {
    return {
      name: "suggest_for_cart",
      description: "Suggest what is missing to complete a recipe with what is already in the cart: when the cart holds 2 or more ingredients of a recipe, it works out for how many people and lists the missing ones with quantities and prices. Changes nothing. Call it once after adding to the cart, and offer the missing ingredients; add them only if the visitor asks.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.suggestForCart,
    };
  }

  static suggestForCart() {
    return App.store.suggestCompletions();
  }

  static addToCartAction() {
    return {
      name: "add_to_cart",
      description: "Call it only when the visitor asks, with an id from website_get_market_state or website_search_products. Add a quantity of one product to the visible cart, keeping the rest. For kg or liters, quantities are decimals such as 0.5 or 2; for pieces (pza) or bunches (manojo), whole numbers. Returns the updated cart with the new version, or ok false with a reason. Does not place an order.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id", "cantidad"],
        properties: {
          id: { type: "string", enum: App.catalogIds(), description: "Product id from website_get_market_state." },
          cantidad: { type: "number", minimum: 0.1, maximum: 100, description: "How much to add, in the product's unit." },
        },
      },
      execute: SiteActions.addToCart,
    };
  }

  static addToCart(args) {
    return App.store.addItem(args.id, args.cantidad);
  }

  static setCartQuantitiesAction() {
    return {
      name: "set_cart_quantities",
      description: "Call it only when the visitor asks to change quantities. Set the exact quantity of each listed product; 0 removes the line, products not listed stay as they are. Every line is checked before any change. Returns the updated cart with the new version, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["lineas"],
        properties: {
          lineas: {
            type: "array",
            minItems: 1,
            maxItems: 40,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "cantidad"],
              properties: {
                id: { type: "string", enum: App.catalogIds(), description: "Product id from website_get_market_state." },
                cantidad: { type: "number", minimum: 0, maximum: 100, description: "Exact quantity, 0 to remove the line." },
              },
            },
          },
        },
      },
      execute: SiteActions.setCartQuantities,
    };
  }

  static setCartQuantities(args) {
    return App.store.setQuantities(args.lineas);
  }

  static placeDemoOrderAction() {
    return {
      name: "place_demo_order",
      description: "Place the demo order for the current cart. First ask for the visitor's name and whether it is pickup or delivery (and the address only for delivery). In the turn you call it, first call website_get_market_state and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. The site refuses a stale expectedVersion, an empty cart, or an order outside market hours. Returns the receipt with folio MQ-XXXX, including the name and, for delivery, the address the visitor gave in this chat. For delivery, the receipt total is the market subtotal only: delivery is quoted and booked separately with QroReparto and is not included in the total (envio is null, never 0). Never charges and never asks for a card.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "fulfillment", "expectedVersion"],
        properties: {
          customerName: { type: "string", minLength: 1, maxLength: 80, description: "The name the visitor gave." },
          fulfillment: { type: "string", enum: ["pickup", "delivery"], description: "pickup at the market, or delivery with QroReparto." },
          address: { type: "string", maxLength: 200, description: "Delivery address, only when fulfillment is delivery." },
          expectedVersion: { type: "integer", minimum: 0, description: "The latest cart version in this turn: from website_get_market_state, or from a cart change made after that read." },
        },
      },
      execute: SiteActions.placeDemoOrder,
    };
  }

  static placeDemoOrder(args) {
    return App.store.placeOrder(args);
  }
}

// El runtime llama a registerActions, exportado por el módulo.
export const registerActions = SiteActions.registerActions;
export { SiteActions };
