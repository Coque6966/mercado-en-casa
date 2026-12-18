// Monta el asistente dentro de la página de Mercado en Casa.
//   <script type="module" src="site.js"></script>
// La página necesita la sección del asistente (assistant-section) con
// #assistant-status y #agent-app. Sin el asistente, la página sigue sirviendo.
import { App } from "./script.js";

export class AssistantMount {
  // Primer mensaje del chat cuando el visitante ya tiene clave, en el idioma
  // de la interfaz.
  static get GREETING() {
    return (App.page ? App.page.idioma : "es") === "en"
      ? "Hello! I can tell you what's fresh and what it costs, build a recipe's shopping list for you, fill your cart across several stalls, and take your demo order — including delivery with QroReparto. What do you need today?"
      : "¡Hola! Te digo qué hay y cuánto cuesta, te armo la lista de una receta, lleno tu carrito en varios puestos y tomo tu pedido demo, incluido el reparto con QroReparto. ¿Qué necesitas hoy?";
  }

  // Palabras del diálogo de confirmación para cada acción irreversible.
  // Cada botón se llama por lo que hace, para que "Cancelar" nunca tenga
  // dos significados.
  static DIALOGS = {
    place_demo_order: {
      title: "¿Hacemos este pedido demo?",
      sentence: "Es un pedido de demostración: no se cobra nada ni se envía nada real.",
      confirm: "Hacer el pedido demo",
      decline: "No pedir todavía",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      const needsKey = !booted.engine.mockLLM
        && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      const en = App.page && App.page.idioma === "en";
      status.textContent = needsKey
        ? (en
          ? "The assistant needs your own AI provider key. Add it in ⚙ AI model settings below — or use the manual page above with no key."
          : "El asistente necesita tu clave propia de proveedor de IA. Agrégala en ⚙ AI model settings abajo, o usa la página manual de arriba sin clave.")
        : (en ? "Assistant connected to this page." : "Asistente conectado a esta página.");
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      // La página debe seguir funcionando sin el asistente.
      status.textContent = App.page && App.page.idioma === "en"
        ? "The assistant could not load. You can use the manual page directly, with no AI key."
        : "El asistente no pudo cargar. Puedes usar la página manual directamente, sin clave de IA.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // La acción de un socio puede tener el mismo nombre que una de esta
    // página: esa recibe el diálogo del runtime, que nombra el origen del
    // socio, y la comprobación de esta página nunca corre.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) return;
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) return;
    title.tabIndex = -1;
    title.focus();
  }

  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static reviewDetails(action, args) {
    if (action === "place_demo_order") {
      const check = App.store.checkOrder(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      const detalles = {
        Artículos: check.articulos.map((l) => `${l.cantidad} ${l.unidad} × ${l.nombre} — ${l.totalLineaTexto}`).join("; "),
        Total: check.subtotalTexto,
        Nombre: check.nombre,
        Entrega: check.destino,
      };
      // A domicilio el total es solo el subtotal del mercado: el reparto se
      // cotiza aparte con QroReparto y no está incluido.
      if (check.fulfillment === "delivery") {
        detalles.Reparto = "No incluido en este total — se cotiza aparte con QroReparto (desde $25 según la colonia).";
      }
      return detalles;
    }
    return {};
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Arranca solo en el navegador. Los tests de Node importan este archivo para
// revisar las palabras del diálogo.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
