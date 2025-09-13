(() => {
  // src/inject/bubble.ts
  var root = document.createElement("div");
  root.className = "ai-bubble";
  var btn = document.createElement("button");
  btn.className = "ai-bubble_btn";
  btn.title = "AI Assistant";
  btn.textContent = "AI";
  var panel = document.createElement("div");
  panel.className = "ai-bubble_panel";
  panel.style.display = "none";
  var ta = document.createElement("textarea");
  ta.className = "ai-bubble_textarea";
  ta.placeholder = 'Scrivi qui\u2026 es: "Rispondi a questo"';
  var actions = document.createElement("div");
  actions.className = "ai-bubble_actions";
  var send = document.createElement("button");
  send.textContent = "Genera";
  var copy = document.createElement("button");
  copy.textContent = "Copia";
  var out = document.createElement("div");
  out.className = "ai-bubble_output";
  out.textContent = "";
  actions.appendChild(copy);
  actions.appendChild(send);
  panel.appendChild(ta);
  panel.appendChild(actions);
  panel.appendChild(out);
  root.appendChild(btn);
  root.appendChild(panel);
  document.body.appendChild(root);
  btn.addEventListener("click", () => {
    panel.style.display = panel.style.display === "none" ? "block" : "none";
    if (panel.style.display === "block") ta.focus();
  });
  send.addEventListener("click", () => {
    const prompt = ta.value.trim() || "Riassumi e genera una risposta al contenuto selezionato o della pagina.";
    out.textContent = "Generazione in corso\u2026";
    window.postMessage({ type: "AI_BUBBLE_GENERATE", prompt }, "*");
  });
  copy.addEventListener("click", async () => {
    if (!out.textContent) return;
    await navigator.clipboard.writeText(out.textContent);
    copy.textContent = "Copiato!";
    setTimeout(() => copy.textContent = "Copia", 1200);
  });
  window.addEventListener("message", (ev) => {
    if (ev?.data?.type === "AI_BUBBLE_RESULT") {
      const res = ev.data.payload;
      if (res?.ok) {
        out.textContent = res.data?.text || "(nessun testo)";
      } else {
        out.textContent = "Errore: " + (res?.error || "sconosciuto");
      }
    }
  });
})();
