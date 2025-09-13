// Script iniettato nella pagina (shadow DOM) per UI bubble
const root = document.createElement('div');
root.className = 'ai-bubble';


const btn = document.createElement('button');
btn.className = 'ai-bubble_btn';
btn.title = 'AI Assistant';
btn.textContent = 'AI';


const panel = document.createElement('div');
panel.className = 'ai-bubble_panel';
panel.style.display = 'none';


const ta = document.createElement('textarea');
ta.className = 'ai-bubble_textarea';
ta.placeholder = 'Scrivi qui… es: "Rispondi a questo"';


const actions = document.createElement('div');
actions.className = 'ai-bubble_actions';


const send = document.createElement('button');
send.textContent = 'Genera';
const copy = document.createElement('button');
copy.textContent = 'Copia';


const out = document.createElement('div');
out.className = 'ai-bubble_output';
out.textContent = '';


actions.appendChild(copy);
actions.appendChild(send);
panel.appendChild(ta);
panel.appendChild(actions);
panel.appendChild(out);


root.appendChild(btn);
root.appendChild(panel);
document.body.appendChild(root);


btn.addEventListener('click', () => {
panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
if (panel.style.display === 'block') ta.focus();
});


send.addEventListener('click', () => {
const prompt = ta.value.trim() || 'Riassumi e genera una risposta al contenuto selezionato o della pagina.';
out.textContent = 'Generazione in corso…';
window.postMessage({ type: 'AI_BUBBLE_GENERATE', prompt }, '*');
});


copy.addEventListener('click', async () => {
if (!out.textContent) return;
await navigator.clipboard.writeText(out.textContent);
copy.textContent = 'Copiato!';
setTimeout(() => (copy.textContent = 'Copia'), 1200);
});


window.addEventListener('message', (ev) => {
if (ev?.data?.type === 'AI_BUBBLE_RESULT') {
const res = ev.data.payload;
if (res?.ok) {
out.textContent = res.data?.text || '(nessun testo)';
} else {
out.textContent = 'Errore: ' + (res?.error || 'sconosciuto');
}
}
});