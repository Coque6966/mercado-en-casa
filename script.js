// Mercado en Casa — página: catálogo, carrito y pedido manual.
// La página, el asistente (site-actions.js) y el diálogo de confirmación
// (site.js) usan el mismo App.store, así que todos siguen las mismas reglas.
// Sin el asistente, el catálogo, el carrito y el pedido manual siguen sirviendo.

import { MarketStore } from "./js/market-store.js";
import { MERCADO, PUESTOS, PRODUCTOS, CATEGORIAS, STRINGS } from "./js/market-data.js";

export class App {
  // Un solo estado por página, compartido con el asistente.
  static store = new MarketStore();
  static page = null;

  static catalogIds() {
    return App.store.catalogIds();
  }

  constructor() {
    this.store = App.store;
    this.idioma = App.savedLanguage();
    this.filtro = "todos";
    this.busqueda = "";
  }

  // Idioma compartido con QroReparto (mismo origen en GitHub Pages):
  // ?lang=en|es manda, luego la clave compartida, luego la clave vieja de
  // este sitio y al final navigator.language. Así un juez en inglés entra
  // en inglés y el idioma viaja entre los dos sitios.
  static savedLanguage() {
    try {
      const query = new URLSearchParams(location.search).get("lang");
      if (query === "en" || query === "es") return query;
    } catch { /* Sin location (tests), sigue con lo guardado. */ }
    try {
      const shared = localStorage.getItem("coque-idioma");
      if (shared === "en" || shared === "es") return shared;
      const legacy = localStorage.getItem("mercado-idioma");
      if (legacy === "en" || legacy === "es") return legacy;
    } catch { /* Sin almacenamiento, decide el navegador. */ }
    try {
      const preferred = navigator.languages?.[0] || navigator.language || "";
      return preferred.toLowerCase().startsWith("en") ? "en" : "es";
    } catch {
      return "es";
    }
  }

  static saveLanguage(idioma) {
    try {
      localStorage.setItem("coque-idioma", idioma);
      localStorage.setItem("mercado-idioma", idioma);
    } catch {
      // Sin almacenamiento, el idioma solo dura esta visita.
    }
  }

  t(key) {
    return STRINGS[this.idioma][key];
  }

  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  static button(text, label, handler) {
    const node = App.element("button", text);
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.addEventListener("click", handler);
    return node;
  }

  start() {
    document.documentElement.lang = this.idioma;
    this.applyLanguage();
    document.querySelector("#lang-es").addEventListener("click", () => this.setLanguage("es"));
    document.querySelector("#lang-en").addEventListener("click", () => this.setLanguage("en"));
    document.querySelector("#search").addEventListener("input", (e) => {
      this.busqueda = e.target.value;
      this.renderCatalog();
    });
    document.querySelector("#checkout-form").addEventListener("submit", this.onSubmit.bind(this));
    document.querySelector("#carrito-barra-ver").addEventListener("click", () => {
      document.querySelector(".carrito").scrollIntoView({ behavior: "smooth" });
    });
    document.querySelector("#fulfillment").addEventListener("change", this.updateFulfillment.bind(this));
    document.querySelector("#checkout-form").addEventListener("input", (e) => e.target.setCustomValidity(""));
    for (const boton of document.querySelectorAll("[data-ejemplo]")) {
      boton.addEventListener("click", () => this.askExample(
        this.idioma === "en" && boton.dataset.ejemploEn ? boton.dataset.ejemploEn : boton.dataset.ejemplo,
      ));
    }
    this.renderFilters();
    this.renderCatalog();
    this.renderCart();
    this.updateFulfillment();
  }

  setLanguage(idioma) {
    this.idioma = idioma;
    App.saveLanguage(idioma);
    try {
      const url = new URL(location.href);
      url.searchParams.set("lang", idioma);
      history.replaceState(null, "", url);
    } catch { /* La URL solo es una ayuda para compartir el idioma. */ }
    document.documentElement.lang = idioma;
    this.applyLanguage();
    this.renderFilters();
    this.renderCatalog();
    this.renderCart();
  }

  applyLanguage() {
    for (const [key, value] of Object.entries(STRINGS[this.idioma])) {
      for (const node of document.querySelectorAll(`[data-i18n="${key}"]`)) {
        node.textContent = value;
      }
      for (const node of document.querySelectorAll(`[data-i18n-ph="${key}"]`)) {
        node.setAttribute("placeholder", value);
      }
    }
    document.querySelector("#lang-es").setAttribute("aria-pressed", String(this.idioma === "es"));
    document.querySelector("#lang-en").setAttribute("aria-pressed", String(this.idioma === "en"));
    for (const link of document.querySelectorAll(".partner-link")) {
      const url = new URL(link.href);
      url.searchParams.set("lang", this.idioma);
      link.href = url.href;
    }
    this.renderHorario();
  }

  // Estado según la hora de Querétaro, no la del visitante. Fuera de
  // horario la demo se puede explorar; el pedido se confirma en horario.
  renderHorario() {
    const node = document.querySelector("#horario-estado");
    if (!node) return;
    node.textContent = this.t(MarketStore.openNow().abierto ? "horarioAbierto" : "horarioCerrado");
  }

  // Escribe la pregunta de ejemplo en el chat del asistente, si está cargado.
  askExample(texto) {
    const input = document.querySelector("#ns-input");
    if (input) {
      input.value = texto;
      input.focus();
    }
    document.querySelector("#assistant").scrollIntoView({ behavior: "smooth" });
  }

  renderFilters() {
    const box = document.querySelector("#filters");
    box.replaceChildren();
    for (const cat of CATEGORIAS) {
      const boton = App.button(this.idioma === "es" ? cat.es : cat.en, `Filtrar: ${cat.es}`, () => {
        this.filtro = cat.id;
        this.renderFilters();
        this.renderCatalog();
      });
      boton.setAttribute("aria-pressed", String(this.filtro === cat.id));
      box.append(boton);
    }
  }

  filteredProducts() {
    return this.store.searchProducts({
      texto: this.busqueda,
      categoria: this.filtro === "todos" ? "" : this.filtro,
    }).productos;
  }

  renderCatalog() {
    const list = document.querySelector("#catalog");
    list.replaceChildren();
    const productos = this.filteredProducts();
    for (const puesto of PUESTOS) {
      const items = productos.filter((p) => p.puestoId === puesto.id);
      if (!items.length) continue;
      const section = App.element("section", undefined, "puesto");
      section.append(App.element("h3", `${puesto.nombre} · ${puesto.local}`));
      section.append(App.element("p", puesto.descripcion, "puesto-desc"));
      for (const item of items) {
        const card = App.element("article", undefined, "producto");
        const head = App.element("div", undefined, "producto-head");
        head.append(App.element("h4", item.nombre));
        head.append(App.element("strong", `${MarketStore.money(item.precio)} / ${item.unidad}`, "precio"));
        card.append(head);
        card.append(App.element("p", item.descripcion));
        const meta = App.element("p", `${item.temporada ? `${this.t("temporada")} · ` : ""}${this.t("porUnidad")} ${item.unidad} · quedan ${item.existencias}`, "producto-meta");
        card.append(meta);
        const actions = App.element("div", undefined, "producto-actions");
        const qty = App.element("input");
        qty.type = "number";
        qty.min = item.unidad === "kg" || item.unidad === "L" ? "0.5" : "1";
        qty.step = item.unidad === "kg" || item.unidad === "L" ? "0.5" : "1";
        qty.value = item.unidad === "kg" || item.unidad === "L" ? "1" : "1";
        qty.setAttribute("aria-label", `Cantidad de ${item.nombre} en ${item.unidad}`);
        actions.append(qty);
        actions.append(App.button(this.t("agregar"), `Agregar ${item.nombre} al carrito`, () => {
          const result = this.store.addItem(item.id, Number(qty.value));
          document.querySelector("#cart-status").textContent = result.ok
            ? (this.idioma === "es"
              ? `${item.nombre} agregado. Total ${result.carrito.subtotalTexto}.`
              : `${item.nombre} added. Total ${result.carrito.subtotalTexto}.`)
            : result.reason;
          this.renderCart();
        }));
        card.append(actions);
        section.append(card);
      }
      list.append(section);
    }
    if (!productos.length) {
      list.append(App.element("p", this.idioma === "es" ? "No encontramos eso en el mercado hoy." : "We did not find that in the market today."));
    }
  }

  renderCart() {
    const state = this.store.cartState();
    const list = document.querySelector("#cart-items");
    list.replaceChildren();
    for (const linea of state.lineas) {
      const row = App.element("li");
      const line = App.element("div", undefined, "cart-line");
      line.append(App.element("strong", `${linea.cantidad} ${linea.unidad} · ${linea.nombre}`));
      line.append(App.element("span", linea.totalLineaTexto));
      const controls = App.element("div", undefined, "quantity-controls");
      controls.append(App.button("−", `Quitar un poco de ${linea.nombre}`, () => this.step(linea, -1)));
      controls.append(App.element("span", String(linea.cantidad)));
      controls.append(App.button("+", `Agregar un poco más de ${linea.nombre}`, () => this.step(linea, 1)));
      const remove = App.button(this.t("quitar"), `Quitar ${linea.nombre} del carrito`, () => {
        this.store.setQuantities([{ id: linea.id, cantidad: 0 }]);
        this.renderCart();
      });
      remove.className = "remove";
      controls.append(remove);
      row.append(line, controls);
      list.append(row);
    }
    document.querySelector("#empty-cart").hidden = state.lineas.length > 0;
    document.querySelector("#cart-total").textContent = state.subtotalTexto;
    document.querySelector("#carrito-barra-total").textContent = state.subtotalTexto;
    document.querySelector("#place-order").disabled = state.lineas.length === 0;
  }

  step(linea, change) {
    const paso = linea.unidad === "kg" || linea.unidad === "L" ? 0.5 : 1;
    const cantidad = Math.max(0, Math.round((linea.cantidad + change * paso) * 10) / 10);
    this.store.setQuantities([{ id: linea.id, cantidad }]);
    this.renderCart();
  }

  updateFulfillment() {
    const delivery = document.querySelector("#fulfillment").value === "delivery";
    document.querySelector("#delivery-fields").hidden = !delivery;
    const address = document.querySelector("#address");
    address.disabled = !delivery;
    address.required = delivery;
  }

  getState() {
    return this.store.getState(this.idioma);
  }

  onSubmit(event) {
    event.preventDefault();
    const form = document.querySelector("#checkout-form");
    // Bolsas estimadas antes de que el pedido vacíe el carrito: viajan a
    // QroReparto junto con el folio en la URL de traspaso.
    const bolsas = Math.max(1, Math.min(10, this.store.cartSummary().bolsasEstimadas || 1));
    const result = this.store.placeOrder({
      customerName: document.querySelector("#customer-name").value,
      fulfillment: document.querySelector("#fulfillment").value,
      address: document.querySelector("#address").value,
      expectedVersion: this.store.version,
    });
    if (!result.ok) {
      const fieldMap = { customerName: "#customer-name", address: "#address" };
      const selector = fieldMap[result.field];
      if (selector) {
        const field = document.querySelector(selector);
        field.setCustomValidity(result.reason);
        form.reportValidity();
      } else {
        document.querySelector("#cart-status").textContent = result.reason;
      }
      return;
    }
    const pedido = result.pedido;
    document.querySelector("#order-summary").textContent = this.idioma === "es"
      ? `${pedido.cliente}, tu pedido ${pedido.folio} está listo. ${pedido.destino}.`
      : `${pedido.cliente}, your order ${pedido.folio} is ready. ${pedido.destino}.`;
    const rows = pedido.articulos.map((l) => App.element("li", `${l.cantidad} ${l.unidad} × ${l.nombre} — ${l.totalLineaTexto}`));
    document.querySelector("#order-items").replaceChildren(...rows);
    document.querySelector("#order-total").textContent = `Total: ${pedido.totalTexto}`;
    document.querySelector("#order-note").textContent = pedido.entrega === "delivery"
      ? (this.idioma === "es"
        ? "Reparto aparte: cotízalo con QroReparto (desde $25 según la colonia); el total de arriba no incluye el envío."
        : "Delivery is separate: quote it with QroReparto (from $25 depending on the neighborhood); the total above does not include delivery.")
      : "";
    const deliveryLink = document.querySelector("#order-delivery-link");
    if (pedido.entrega === "delivery") {
      const url = new URL("https://coque6966.github.io/qro-reparto/");
      url.searchParams.set("lang", this.idioma);
      url.searchParams.set("folio", pedido.folio);
      url.searchParams.set("bolsas", String(bolsas));
      deliveryLink.href = url.href;
      deliveryLink.hidden = false;
    } else {
      deliveryLink.hidden = true;
    }
    document.querySelector("#confirmation").hidden = false;
    form.reset();
    this.updateFulfillment();
    this.renderCart();
    document.querySelector("#confirmation").focus();
  }
}

// Arranca solo en la página del mercado. En Node (tests) no hay document.
if (typeof document !== "undefined" && document.querySelector("#catalog")) {
  App.page = new App();
  App.page.start();
}
