chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'AI_BUBBLE_GENERATE') {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 15000);

    fetch('http://localhost:3001/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: msg.prompt, context: msg.context }),
      signal: controller.signal
    })
      .then(r => r.json())
      .then((data) => {
        clearTimeout(t);
        console.log('[AI W3X] Risposta dal server:', data);
        const safeText =
          (typeof data?.text === 'string' && data.text.trim().length > 0)
            ? data.text
            : (typeof data === 'string' ? data : JSON.stringify(data, null, 2));
        sendResponse({ ok: true, data: { text: safeText } });
      })
      .catch(err => {
        console.error('[AI W3X] Errore fetch:', err);
        sendResponse({ ok: false, error: String(err) });
      });

    return true; // mantiene aperto il canale finché non chiamiamo sendResponse
  }
});
