// Mercado en Casa — lógica del mercado, sin DOM.
// La página (script.js), las acciones del asistente (site-actions.js) y el
// puente para otros sitios (bridge/bridge-actions.js) usan este mismo
// MarketStore, así que todos siguen las mismas reglas. Las operaciones
// revisan todo antes de cambiar nada y, si se niegan, devuelven
// {ok: false, reason, field} sin cambiar nada.

import { MERCADO, HORARIO, PUESTOS, PRODUCTOS, RECETAS } from "./market-data.js";

export class MarketStore {
  // Reloj fijo para tests, como "2026-12-06T12:00:00", o null para el real.
  static fixedNow = null;

  // El carrito vive en localStorage de este origen, así que te espera entre
  // visitas y entre pestañas — y el marco oculto del puente (mismo origen)
  // puede leer el resumen para QroReparto. Solo guarda el carrito y el folio
  // del último pedido: nunca nombres, teléfonos ni direcciones. Sin
  // almacenamiento (o si el navegador lo niega), el carrito solo dura la
  // visita, como antes.
  static STORAGE_KEY = "mercado-en-casa:carrito-v1";

  // En una bolsa caben unas 6 unidades (1 kg, 1 pieza o 1 manojo = 1 unidad):
  // es una estimación para el reparto, no un peso real.
  static UNIDADES_POR_BOLSA = 6;

  static TIME_ZONE = "America/Mexico_City";

  static now() {
    return MarketStore.fixedNow === null ? new Date() : new Date(MarketStore.fixedNow);
  }

  // Hora de pared en Querétaro (America/Mexico_City), no la del visitante:
  // un juez en otro país ve el mismo abierto/cerrado que un vecino. Con
  // fixedNow de tests ("2026-12-06T12:00:00") esa hora ya es la de pared.
  static localParts(now = MarketStore.now()) {
    if (typeof MarketStore.fixedNow === "string" && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(MarketStore.fixedNow)) {
      const m = MarketStore.fixedNow.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
      if (m) {
        const utc = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
        return { year: +m[1], month: +m[2], day: +m[3], weekday: utc.getUTCDay(), hour: +m[4], minute: +m[5] };
      }
    }
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: MarketStore.TIME_ZONE, weekday: "short", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type)?.value;
    const weekdays = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      year: Number(get("year")), month: Number(get("month")), day: Number(get("day")),
      weekday: weekdays[get("weekday")], hour: Number(get("hour")) % 24, minute: Number(get("minute")),
    };
  }

  // Dinero como lo muestra la página, por ejemplo "$235".
  static money(n) {
    return `$${Math.round(n)}`;
  }

  static findProduct(id) {
    for (const item of PRODUCTOS) {
      if (item.id === id) return item;
    }
    return null;
  }

  static findPuesto(id) {
    for (const puesto of PUESTOS) {
      if (puesto.id === id) return puesto;
    }
    return null;
  }

  static findRecipe(id) {
    for (const receta of RECETAS) {
      if (receta.id === id) return receta;
    }
    return null;
  }

  static refusal(reason, field) {
    return { ok: false, reason, field };
  }

  constructor() {
    // Carrito: id de producto -> cantidad, en el orden en que se agregaron.
    this.cart = new Map();
    // Sube con cada cambio del carrito: un pedido nunca usa un carrito que
    // el visitante no vio.
    this.version = 0;
    this.latestOrder = null;
    this.orderCount = 0;
    // Folio del último pedido demo, sin datos personales: es lo único del
    // pedido que se guarda entre visitas (para el resumen del reparto).
    this.latestFolio = null;
    this.loadPersistedCart();
  }

  // Lee el carrito guardado en este origen, si lo hay. Solo acepta líneas
  // válidas (producto del catálogo, cantidad positiva y dentro de las
  // existencias de hoy); lo demás se descarta sin romper nada.
  loadPersistedCart() {
    try {
      if (typeof localStorage === "undefined") return;
      const raw = localStorage.getItem(MarketStore.STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || !Array.isArray(saved.lineas) || typeof saved.version !== "number") return;
      for (const [id, cantidad] of saved.lineas) {
        const item = MarketStore.findProduct(id);
        if (!item) continue;
        if (typeof cantidad !== "number" || !Number.isFinite(cantidad) || cantidad <= 0) continue;
        if (cantidad > item.existencias) continue;
        this.cart.set(id, cantidad);
      }
      this.version = saved.version;
      if (typeof saved.ultimoFolio === "string" && saved.ultimoFolio) {
        this.latestFolio = saved.ultimoFolio;
      }
    } catch {
      // Sin almacenamiento o con datos rotos, se empieza con el carrito vacío.
      this.cart = new Map();
      this.version = 0;
      this.latestFolio = null;
    }
  }

  // Guarda el carrito (y el folio del último pedido) en este origen.
  // No guarda nombres, teléfonos ni direcciones: solo ids y cantidades.
  savePersistedCart() {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(MarketStore.STORAGE_KEY, JSON.stringify({
        version: this.version,
        lineas: [...this.cart],
        ultimoFolio: this.latestFolio,
      }));
    } catch {
      // Sin almacenamiento, el carrito solo dura la visita.
    }
  }

  // Unidades del carrito para estimar bolsas: 1 kg o 1 L cuenta como 1 por
  // cada kilo/litro entero (redondeando hacia arriba), 1 pieza o 1 manojo
  // como 1 unidad.
  cartUnits() {
    let unidades = 0;
    for (const [id, cantidad] of this.cart) {
      const item = MarketStore.findProduct(id);
      unidades += (item.unidad === "kg" || item.unidad === "L") ? Math.ceil(cantidad) : cantidad;
    }
    return unidades;
  }

  // Bolsas estimadas para el reparto. 0 si el carrito está vacío.
  cartBags() {
    if (!this.cart.size) return 0;
    return Math.max(1, Math.ceil(this.cartUnits() / MarketStore.UNIDADES_POR_BOLSA));
  }

  // Resumen compacto del carrito, para el asistente y para QroReparto: solo
  // números derivados (bolsas estimadas, subtotal, folio del último pedido).
  // No lleva las líneas del carrito ni ningún dato personal: el contenido
  // de la compra es del visitante y no se comparte.
  cartSummary() {
    return {
      ok: true,
      hayCarrito: this.cart.size > 0,
      numeroLineas: this.cart.size,
      unidades: this.cartUnits(),
      bolsasEstimadas: this.cartBags(),
      subtotal: this.cartTotal(),
      subtotalTexto: MarketStore.money(this.cartTotal()),
      version: this.version,
      ultimoPedidoFolio: this.latestFolio,
    };
  }

  catalogIds() {
    return PRODUCTOS.map((item) => item.id);
  }

  // Hoy, calculado del reloj cada vez que se lee (la página puede quedar
  // abierta pasada la medianoche).
  static today() {
    const now = MarketStore.now();
    const local = MarketStore.localParts(now);
    const pad = (n) => String(n).padStart(2, "0");
    const fixed = typeof MarketStore.fixedNow === "string" && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(MarketStore.fixedNow);
    return {
      date: `${local.year}-${pad(local.month)}-${pad(local.day)}`,
      day: new Intl.DateTimeFormat("es-MX", {
        weekday: "long", month: "short", day: "numeric", year: "numeric",
        timeZone: fixed ? "UTC" : MarketStore.TIME_ZONE,
      }).format(fixed ? new Date(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute)) : now),
      time: `${pad(local.hour)}:${pad(local.minute)}`,
      timeZone: MarketStore.TIME_ZONE,
    };
  }

  // ¿Está abierto el mercado ahora? Lunes a sábado 7:00–18:00, domingo 7:00–15:00.
  static openNow(now = MarketStore.now()) {
    const local = MarketStore.localParts(now);
    const dia = local.weekday; // 0 = domingo, en Querétaro
    const hora = local.hour + local.minute / 60;
    const limites = dia === 0 ? HORARIO.domingo : HORARIO.entreSemana;
    if (hora >= limites.abre && hora < limites.cierra) return { abierto: true };
    return {
      abierto: false,
      motivo: dia === 0
        ? `El mercado abre hoy domingo de 7:00 a 15:00 (hora de Querétaro, America/Mexico_City). Fuera de horario puedes explorar la demo.`
        : `El mercado abre de lunes a sábado de 7:00 a 18:00 (hora de Querétaro, America/Mexico_City). Fuera de horario puedes explorar la demo.`,
    };
  }

  static productState(item) {
    const puesto = MarketStore.findPuesto(item.puestoId);
    return {
      id: item.id,
      nombre: item.nombre,
      puesto: puesto ? puesto.nombre : item.puestoId,
      puestoId: item.puestoId,
      categoria: puesto ? puesto.categoria : "",
      unidad: item.unidad,
      precio: item.precio,
      precioTexto: `${MarketStore.money(item.precio)} por ${item.unidad}`,
      existencias: item.existencias,
      temporada: item.temporada,
      etiquetas: [...item.etiquetas],
      descripcion: item.descripcion,
    };
  }

  cartLines() {
    const lines = [];
    for (const [id, cantidad] of this.cart) {
      const item = MarketStore.findProduct(id);
      lines.push({
        id,
        nombre: item.nombre,
        puesto: MarketStore.findPuesto(item.puestoId).nombre,
        unidad: item.unidad,
        cantidad,
        precioUnitario: item.precio,
        totalLinea: Math.round(item.precio * cantidad),
        totalLineaTexto: MarketStore.money(item.precio * cantidad),
      });
    }
    return lines;
  }

  cartTotal() {
    let total = 0;
    for (const [id, cantidad] of this.cart) {
      total += MarketStore.findProduct(id).precio * cantidad;
    }
    return Math.round(total);
  }

  cartState() {
    return {
      version: this.version,
      lineas: this.cartLines(),
      subtotal: this.cartTotal(),
      subtotalTexto: MarketStore.money(this.cartTotal()),
    };
  }

  // Receta para el estado que lee el modelo: id, nombre, porciones,
  // preparación e ingredientes SIN el campo interno "sustituto". El
  // sustituto solo existe dentro del store (recipeLines lo usa cuando falta
  // stock o para ajustar el presupuesto); si el modelo lo viera en el
  // estado, podría afirmar una sustitución que no ocurrió (N-1: en T4
  // conv. 1 vio "pollo-entero" en la pierna, en stock, y la dio por hecha).
  static recipeState(r) {
    return {
      id: r.id,
      nombre: r.nombre,
      porcionesBase: r.porcionesBase,
      preparacion: r.preparacion,
      ingredientes: r.ingredientes.map(({ sustituto, ...i }) => ({ ...i })),
    };
  }

  // Estado completo para el asistente: fecha, catálogo, carrito con versión,
  // último pedido demo, horarios y enlace al socio.
  getState(idioma = "es") {
    return {
      ok: true,
      hoy: MarketStore.today(),
      idioma,
      mercado: {
        nombre: MERCADO.mercado,
        direccion: MERCADO.direccion,
        telefono: MERCADO.telefono,
        horarios: "Lunes a sábado 7:00–18:00, domingo 7:00–15:00 (America/Mexico_City)",
        socio: { nombre: MERCADO.socio.nombre, url: MERCADO.socio.url },
      },
      puestos: PUESTOS.map((p) => ({ ...p })),
      productos: PRODUCTOS.map((item) => MarketStore.productState(item)),
      recetas: RECETAS.map((r) => MarketStore.recipeState(r)),
      carrito: this.cartState(),
      ultimoPedido: this.latestOrder === null ? null : JSON.parse(JSON.stringify(this.latestOrder)),
    };
  }

  // Solo datos públicos, sin carrito ni pedidos: lo que se comparte con otros
  // sitios agentes a través del puente.
  static publicState() {
    return {
      ok: true,
      hoy: MarketStore.today(),
      mercado: {
        nombre: MERCADO.mercado,
        direccion: MERCADO.direccion,
        telefono: MERCADO.telefono,
        horarios: "Lunes a sábado 7:00–18:00, domingo 7:00–15:00 (America/Mexico_City)",
        socio: { nombre: MERCADO.socio.nombre, url: MERCADO.socio.url },
      },
      puestos: PUESTOS.map((p) => ({ ...p })),
      productos: PRODUCTOS.map((item) => MarketStore.productState(item)),
      recetas: RECETAS.map((r) => MarketStore.recipeState(r)),
    };
  }

  // Buscar por texto o categoría ("jitomate", "verdura", "sin gluten",
  // "de temporada"). No cambia nada. Cuando no hay nada, devuelve
  // sugerencias (de temporada, del más barato al más caro) para que el
  // asistente pueda ofrecer algo en vez de quedarse en seco.
  searchProducts({ texto = "", categoria = "", temporada = false } = {}) {
    const q = String(texto || "").trim().toLowerCase();
    const found = [];
    for (const item of PRODUCTOS) {
      const puesto = MarketStore.findPuesto(item.puestoId);
      if (categoria && puesto.categoria !== categoria) continue;
      if (temporada && !item.temporada) continue;
      if (q) {
        const hay = [item.nombre, item.descripcion, puesto.nombre, puesto.categoria, ...item.etiquetas]
          .join(" ").toLowerCase();
        if (!hay.includes(q)) continue;
      }
      found.push(MarketStore.productState(item));
    }
    if (found.length) return { ok: true, productos: found, total: found.length, sugerencias: [] };
    const sugerencias = PRODUCTOS
      .filter((item) => item.temporada)
      .sort((a, b) => a.precio - b.precio)
      .slice(0, 3)
      .map((item) => MarketStore.productState(item));
    return {
      ok: true,
      productos: [],
      total: 0,
      sugerencias,
      sugerenciaNota: "No hay eso en el mercado hoy; esto es lo de temporada.",
    };
  }

  // Cantidad de un ingrediente de receta para N personas: kg y litros se
  // redondean a 0.1 (mínimo 0.1, para no pedir medio kilo de sal para una
  // salsa); piezas y manojos a enteros (mínimo 1).
  static cantidadReceta(ing, personas) {
    if (ing.unidad === "kg" || ing.unidad === "L") {
      return Math.max(0.1, Math.round(ing.porPersona * personas * 10) / 10);
    }
    return Math.max(1, Math.round(ing.porPersona * personas));
  }

  // Escalar una receta a N personas con productos del catálogo.
  //
  // Sustitutos (datos de la receta, no inventos del modelo): si un
  // ingrediente no alcanza en existencias y la receta trae un sustituto que
  // sí cubre la cantidad, se usa el sustituto y la línea lo dice
  // (sustituido: true, sustituyeA). Sin sustituto que cubra, se niega como
  // antes.
  //
  // Presupuesto (opcional, { presupuestoMax }): si el total pasa del
  // presupuesto, se cambian los ingredientes por sus sustitutos más baratos
  // mientras eso baje el total. El resultado trae cabe (si entra en el
  // presupuesto), el total más barato posible y qué se sustituyó y cuánto
  // se ahorró. Si ni con todos los sustitutos baratos entra, cabe es false
  // y las líneas son la versión más barata, para que el asistente diga el
  // mínimo real en vez de inventar un total.
  recipeLines(recetaId, personas, { presupuestoMax = null } = {}) {
    const receta = MarketStore.findRecipe(recetaId);
    if (!receta) return MarketStore.refusal(`No hay una receta con el id "${recetaId}".`, "recetaId");
    if (!Number.isInteger(personas) || personas < 1 || personas > 20) {
      return MarketStore.refusal("Dime para cuántas personas, de 1 a 20.", "personas");
    }
    if (presupuestoMax !== null && (typeof presupuestoMax !== "number" || !Number.isFinite(presupuestoMax) || presupuestoMax <= 0)) {
      return MarketStore.refusal("Dime un presupuesto en pesos, mayor que 0.", "presupuestoMax");
    }
    // Primero se resuelve cada ingrediente (con sustituto por falta de
    // stock si hace falta); después, si hay presupuesto, se abarata.
    const resuelto = this.resolveRecipeLines(receta, personas);
    if (!resuelto.ok) return resuelto;
    let { lineas, sustituciones } = resuelto;
    let total = lineas.reduce((suma, l) => suma + l.totalLinea, 0);
    if (presupuestoMax !== null && total > presupuestoMax) {
      for (const linea of lineas) {
        if (total <= presupuestoMax) break;
        if (linea.sustituido) continue;
        const ing = receta.ingredientes.find((i) => i.productoId === linea.productoId);
        if (!ing || !ing.sustituto) continue;
        const sustituto = MarketStore.findProduct(ing.sustituto);
        if (!sustituto || sustituto.precio >= linea.precioUnitario) continue;
        const cantidad = MarketStore.cantidadReceta(ing, personas);
        if (cantidad > sustituto.existencias) continue;
        const totalNuevo = Math.round(sustituto.precio * cantidad);
        sustituciones.push({
          de: linea.nombre,
          a: sustituto.nombre,
          ahorro: linea.totalLinea - totalNuevo,
          motivo: "presupuesto",
        });
        total -= linea.totalLinea - totalNuevo;
        Object.assign(linea, {
          productoId: sustituto.id,
          nombre: sustituto.nombre,
          puesto: MarketStore.findPuesto(sustituto.puestoId).nombre,
          precioUnitario: sustituto.precio,
          totalLinea: totalNuevo,
          totalLineaTexto: MarketStore.money(totalNuevo),
          sustituido: true,
          sustituyeA: linea.nombre,
        });
      }
    }
    return {
      ok: true,
      receta: receta.nombre,
      personas,
      lineas,
      total,
      totalTexto: MarketStore.money(total),
      presupuestoMax,
      cabe: presupuestoMax === null || total <= presupuestoMax,
      sustituciones,
    };
  }

  // Resolver las líneas de una receta: cantidad por ingrediente, con
  // sustituto por falta de stock cuando la receta trae uno que cubre.
  resolveRecipeLines(receta, personas) {
    const lineas = [];
    const sustituciones = [];
    for (const ing of receta.ingredientes) {
      const item = MarketStore.findProduct(ing.productoId);
      if (!item) return MarketStore.refusal(`La receta pide "${ing.productoId}" y el mercado no lo tiene.`, "recetaId");
      const cantidad = MarketStore.cantidadReceta(ing, personas);
      if (cantidad <= item.existencias) {
        lineas.push(this.recipeLine(item, cantidad));
        continue;
      }
      // No alcanza: probar el sustituto de la receta, si lo trae y cubre.
      const sustituto = ing.sustituto ? MarketStore.findProduct(ing.sustituto) : null;
      if (sustituto && cantidad <= sustituto.existencias) {
        const linea = this.recipeLine(sustituto, cantidad);
        linea.sustituido = true;
        linea.sustituyeA = item.nombre;
        lineas.push(linea);
        sustituciones.push({
          de: item.nombre,
          a: sustituto.nombre,
          ahorro: Math.round(item.precio * cantidad) - linea.totalLinea,
          motivo: "stock",
        });
        continue;
      }
      return MarketStore.refusal(`De ${item.nombre} solo quedan ${item.existencias} ${item.unidad} hoy.`, "existencias");
    }
    return { ok: true, lineas, sustituciones };
  }

  // Una línea de receta para un producto y una cantidad ya calculados.
  recipeLine(item, cantidad) {
    const totalLinea = Math.round(item.precio * cantidad);
    return {
      productoId: item.id, nombre: item.nombre, puesto: MarketStore.findPuesto(item.puestoId).nombre,
      unidad: item.unidad, cantidad, precioUnitario: item.precio,
      totalLinea, totalLineaTexto: MarketStore.money(totalLinea),
      sustituido: false,
    };
  }

  // Sugerir qué falta para completar una receta con lo que ya hay en el
  // carrito. Si el carrito tiene 2 o más ingredientes de una receta, se
  // deduce para cuántas personas es (mediana de cantidad/porPersona) y se
  // ofrecen los que faltan, escalados a esas personas y solo si hay stock.
  // No cambia nada: solo sugiere.
  suggestCompletions() {
    const sugerencias = [];
    for (const receta of RECETAS) {
      const presentes = [];
      const faltan = [];
      for (const ing of receta.ingredientes) {
        if (this.cart.has(ing.productoId)) presentes.push(ing);
        else faltan.push(ing);
      }
      if (presentes.length < 2 || !faltan.length) continue;
      const porPersona = presentes
        .map((ing) => this.cart.get(ing.productoId) / ing.porPersona)
        .sort((a, b) => a - b);
      const mediana = porPersona[Math.floor(porPersona.length / 2)];
      const personas = Math.min(20, Math.max(1, Math.round(mediana)));
      const lineasFaltan = [];
      let totalFaltante = 0;
      for (const ing of faltan) {
        const item = MarketStore.findProduct(ing.productoId);
        if (!item) continue;
        const cantidad = MarketStore.cantidadReceta(ing, personas);
        if (cantidad > item.existencias) continue;
        const linea = this.recipeLine(item, cantidad);
        lineasFaltan.push(linea);
        totalFaltante += linea.totalLinea;
      }
      if (!lineasFaltan.length) continue;
      sugerencias.push({
        receta: receta.nombre,
        recetaId: receta.id,
        personas,
        faltan: lineasFaltan,
        totalFaltante,
        totalFaltanteTexto: MarketStore.money(totalFaltante),
      });
    }
    return { ok: true, sugerencias };
  }

  // Revisar líneas de carrito sin cambiar nada.
  static checkLines(lineas) {
    if (!Array.isArray(lineas) || lineas.length === 0) {
      return MarketStore.refusal("Dime al menos un producto.", "lineas");
    }
    const seen = new Set();
    for (const linea of lineas) {
      const item = MarketStore.findProduct(linea.id);
      if (!item) return MarketStore.refusal(`El mercado no tiene un producto con el id "${linea.id}".`, "id");
      if (seen.has(linea.id)) return MarketStore.refusal("Lista cada producto una sola vez.", "id");
      seen.add(linea.id);
      const cantidad = linea.cantidad;
      if (typeof cantidad !== "number" || !Number.isFinite(cantidad) || cantidad < 0) {
        return MarketStore.refusal("Cada cantidad debe ser un número de 0 o más.", "cantidad");
      }
      if ((item.unidad === "pza" || item.unidad === "manojo") && !Number.isInteger(cantidad)) {
        return MarketStore.refusal(`${item.nombre} se vende por ${item.unidad}, en números enteros.`, "cantidad");
      }
      if (cantidad > item.existencias) {
        return MarketStore.refusal(`De ${item.nombre} solo quedan ${item.existencias} ${item.unidad} hoy.`, "cantidad");
      }
    }
    return null;
  }

  setQuantities(lineas) {
    const refused = MarketStore.checkLines(lineas);
    if (refused !== null) return refused;
    for (const linea of lineas) {
      const item = MarketStore.findProduct(linea.id);
      const cantidad = (item.unidad === "kg" || item.unidad === "L")
        ? Math.round(linea.cantidad * 10) / 10
        : linea.cantidad;
      if (cantidad) this.cart.set(linea.id, cantidad);
      else this.cart.delete(linea.id);
    }
    this.version += 1;
    this.savePersistedCart();
    return { ok: true, carrito: this.cartState() };
  }

  addItem(id, cantidad) {
    const item = MarketStore.findProduct(id);
    if (!item) return MarketStore.refusal(`El mercado no tiene un producto con el id "${id}".`, "id");
    if (typeof cantidad !== "number" || !Number.isFinite(cantidad) || cantidad <= 0) {
      return MarketStore.refusal("Agrega al menos un poco, como número mayor que 0.", "cantidad");
    }
    return this.setQuantities([{ id, cantidad: (this.cart.get(id) || 0) + cantidad }]);
  }

  // Comprobación de solo lectura del pedido: la usa el diálogo de
  // confirmación antes de ejecutar nada.
  checkOrder(detalles = {}) {
    if (!this.cart.size) {
      return MarketStore.refusal("Tu carrito está vacío. Agrega algo para pedir.", "carrito");
    }
    if (detalles.expectedVersion !== this.version) {
      return MarketStore.refusal("El carrito cambió desde que se leyó. Vuelve a leerlo y confírmalo con el visitante antes de pedir.", "expectedVersion");
    }
    const nombre = String(detalles.customerName || "").trim();
    if (!nombre) return MarketStore.refusal("Dime tu nombre para el pedido.", "customerName");
    if (nombre.length > 80) return MarketStore.refusal("El nombre es muy largo (máximo 80 caracteres).", "customerName");
    if (detalles.fulfillment !== "pickup" && detalles.fulfillment !== "delivery") {
      return MarketStore.refusal("Elige recoger en el mercado o a domicilio.", "fulfillment");
    }
    const delivery = detalles.fulfillment === "delivery";
    const direccion = delivery ? String(detalles.address || "").trim() : "";
    if (delivery && !direccion) {
      return MarketStore.refusal("Dime la dirección para el reparto a domicilio.", "address");
    }
    if (direccion.length > 200) return MarketStore.refusal("La dirección es muy larga (máximo 200 caracteres).", "address");
    const abierto = MarketStore.openNow();
    if (!abierto.abierto) return MarketStore.refusal(abierto.motivo, "horario");
    return {
      ok: true,
      nombre,
      fulfillment: detalles.fulfillment,
      direccion,
      destino: delivery ? `A domicilio en ${direccion} (reparto con QroReparto)` : "Recoger en Mercado La Canasta",
      articulos: this.cartLines(),
      subtotal: this.cartTotal(),
      subtotalTexto: MarketStore.money(this.cartTotal()),
    };
  }

  // Pedido demo: no se cobra, no se envía a ningún lado, se borra al recargar.
  placeOrder(detalles = {}) {
    const check = this.checkOrder(detalles);
    if (!check.ok) return check;
    this.orderCount += 1;
    const pedido = {
      folio: `MQ-${4821 + (this.orderCount - 1)}`,
      cliente: check.nombre,
      entrega: check.fulfillment,
      direccion: check.direccion,
      destino: check.destino,
      articulos: check.articulos,
      subtotal: check.subtotal,
      subtotalTexto: check.subtotalTexto,
      // El reparto NO está incluido en este total: se cotiza y se reserva
      // aparte con QroReparto. null (no 0) para que nunca parezca gratis.
      envio: null,
      envioTexto: null,
      total: check.subtotal,
      totalTexto: check.subtotalTexto,
      estado: "demo",
      fecha: MarketStore.now().toISOString(),
    };
    this.latestOrder = pedido;
    this.latestFolio = pedido.folio;
    this.cart.clear();
    this.version += 1;
    this.savePersistedCart();
    return { ok: true, pedido: JSON.parse(JSON.stringify(pedido)), carrito: this.cartState() };
  }
}
