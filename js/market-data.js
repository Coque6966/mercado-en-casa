// Mercado en Casa — datos del mercado (ficticio, demostración).
// Precios en MXN, enteros. Todo vive aquí: el catálogo, las recetas y los
// horarios. Las instrucciones de los agentes NO copian estos datos: los leen
// con website_get_market_state / website_search_products.

export const MERCADO = {
  nombre: "Mercado en Casa",
  mercado: "Mercado La Canasta",
  ciudad: "Querétaro, México",
  direccion: "Calle de la Canasta 123, Centro, Querétaro",
  telefono: "(442) 123 4567",
  // Teléfono y dirección ficticios, solo para la demostración.
  socio: {
    nombre: "QroReparto",
    url: "https://coque6966.github.io/qro-reparto/",
    red: "https://coque6966.github.io/qro-reparto/qro_reparto",
  },
};

// Horario del mercado: lunes a sábado 7:00–18:00, domingo 7:00–15:00.
export const HORARIO = {
  entreSemana: { abre: 7, cierra: 18 },
  domingo: { abre: 7, cierra: 15 },
};

export const PUESTOS = [
  { id: "donamary", nombre: "Frutas y Verduras Doña Mary", categoria: "verduras", local: "Local 12", descripcion: "Fruta y verdura fresca del día, del campo queretano." },
  { id: "buencorte", nombre: "Carnicería El Buen Corte", categoria: "carnes", local: "Local 5", descripcion: "Carne de res, cerdo y pollo, cortada al momento." },
  { id: "espiga", nombre: "Tortillería La Espiga", categoria: "tortillas", local: "Local 8", descripcion: "Tortillas de maíz y de harina, hechas a mano cada mañana." },
  { id: "pollofresco", nombre: "Pollería Pollo Fresco", categoria: "polleria", local: "Local 3", descripcion: "Pollo fresco y huevo del día." },
  { id: "jardin", nombre: "Flores y Hierbas El Jardín", categoria: "flores", local: "Local 15", descripcion: "Ramos, hierbas de olor y flores de temporada." },
  { id: "esquina", nombre: "Abarrotes La Esquina", categoria: "abarrotes", local: "Local 20", descripcion: "Granos, aceite y lo básico de la despensa." },
];

export const CATEGORIAS = [
  { id: "todos", es: "Todos", en: "All" },
  { id: "verduras", es: "Frutas y verduras", en: "Fruits and vegetables" },
  { id: "carnes", es: "Carnes", en: "Meats" },
  { id: "tortillas", es: "Tortillas", en: "Tortillas" },
  { id: "polleria", es: "Pollería", en: "Poultry" },
  { id: "flores", es: "Flores y hierbas", en: "Flowers and herbs" },
  { id: "abarrotes", es: "Abarrotes", en: "Groceries" },
];

// Producto: precio en MXN por unidad. existencias: lo que hay hoy en el puesto.
export const PRODUCTOS = [
  // Doña Mary — frutas y verduras
  { id: "jitomate", nombre: "Jitomate saladet", puestoId: "donamary", unidad: "kg", precio: 28, existencias: 40, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Jitomate saladet, ideal para salsa." },
  { id: "cebolla", nombre: "Cebolla blanca", puestoId: "donamary", unidad: "kg", precio: 24, existencias: 40, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Cebolla blanca, dulce y firme." },
  { id: "limon", nombre: "Limón", puestoId: "donamary", unidad: "kg", precio: 32, existencias: 35, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Limón verde, mucho jugo." },
  { id: "calabaza", nombre: "Calabaza", puestoId: "donamary", unidad: "kg", precio: 18, existencias: 25, temporada: true, etiquetas: ["sin gluten", "vegano"], descripcion: "Calabaza de temporada, en su mejor precio del mes." },
  { id: "chayote", nombre: "Chayote", puestoId: "donamary", unidad: "kg", precio: 14, existencias: 25, temporada: true, etiquetas: ["sin gluten", "vegano"], descripcion: "Chayote tierno, para caldo." },
  { id: "rabanos", nombre: "Rábanos", puestoId: "donamary", unidad: "manojo", precio: 15, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Manojo de rábanos frescos." },
  { id: "lechuga", nombre: "Lechuga", puestoId: "donamary", unidad: "pza", precio: 18, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Lechuga fresca, por pieza." },
  { id: "cilantro", nombre: "Cilantro", puestoId: "donamary", unidad: "manojo", precio: 10, existencias: 40, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Manojo de cilantro." },
  { id: "chile-verde", nombre: "Chile verde", puestoId: "donamary", unidad: "kg", precio: 36, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Chile verde, picoso pero no tanto." },
  { id: "aguacate", nombre: "Aguacate", puestoId: "donamary", unidad: "kg", precio: 55, existencias: 20, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Aguacate Hass, para comer hoy." },
  { id: "ejotes", nombre: "Ejotes", puestoId: "donamary", unidad: "kg", precio: 22, existencias: 20, temporada: true, etiquetas: ["sin gluten", "vegano"], descripcion: "Ejotes tiernos de temporada." },
  // El Buen Corte — carnes
  { id: "pierna-cerdo", nombre: "Pierna de cerdo", puestoId: "buencorte", unidad: "kg", precio: 120, existencias: 25, temporada: false, etiquetas: ["sin gluten"], descripcion: "Pierna de cerdo, para pozole o carnitas." },
  { id: "bistec-res", nombre: "Bistec de res", puestoId: "buencorte", unidad: "kg", precio: 185, existencias: 15, temporada: false, etiquetas: ["sin gluten"], descripcion: "Bistec de res, suave." },
  { id: "pollo-entero", nombre: "Pollo entero", puestoId: "buencorte", unidad: "kg", precio: 62, existencias: 20, temporada: false, etiquetas: ["sin gluten"], descripcion: "Pollo entero fresco." },
  { id: "pechuga", nombre: "Pechuga de pollo", puestoId: "buencorte", unidad: "kg", precio: 95, existencias: 20, temporada: false, etiquetas: ["sin gluten"], descripcion: "Pechuga sin hueso." },
  { id: "queso-oaxaca", nombre: "Queso Oaxaca", puestoId: "buencorte", unidad: "kg", precio: 150, existencias: 15, temporada: false, etiquetas: ["sin gluten", "vegetariano"], descripcion: "Queso Oaxaca, se deshebra bonito." },
  // La Espiga — tortillas
  { id: "tortillas-maiz", nombre: "Tortillas de maíz", puestoId: "espiga", unidad: "kg", precio: 28, existencias: 50, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Tortillas de maíz, recién hechas." },
  { id: "tortillas-harina", nombre: "Tortillas de harina", puestoId: "espiga", unidad: "kg", precio: 36, existencias: 40, temporada: false, etiquetas: ["vegetariano"], descripcion: "Tortillas de harina, suaves." },
  { id: "masa", nombre: "Masa de maíz", puestoId: "espiga", unidad: "kg", precio: 22, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Masa lista para tamales o gorditas." },
  // Pollo Fresco
  { id: "huevo", nombre: "Huevo", puestoId: "pollofresco", unidad: "kg", precio: 48, existencias: 40, temporada: false, etiquetas: ["sin gluten", "vegetariano"], descripcion: "Huevo fresco del día." },
  { id: "pollo-rostizado", nombre: "Pollo rostizado", puestoId: "pollofresco", unidad: "pza", precio: 110, existencias: 12, temporada: false, etiquetas: ["sin gluten"], descripcion: "Pollo rostizado, listo para comer." },
  // El Jardín — flores y hierbas
  { id: "ramo-flores", nombre: "Ramo de flores", puestoId: "jardin", unidad: "pza", precio: 80, existencias: 15, temporada: false, etiquetas: [], descripcion: "Ramo de flores de temporada." },
  { id: "hierbabuena", nombre: "Hierbabuena", puestoId: "jardin", unidad: "manojo", precio: 12, existencias: 25, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Manojo de hierbabuena." },
  { id: "epazote", nombre: "Epazote", puestoId: "jardin", unidad: "manojo", precio: 10, existencias: 25, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Manojo de epazote, para el caldo y los frijoles." },
  // La Esquina — abarrotes
  { id: "maiz-pozolero", nombre: "Maíz pozolero", puestoId: "esquina", unidad: "kg", precio: 28, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Maíz pozolero, precocido." },
  { id: "frijol", nombre: "Frijol", puestoId: "esquina", unidad: "kg", precio: 38, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Frijol bayo." },
  { id: "arroz", nombre: "Arroz", puestoId: "esquina", unidad: "kg", precio: 32, existencias: 30, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Arroz blanco." },
  { id: "aceite", nombre: "Aceite vegetal", puestoId: "esquina", unidad: "L", precio: 65, existencias: 20, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Aceite vegetal, por litro." },
  { id: "sal", nombre: "Sal", puestoId: "esquina", unidad: "kg", precio: 18, existencias: 40, temporada: false, etiquetas: ["sin gluten", "vegano"], descripcion: "Sal de mesa." },
];

// Recetas: cantidades por persona. El recetario escala por número de personas
// y resuelve todo con productos del catálogo.
//
// "sustituto" (opcional): producto del catálogo que sirve para el mismo plato
// cuando el ingrediente no alcanza o cuando el visitante pide ajustar el
// presupuesto. Solo se pone donde el sustituto es real para ese plato
// (pozole de pollo, caldo con pechuga, calabaza por chayote y al revés):
// donde no hay un sustituto sensato, no se inventa ninguno y el recetario
// dice que no hay.
export const RECETAS = [
  {
    id: "pozole-verde",
    nombre: "Pozole verde",
    porcionesBase: 4,
    preparacion: "Se cuece el maíz con la pierna de cerdo; se sirve con rábanos, lechuga, limón, cilantro y chile verde.",
    ingredientes: [
      { productoId: "maiz-pozolero", porPersona: 0.17, unidad: "kg" },
      { productoId: "pierna-cerdo", porPersona: 0.13, unidad: "kg", sustituto: "pollo-entero" },
      { productoId: "rabanos", porPersona: 0.17, unidad: "manojo" },
      { productoId: "lechuga", porPersona: 0.33, unidad: "pza" },
      { productoId: "limon", porPersona: 0.17, unidad: "kg" },
      { productoId: "cilantro", porPersona: 0.17, unidad: "manojo" },
      { productoId: "chile-verde", porPersona: 0.08, unidad: "kg" },
    ],
  },
  {
    id: "caldo-pollo",
    nombre: "Caldo de pollo",
    porcionesBase: 4,
    preparacion: "Se cuece el pollo con cebolla, chayote y calabaza; se sirve con cilantro y limón.",
    ingredientes: [
      { productoId: "pollo-entero", porPersona: 0.25, unidad: "kg", sustituto: "pechuga" },
      { productoId: "cebolla", porPersona: 0.08, unidad: "kg" },
      { productoId: "chayote", porPersona: 0.15, unidad: "kg", sustituto: "calabaza" },
      { productoId: "calabaza", porPersona: 0.15, unidad: "kg", sustituto: "chayote" },
      { productoId: "cilantro", porPersona: 0.17, unidad: "manojo" },
      { productoId: "limon", porPersona: 0.08, unidad: "kg" },
    ],
  },
  {
    id: "salsa-verde",
    nombre: "Salsa verde para tacos",
    porcionesBase: 4,
    preparacion: "Se muele el chile verde con cebolla, cilantro y limón; se sazona con sal.",
    ingredientes: [
      { productoId: "chile-verde", porPersona: 0.08, unidad: "kg" },
      { productoId: "cebolla", porPersona: 0.08, unidad: "kg" },
      { productoId: "cilantro", porPersona: 0.17, unidad: "manojo" },
      { productoId: "limon", porPersona: 0.08, unidad: "kg" },
      { productoId: "sal", porPersona: 0.05, unidad: "kg" },
    ],
  },
];

// Textos de la interfaz, en los dos idiomas.
export const STRINGS = {
  es: {
    tagline: "El mercado de Querétaro, a tu casa.",
    hero: "Pregunta qué hay, arma tu carrito en varios puestos y pide a domicilio. En español, como hablas en el mercado.",
    ejemplo1: "Hazme pozole para 6",
    ejemplo2: "¿Qué hay de temporada?",
    ejemplo3: "Pídelo a domicilio",
    catalogo: "Los puestos",
    buscar: "Buscar en el mercado…",
    carrito: "Tu carrito",
    carritoVacio: "Tu carrito está vacío.",
    subtotal: "Subtotal",
    pedir: "Pedir",
    comoFunciona: "¿Cómo funciona?",
    paso1: "1. Pregunta o busca",
    paso1t: "Pregúntale al asistente o busca en los puestos qué hay y cuánto cuesta.",
    paso2: "2. Arma tu carrito",
    paso2t: "Agrega productos de varios puestos en un solo carrito.",
    paso3: "3. Recoge o pide reparto",
    paso3t: "Recógelo en el mercado o pide el reparto con QroReparto.",
    avisoDemo: "Pedidos de demostración: no se cobra ni se envía nada real.",
    encuentranos: "Encuéntranos",
    horarios: "Horarios",
    horarioTexto: "Lunes a sábado de 7:00 a 18:00 · Domingo de 7:00 a 15:00 (hora de Querétaro, America/Mexico_City)",
    asistente: "Pregúntale al mercado",
    asistenteTexto: "El asistente responde qué hay y cuánto cuesta, arma la lista de una receta y toma tu pedido. Para hablar necesita tu clave propia de OpenRouter, Gemini, Groq u Otari (la pones tú en ⚙ AI model settings; Otari puede requerir facturación, no es gratis).",
    asistenteNota: "Tu clave se guarda en tu navegador y se envía solo al proveedor de IA que elijas; este sitio estático no tiene un servidor que la reciba. Tus mensajes y los datos que lee esta página también van a ese proveedor. Tú confirmas todo lo que no se puede deshacer antes de que pase.",
    nombre: "Tu nombre",
    entrega: "¿Cómo lo quieres?",
    recoger: "Recoger en el mercado",
    domicilio: "A domicilio (con QroReparto)",
    direccion: "Dirección (solo a domicilio)",
    confirmarPedido: "Confirmar pedido demo",
    pedidoListo: "Pedido listo",
    pie: "Sitio de demostración para el Open Agentic Web Challenge. Código abierto (MIT). Precios en MXN. Nada de lo que pidas aquí es un pedido real.",
    agregar: "Agregar",
    quitar: "Quitar",
    verCarrito: "Ver carrito",
    manualCta: "Comprar sin clave de IA",
    manualNota: "Sin clave puedes ver el catálogo, llenar tu carrito y hacer el pedido demo a mano.",
    repartoAparte: "Reparto aparte: el subtotal del mercado no incluye el envío. QroReparto lo cotiza por colonia (desde $25).",
    datosFicticios: "Datos ficticios de demostración: mercado, dirección, teléfono, precios y existencias no son reales.",
    horarioAbierto: "Abierto ahora según la hora de Querétaro (America/Mexico_City).",
    horarioCerrado: "Fuera de horario según la hora de Querétaro (America/Mexico_City). Puedes explorar la demo; el pedido demo se confirma dentro del horario.",
    cotizarReparto: "Cotizar el reparto con mi folio y bolsas",
    temporada: "De temporada",
    porUnidad: "por",
  },
  en: {
    tagline: "The Querétaro market, at your home.",
    hero: "Ask what's fresh, fill one cart across several stalls, and order delivery. In plain language, like at the market.",
    ejemplo1: "Make pozole for 6",
    ejemplo2: "What's in season?",
    ejemplo3: "Order delivery",
    catalogo: "The stalls",
    buscar: "Search the market…",
    carrito: "Your cart",
    carritoVacio: "Your cart is empty.",
    subtotal: "Subtotal",
    pedir: "Order",
    comoFunciona: "How it works",
    paso1: "1. Ask or browse",
    paso1t: "Ask the assistant or browse the stalls to see what's fresh and what it costs.",
    paso2: "2. Fill your cart",
    paso2t: "Add products from several stalls to a single cart.",
    paso3: "3. Pick up or get delivery",
    paso3t: "Pick it up at the market or ask QroReparto to deliver it.",
    avisoDemo: "Demo orders: nothing is charged and nothing is really sent.",
    encuentranos: "Find us",
    horarios: "Hours",
    horarioTexto: "Monday to Saturday 7:00–18:00 · Sunday 7:00–15:00 (Querétaro time, America/Mexico_City)",
    asistente: "Ask the market",
    asistenteTexto: "The assistant tells you what's fresh and what it costs, builds a recipe's shopping list, and takes your order. To chat it needs your own OpenRouter, Gemini, Groq or Otari key (you add it in ⚙ AI model settings; Otari may require billing — it is not free).",
    asistenteNota: "Your key stays in your browser and is sent only to the AI provider you choose; this static site has no server to receive it. Your messages and the data this page reads also go to that provider. You confirm anything that cannot be undone before it happens.",
    nombre: "Your name",
    entrega: "How do you want it?",
    recoger: "Pick up at the market",
    domicilio: "Delivery (with QroReparto)",
    direccion: "Address (delivery only)",
    confirmarPedido: "Confirm demo order",
    pedidoListo: "Order ready",
    pie: "Demo site for the Open Agentic Web Challenge. Open source (MIT). Prices in MXN. Nothing you order here is a real order.",
    agregar: "Add",
    quitar: "Remove",
    verCarrito: "View cart",
    manualCta: "Shop manually — no AI key needed",
    manualNota: "Without a key you can browse the catalog, fill your cart, and place the demo order manually.",
    repartoAparte: "Delivery is separate: the market subtotal does not include delivery. QroReparto quotes it by neighborhood (from $25).",
    datosFicticios: "Fictitious demo data: the market, address, phone, prices, and stock are not real.",
    horarioAbierto: "Open now in Querétaro time (America/Mexico_City).",
    horarioCerrado: "Outside opening hours in Querétaro time (America/Mexico_City). You can explore the demo; demo orders are confirmed during opening hours.",
    cotizarReparto: "Quote delivery with my order number and bags",
    temporada: "In season",
    porUnidad: "per",
  },
};
