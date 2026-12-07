// Pruebas de Mercado en Casa: lógica del mercado, acciones del asistente y
// coherencia entre el .hocon y el manifiesto. No usan el runtime ni el repo
// oficial: solo el código propio del sitio.
//   node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MarketStore } from "../js/market-store.js";
import { PRODUCTOS, PUESTOS, STRINGS } from "../js/market-data.js";
import { SiteActions, registerActions } from "../site-actions.js";
import { BridgeActions } from "../bridge/bridge-actions.js";
import { AssistantMount } from "../site.js";
import { App } from "../script.js";

// Domingo 6 dic 2026, 12:00: mercado abierto (domingo 7:00–15:00).
MarketStore.fixedNow = "2026-12-06T12:00:00";

function fakeRegistry() {
  const defs = [];
  return { defs, register(d) { defs.push(d); } };
}

test("catálogo: 6 puestos y 29 productos, precios enteros en MXN", () => {
  assert.equal(PUESTOS.length, 6);
  assert.equal(PRODUCTOS.length, 29);
  for (const p of PRODUCTOS) {
    assert.equal(Number.isInteger(p.precio), true, p.id);
    assert.ok(p.precio > 0, p.id);
    assert.ok(p.existencias > 0, p.id);
    assert.ok(PUESTOS.some((s) => s.id === p.puestoId), p.id);
  }
});

test("búsqueda: jitomate, temporada y sin gluten", () => {
  const store = new MarketStore();
  assert.equal(store.searchProducts({ texto: "jitomate" }).productos[0].id, "jitomate");
  const temp = store.searchProducts({ temporada: true }).productos.map((p) => p.id);
  assert.deepEqual(temp.sort(), ["calabaza", "chayote", "ejotes"]);
  assert.ok(store.searchProducts({ texto: "sin gluten" }).productos.length > 10);
  assert.equal(store.searchProducts({ texto: "pizza" }).productos.length, 0);
});

test("búsqueda: sin resultados sugiere de temporada, del más barato (T5)", () => {
  const store = new MarketStore();
  const r = store.searchProducts({ texto: "pizza" });
  assert.equal(r.ok, true);
  assert.equal(r.productos.length, 0);
  // De temporada y por precio: chayote $14, calabaza $18, ejotes $22.
  assert.deepEqual(r.sugerencias.map((p) => p.id), ["chayote", "calabaza", "ejotes"]);
  assert.match(r.sugerenciaNota, /temporada/);
  // Con resultados, no hay sugerencias.
  assert.deepEqual(store.searchProducts({ texto: "jitomate" }).sugerencias, []);
});

test("receta pozole verde para 6: $235 exactos, como en el diseño", () => {
  const store = new MarketStore();
  const r = store.recipeLines("pozole-verde", 6);
  assert.equal(r.ok, true);
  assert.equal(r.total, 235);
  assert.equal(r.totalTexto, "$235");
  const porId = Object.fromEntries(r.lineas.map((l) => [l.productoId, l]));
  assert.equal(porId["maiz-pozolero"].cantidad, 1);
  assert.equal(porId["pierna-cerdo"].cantidad, 0.8);
  assert.equal(porId["rabanos"].cantidad, 1);
  assert.equal(porId["lechuga"].cantidad, 2);
  assert.equal(porId["limon"].cantidad, 1);
  assert.equal(porId["cilantro"].cantidad, 1);
  assert.equal(porId["chile-verde"].cantidad, 0.5);
});

test("receta: personas fuera de rango y receta inexistente se niegan", () => {
  const store = new MarketStore();
  assert.equal(store.recipeLines("pozole-verde", 0).ok, false);
  assert.equal(store.recipeLines("pozole-verde", 21).ok, false);
  assert.equal(store.recipeLines("no-existe", 4).ok, false);
});

// Cambia las existencias de un producto solo durante el test y las devuelve
// como estaban, para probar los sustitutos por falta de stock.
function conExistencias(id, existencias, fn) {
  const item = PRODUCTOS.find((p) => p.id === id);
  const antes = item.existencias;
  item.existencias = existencias;
  try {
    return fn();
  } finally {
    item.existencias = antes;
  }
}

test("receta: sustituto cuando falta stock, y negativa sin sustituto (T5)", () => {
  const store = new MarketStore();
  // Sin pierna de cerdo, el pozole sale con pollo entero (sustituto de la
  // receta): 0.8 kg a $62 = $50, en vez de $96. Total $235 − $46 = $189.
  const r = conExistencias("pierna-cerdo", 0, () => store.recipeLines("pozole-verde", 6));
  assert.equal(r.ok, true);
  assert.equal(r.total, 189);
  const pollo = r.lineas.find((l) => l.productoId === "pollo-entero");
  assert.equal(pollo.cantidad, 0.8);
  assert.equal(pollo.sustituido, true);
  assert.equal(pollo.sustituyeA, "Pierna de cerdo");
  assert.equal(r.sustituciones[0].motivo, "stock");
  // Sin limón no hay sustituto en la receta: se niega como antes.
  const negado = conExistencias("limon", 0, () => store.recipeLines("pozole-verde", 6));
  assert.equal(negado.ok, false);
  assert.equal(negado.field, "existencias");
});

test("receta: presupuesto con sustitutos más baratos, y mínimo honesto (T5)", () => {
  const store = new MarketStore();
  // Pozole para 6 con $200: cambia la pierna ($96) por pollo ($50) y entra.
  const r = store.recipeLines("pozole-verde", 6, { presupuestoMax: 200 });
  assert.equal(r.ok, true);
  assert.equal(r.cabe, true);
  assert.equal(r.total, 189);
  assert.equal(r.sustituciones.length, 1);
  assert.equal(r.sustituciones[0].de, "Pierna de cerdo");
  assert.equal(r.sustituciones[0].a, "Pollo entero");
  assert.equal(r.sustituciones[0].ahorro, 46);
  assert.equal(r.sustituciones[0].motivo, "presupuesto");
  // Con $100 ni con todos los sustitutos baratos entra: dice el mínimo real.
  const corto = store.recipeLines("pozole-verde", 6, { presupuestoMax: 100 });
  assert.equal(corto.cabe, false);
  assert.equal(corto.total, 189);
  assert.equal(store.recipeLines("pozole-verde", 6, { presupuestoMax: 0 }).ok, false);
});

test("receta: cantidades pequeñas realistas, sin medio kilo de sal (T5, D-6)", () => {
  const store = new MarketStore();
  const r = store.recipeLines("salsa-verde", 4);
  assert.equal(r.ok, true);
  // Sal 0.2 kg ($4), no 0.5 kg; total $42, antes $65 con el mínimo de 0.5.
  assert.equal(r.lineas.find((l) => l.productoId === "sal").cantidad, 0.2);
  assert.equal(r.total, 42);
  // El pozole para 6 sigue dando $235 exactos con el mínimo nuevo.
  assert.equal(store.recipeLines("pozole-verde", 6).total, 235);
  assert.equal(store.recipeLines("caldo-pollo", 6).total, 160);
});

test("sugerencias: completa la receta que el carrito empezó (T5)", () => {
  const store = new MarketStore();
  assert.deepEqual(store.suggestCompletions().sugerencias, []);
  store.addItem("maiz-pozolero", 1);
  // Con un solo ingrediente aún no sugiere nada.
  assert.deepEqual(store.suggestCompletions().sugerencias, []);
  store.addItem("pierna-cerdo", 0.8);
  const r = store.suggestCompletions();
  assert.equal(r.sugerencias.length, 1);
  const s = r.sugerencias[0];
  assert.equal(s.receta, "Pozole verde");
  assert.equal(s.personas, 6);
  assert.deepEqual(s.faltan.map((l) => l.productoId), ["rabanos", "lechuga", "limon", "cilantro", "chile-verde"]);
  // Rábanos $15 + lechugas $36 + limón $32 + cilantro $10 + chile $18.
  assert.equal(s.totalFaltante, 111);
  assert.equal(s.totalFaltanteTexto, "$111");
});

test("carrito: agregar 2 kg jitomate + 0.5 kg queso Oaxaca = $131", () => {
  const store = new MarketStore();
  assert.equal(store.addItem("jitomate", 2).ok, true);
  const r = store.addItem("queso-oaxaca", 0.5);
  assert.equal(r.ok, true);
  assert.equal(r.carrito.subtotal, 131);
  assert.equal(r.carrito.subtotalTexto, "$131");
  assert.equal(r.carrito.version, 2);
});

test("carrito: rechaza id inventado, cantidad 0 y más que las existencias", () => {
  const store = new MarketStore();
  assert.equal(store.addItem("pizza", 1).ok, false);
  assert.equal(store.addItem("jitomate", 0).ok, false);
  assert.equal(store.addItem("jitomate", 41).ok, false);
  assert.equal(store.cart.size, 0);
  assert.equal(store.version, 0);
});

test("carrito: piezas y manojos solo en enteros; setQuantities valida todo antes", () => {
  const store = new MarketStore();
  assert.equal(store.addItem("lechuga", 1.5).ok, false);
  store.addItem("jitomate", 1);
  const v = store.version;
  const r = store.setQuantities([{ id: "jitomate", cantidad: 2 }, { id: "pizza", cantidad: 1 }]);
  assert.equal(r.ok, false);
  assert.equal(store.cart.get("jitomate"), 1);
  assert.equal(store.version, v);
  assert.equal(store.setQuantities([{ id: "jitomate", cantidad: 0 }]).ok, true);
  assert.equal(store.cart.size, 0);
});

test("pedido demo: folio MQ-4821, vacía el carrito y guarda el último pedido", () => {
  const store = new MarketStore();
  store.addItem("jitomate", 2);
  store.addItem("queso-oaxaca", 0.5);
  const r = store.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: store.version });
  assert.equal(r.ok, true);
  assert.equal(r.pedido.folio, "MQ-4821");
  assert.equal(r.pedido.subtotal, 131);
  assert.equal(r.pedido.total, 131);
  // El envío no está incluido en el total: null, nunca 0 (I-3).
  assert.equal(r.pedido.envio, null);
  assert.equal(r.pedido.envioTexto, null);
  assert.equal(r.pedido.estado, "demo");
  assert.equal(r.carrito.lineas.length, 0);
  assert.equal(store.latestOrder.folio, "MQ-4821");
});

test("pedido: carrito cambiado desde que se vio se rechaza (versión)", () => {
  const store = new MarketStore();
  store.addItem("jitomate", 1);
  const visto = store.version;
  store.addItem("cebolla", 1);
  const r = store.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: visto });
  assert.equal(r.ok, false);
  assert.match(r.reason, /cambió/);
  assert.equal(store.cart.size, 2);
  // Con la versión nueva sí pasa.
  const ok = store.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: store.version });
  assert.equal(ok.ok, true);
});

test("pedido: carrito vacío, sin nombre y a domicilio sin dirección se niegan", () => {
  const store = new MarketStore();
  assert.equal(store.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: 0 }).ok, false);
  store.addItem("jitomate", 1);
  assert.equal(store.placeOrder({ customerName: "  ", fulfillment: "pickup", expectedVersion: store.version }).ok, false);
  assert.equal(store.placeOrder({ customerName: "Ana", fulfillment: "delivery", address: "", expectedVersion: store.version }).ok, false);
  const ok = store.placeOrder({ customerName: "Ana", fulfillment: "delivery", address: "Calle 1", expectedVersion: store.version });
  assert.equal(ok.ok, true);
  assert.equal(ok.pedido.entrega, "delivery");
  // A domicilio el total sigue siendo el subtotal del mercado: el envío no
  // está incluido (I-3).
  assert.equal(ok.pedido.envio, null);
  assert.equal(ok.pedido.total, 28);
});

test("pedido: fuera de horario se rechaza (domingo 16:00, cierra a las 15:00)", () => {
  MarketStore.fixedNow = "2026-12-06T16:00:00";
  const store = new MarketStore();
  store.addItem("jitomate", 1);
  const r = store.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: store.version });
  assert.equal(r.ok, false);
  assert.match(r.reason, /domingo/);
  MarketStore.fixedNow = "2026-12-06T12:00:00";
});

test("acciones registradas: las 7 del diseño, con efecto y módulo correctos", () => {
  const reg = fakeRegistry();
  registerActions(reg);
  const porNombre = Object.fromEntries(reg.defs.map((d) => [d.name, d]));
  assert.deepEqual(Object.keys(porNombre).sort(), ["add_to_cart", "get_cart_summary", "get_market_state", "place_demo_order", "search_products", "set_cart_quantities", "suggest_for_cart"]);
  assert.equal(porNombre.get_market_state.effect, "read");
  assert.equal(porNombre.search_products.effect, "read");
  assert.equal(porNombre.get_cart_summary.effect, "read");
  assert.equal(porNombre.suggest_for_cart.effect, "read");
  assert.equal(porNombre.add_to_cart.effect, "write");
  assert.equal(porNombre.set_cart_quantities.effect, "write");
  assert.equal(porNombre.place_demo_order.effect, "irreversible");
  // Los enum de producto usan el catálogo real, no ids inventados.
  assert.deepEqual(porNombre.add_to_cart.inputSchema.properties.id.enum, PRODUCTOS.map((p) => p.id));
  // Las acciones corren contra el store compartido.
  assert.equal(porNombre.get_market_state.execute().productos.length, 29);
  assert.equal(SiteActions.readStateAction().name, "get_market_state");
});

test("manifiesto y hocon: sample_queries idénticas, sin TODO ni huecos", () => {
  const manifest = JSON.parse(readFileSync(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const hocon = readFileSync(new URL("../mercado_en_casa.hocon", import.meta.url), "utf8");
  assert.equal(manifest.networks[0].name, "mercado_en_casa");
  assert.equal(manifest.networks[0].front_man, "mercado_assistant");
  assert.equal(manifest.llm_router.base_url, "https://openrouter.ai/api/v1");
  assert.deepEqual(manifest.allowed_peers, ["https://coque6966.github.io"]);
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.actions.agentTools, ["get_market_state", "search_products", "get_cart_summary", "suggest_for_cart", "add_to_cart", "set_cart_quantities", "place_demo_order"]);
  assert.ok(hocon.includes('"model_name": "google/gemma-4-31b-it:free"'));
  assert.ok(hocon.includes("https://coque6966.github.io/qro-reparto/qro_reparto"));
  const queries = [...hocon.matchAll(/"sample_queries": \[([\s\S]*?)\]/g)][0][1];
  const lista = [...queries.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(lista, manifest.networks[0].sample_queries);
  assert.equal(hocon.includes("TODO"), false);
  assert.equal(hocon.includes("<"), false, "el hocon no debe tener huecos <...>");
  assert.equal(JSON.stringify(manifest).includes("TODO"), false);
});

test("diálogo de pedido: detalles reales y negativa con carrito vacío", () => {
  // reviewDetails usa App.store, el estado compartido con la página.
  App.store.addItem("jitomate", 2);
  const d = AssistantMount.reviewDetails("place_demo_order", {
    customerName: "Ana", fulfillment: "pickup", expectedVersion: App.store.version,
  });
  assert.equal(d.refusal, undefined);
  assert.match(d["Artículos"], /2 kg × Jitomate saladet — \$56/);
  assert.equal(d.Total, "$56");
  assert.equal(d.Nombre, "Ana");
  assert.match(d.Entrega, /Recoger/);
  // Tras pedir, el carrito queda vacío y el diálogo se niega con el motivo.
  App.store.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: App.store.version });
  const negado = AssistantMount.reviewDetails("place_demo_order", {
    customerName: "Ana", fulfillment: "pickup", expectedVersion: App.store.version,
  });
  assert.ok(negado.refusal);
  assert.match(negado.refusal, /vacío/);
});

test("diálogo de pedido a domicilio: avisa que el reparto no está incluido (I-3)", () => {
  App.store.addItem("jitomate", 2);
  App.store.addItem("queso-oaxaca", 0.5);
  const d = AssistantMount.reviewDetails("place_demo_order", {
    customerName: "Ana", fulfillment: "delivery", address: "Calle 1", expectedVersion: App.store.version,
  });
  assert.equal(d.refusal, undefined);
  assert.equal(d.Total, "$131");
  assert.match(d.Reparto, /no incluido/i);
  assert.match(d.Reparto, /QroReparto/);
  // Limpieza: pedir para dejar el carrito vacío.
  App.store.placeOrder({ customerName: "Ana", fulfillment: "delivery", address: "Calle 1", expectedVersion: App.store.version });
});

test("idioma: ES y EN tienen las mismas claves", () => {
  assert.deepEqual(Object.keys(STRINGS.es).sort(), Object.keys(STRINGS.en).sort());
});

test("estado público: sin carrito ni pedidos, para compartir con otros sitios", () => {
  const pub = MarketStore.publicState();
  assert.equal("carrito" in pub, false);
  assert.equal("ultimoPedido" in pub, false);
  assert.equal(pub.productos.length, 29);
});

// N-1: el "sustituto" interno de las recetas NO se expone al modelo, ni en
// getState() ni en publicState() (que alimenta el puente get_market_state).
// El sustituto sigue existiendo dentro del store: recipeLines lo usa cuando
// falta stock o para ajustar el presupuesto (ver los tests de receta arriba).
test("estado: las recetas no exponen el sustituto interno al modelo (N-1)", () => {
  const store = new MarketStore();
  for (const estado of [store.getState(), MarketStore.publicState()]) {
    assert.equal(JSON.stringify(estado).includes("sustituto"), false);
    const pozole = estado.recetas.find((r) => r.id === "pozole-verde");
    const pierna = pozole.ingredientes.find((i) => i.productoId === "pierna-cerdo");
    assert.equal("sustituto" in pierna, false);
    // Lo demás de la receta sigue igual: id, nombre, porciones,
    // preparación e ingredientes con producto, cantidad por persona y unidad.
    assert.deepEqual(pierna, { productoId: "pierna-cerdo", porPersona: 0.13, unidad: "kg" });
    assert.equal(pozole.nombre, "Pozole verde");
    assert.equal(pozole.porcionesBase, 4);
  }
  // Y la lógica interna sigue sustituyendo: sin pierna, el pozole sale con
  // pollo entero (mismo resultado que el test de receta por falta de stock).
  const item = PRODUCTOS.find((p) => p.id === "pierna-cerdo");
  const antes = item.existencias;
  item.existencias = 0;
  try {
    const r = store.recipeLines("pozole-verde", 6);
    assert.equal(r.ok, true);
    assert.equal(r.total, 189);
    assert.equal(r.lineas.find((l) => l.productoId === "pollo-entero").sustituido, true);
  } finally {
    item.existencias = antes;
  }
});

// localStorage falso en memoria, solo durante este test. En Node no hay
// localStorage: sin él, el carrito solo dura la visita (ver finally).
function stubStorage() {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

test("carrito: persiste entre visitas y el resumen estima bolsas (T5)", () => {
  const antes = globalThis.localStorage;
  stubStorage();
  try {
    const s1 = new MarketStore();
    s1.addItem("jitomate", 2);
    s1.addItem("queso-oaxaca", 0.5);
    const resumen = s1.cartSummary();
    assert.equal(resumen.hayCarrito, true);
    assert.equal(resumen.numeroLineas, 2);
    // 2 kg + 0.5 kg → 3 unidades → 1 bolsa (6 unidades por bolsa).
    assert.equal(resumen.unidades, 3);
    assert.equal(resumen.bolsasEstimadas, 1);
    assert.equal(resumen.subtotal, 131);
    assert.equal(resumen.subtotalTexto, "$131");
    assert.equal(resumen.ultimoPedidoFolio, null);
    // El resumen no lleva las líneas del carrito ni nombres de productos.
    assert.equal("lineas" in resumen, false);
    assert.equal(JSON.stringify(resumen).includes("Jitomate"), false);
    // Una visita nueva (otro store) ve el mismo carrito guardado.
    const s2 = new MarketStore();
    assert.equal(s2.cart.size, 2);
    assert.equal(s2.version, 2);
    assert.equal(s2.cartTotal(), 131);
    // Tras pedir, el carrito se vacía pero el folio queda para el reparto.
    const pedido = s2.placeOrder({ customerName: "Ana", fulfillment: "pickup", expectedVersion: s2.version });
    assert.equal(pedido.ok, true);
    const s3 = new MarketStore();
    assert.equal(s3.cart.size, 0);
    assert.equal(s3.cartSummary().hayCarrito, false);
    assert.equal(s3.cartSummary().bolsasEstimadas, 0);
    assert.equal(s3.cartSummary().ultimoPedidoFolio, "MQ-4821");
  } finally {
    if (antes === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = antes;
  }
});

test("puente: el resumen del carrito solo va a QroReparto, sin líneas ni datos personales (T5)", () => {
  const reg = fakeRegistry();
  BridgeActions.registerActions(reg);
  const porNombre = Object.fromEntries(reg.defs.map((d) => [d.name, d]));
  assert.deepEqual(Object.keys(porNombre).sort(), ["get_cart_summary", "get_market_state"]);
  const def = porNombre.get_cart_summary;
  assert.equal(def.effect, "read");
  assert.equal(def.availability, "bridge");
  assert.deepEqual(def.callerOrigins, ["https://coque6966.github.io"]);
  // Sin carrito guardado, el resumen sale vacío (el marco no tiene página).
  const resumen = def.execute();
  assert.equal(resumen.hayCarrito, false);
  assert.equal(resumen.bolsasEstimadas, 0);
  assert.equal("lineas" in resumen, false);
  // La lectura pública sigue siendo para todo el mundo.
  assert.deepEqual(porNombre.get_market_state.callerOrigins, ["*"]);
});
