// Las lecturas que Mercado en Casa comparte con otros sitios agentes, a
// través de su puente. El build nombra este archivo en
// bridge/agent-manifest.json. Cuando el asistente de otro sitio llama a esta
// red, el puente lo carga en un marco oculto en este origen, que no tiene
// página. Solo los nombres de "actions.agentTools" del manifiesto llegan a
// los agentes del socio.
//
// Lo que se comparte con todo el mundo ("*") es solo lo que la página
// pública ya muestra: catálogo, precios, horarios y recetas. El carrito y
// los pedidos son de cada visitante y no se comparten con todo el mundo.
// Excepción deliberada, solo para QroReparto (origen exacto, nunca "*"):
// get_cart_summary devuelve solo números derivados del carrito del propio
// visitante (bolsas estimadas, subtotal, folio del último pedido), sin las
// líneas de la compra y sin ningún dato personal. Sirve para que QroReparto
// cotice el pedido del mercado sin volver a preguntar cuántas bolsas son:
// el visitante ya pidió ese reparto, los datos no salen de su navegador y
// el marco del puente lee el carrito guardado en este origen. Si el marco
// no puede leer el almacenamiento, el resumen sale vacío y el socio pregunta
// las bolsas como antes.
import { MarketStore } from "../js/market-store.js";
// Para leer los datos que solo están en el HTML de la página.
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  // Lectura pública: cualquier sitio del mundo. Solo devuelve lo que la
  // página pública ya muestra.
  static EVERY_SITE = ["*"];

  // Solo QroReparto puede leer el resumen del carrito: es el socio de
  // reparto de este mercado, y solo para cotizar el pedido del visitante.
  static REPARTO_ORIGIN = ["https://coque6966.github.io"];

  // La página del sitio, para los datos que solo están en su HTML.
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(BridgeActions.cartSummaryAction());
  }

  static readStateAction() {
    return {
      // La acción de la página tiene el mismo nombre y la misma entrada, para
      // que las instrucciones de la red sirvan para ambas.
      name: "get_market_state",
      description: "Read the market today: date and time, the stalls and the full catalog (id, name, stall, unit, price in MXN, stock, in season), the recipes, opening hours and the QroReparto partner link. Changes nothing. Call it before answering about the market or its prices. It returns no cart and no orders.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  static async readState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    return {
      ...MarketStore.publicState(),
      // Datos que solo están en el HTML: dirección, teléfono y horarios,
      // con sus enlaces.
      contacto: BridgeActions.fact(page.querySelector("#encuentranos")),
    };
  }

  // Resumen del carrito del visitante, solo para QroReparto. El marco del
  // puente no tiene página: se crea un MarketStore fresco, que lee el
  // carrito guardado en localStorage de este origen (el mismo que guarda la
  // página del mercado). Solo números derivados, sin líneas ni datos
  // personales; si no hay carrito guardado, el resumen sale vacío.
  static cartSummaryAction() {
    return {
      name: "get_cart_summary",
      description: "Read a compact summary of the visitor's own market cart for delivery: how many bags the order is (estimated), the market subtotal, the cart version and the last demo order folio. No cart lines and no personal data. Only QroReparto may call it, to quote the visitor's market order without asking how many bags it is.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.REPARTO_ORIGIN,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.cartSummary,
    };
  }

  static cartSummary() {
    return new MarketStore().cartSummary();
  }

  static fact(element) {
    if (!element) return { text: "", links: [] };
    const links = [];
    for (const link of element.querySelectorAll("a")) {
      links.push({ text: link.textContent.replace(/\s+/g, " ").trim(), href: link.href });
    }
    return { text: element.textContent.replace(/\s+/g, " ").trim(), links };
  }

  static async readPage(url) {
    // Revisar primero: Node tiene fetch pero no DOMParser, así que un test
    // nunca envía una petición real.
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    // Un documento parseado resuelve los enlaces contra la dirección de este
    // marco. Un elemento base hace que se resuelvan contra la dirección de la
    // página, como pasa en la página misma.
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

// El puente llama a registerActions, exportado por el módulo.
export const registerActions = BridgeActions.registerActions;
export { BridgeActions };
