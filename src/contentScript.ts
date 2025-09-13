// contentScript.ts — Neon UI + keyboard-trap + Storico + Copia rapida + Minimize
// + Quickbar su selezione: Shift per attivare, poi STICKY per 15s (riappare automaticamente su nuova selezione)
(() => {
  const ROOT_ID = "__ai_bubble_root__";
  if (document.getElementById(ROOT_ID)) return;

  // ───── Storage Keys
  const K = {
    signature: 'ai_bubble_signature',
    autoSign: 'ai_bubble_autoSign',
    posX: 'ai_bubble_posX',
    posY: 'ai_bubble_posY',
    history: 'ai_bubble_history',
    collapsed: 'ai_bubble_collapsed',
  } as const;

  const DEFAULTS = { signature: 'Cordiali saluti,\nRaffaele', autoSign: true, posX: 16, posY: 16 };
  const HISTORY_LIMIT = 10;

  type HistItem = { id: string; ts: number; url: string; title: string; prompt: string; output: string };

  // ───── Settings helpers
  const getSettings = () => new Promise<{signature:string;autoSign:boolean}>(r=>{
    chrome.storage.sync.get([K.signature,K.autoSign],res=>r({
      signature: (typeof res[K.signature]==='string' && res[K.signature].trim())?res[K.signature]:DEFAULTS.signature,
      autoSign: (typeof res[K.autoSign]==='boolean')?res[K.autoSign]:DEFAULTS.autoSign,
    }));
  });
  const saveSettings = (next:{signature?:string;autoSign?:boolean})=>new Promise<void>(r=>{
    const p:Record<string,any>={};
    if(typeof next.signature==='string') p[K.signature]=next.signature;
    if(typeof next.autoSign==='boolean') p[K.autoSign]=next.autoSign;
    chrome.storage.sync.set(p,()=>r());
  });

  const getPos = () => new Promise<{x:number;y:number}>(r=>{
    chrome.storage.sync.get([K.posX,K.posY],res=>r({
      x: Number.isFinite(res[K.posX])?res[K.posX]:DEFAULTS.posX,
      y: Number.isFinite(res[K.posY])?res[K.posY]:DEFAULTS.posY
    }));
  });
  const savePos=(x:number,y:number)=>new Promise<void>(r=>chrome.storage.sync.set({[K.posX]:x,[K.posY]:y},()=>r()));

  const getCollapsed = () => new Promise<boolean>(r=>{
    chrome.storage.sync.get([K.collapsed], res => r(!!res[K.collapsed]));
  });
  const setCollapsed = (v:boolean) => new Promise<void>(r=>{
    chrome.storage.sync.set({[K.collapsed]: v}, ()=>r());
  });

  // ───── History helpers
  const getHistory = () => new Promise<HistItem[]>(r=>{
    chrome.storage.sync.get([K.history], res => {
      const list = Array.isArray(res[K.history]) ? res[K.history] as HistItem[] : [];
      r(list.slice(0, HISTORY_LIMIT));
    });
  });
  const setHistory = (list: HistItem[]) => new Promise<void>(r=>{
    chrome.storage.sync.set({[K.history]: list.slice(0, HISTORY_LIMIT)}, ()=>r());
  });
  const pushHistory = async (item: Omit<HistItem, 'id'|'ts'>) => {
    const list = await getHistory();
    const full: HistItem = { id: Math.random().toString(36).slice(2), ts: Date.now(), ...item };
    const next = [full, ...list].slice(0, HISTORY_LIMIT);
    await setHistory(next);
    return next;
  };
  const removeHistory = async (id: string) => {
    const list = await getHistory();
    const next = list.filter(i => i.id !== id);
    await setHistory(next);
    return next;
  };

  // ───── Host + Shadow
  const host = document.createElement('div');
  host.id = ROOT_ID;
  const shadow = host.attachShadow({mode:'open'});
  document.documentElement.appendChild(host);

  // ───── Keyboard / Click traps
  let bubbleHasFocus = false;

  function isFromBubble(ev: Event) {
    const t = ev.target as Node | null;
    const path = (ev as any).composedPath?.() as Node[] | undefined;
    return (!!t && shadow.contains(t)) || (!!path && path.includes(shadow));
  }

  function stopSiteShortcuts(ev: KeyboardEvent) {
    if (!bubbleHasFocus) return;
    ev.stopImmediatePropagation();
    ev.stopPropagation();
  }
  document.addEventListener('keydown', stopSiteShortcuts, true);
  document.addEventListener('keypress', stopSiteShortcuts, true);
  document.addEventListener('keyup', stopSiteShortcuts, true);

  shadow.addEventListener('click', (e) => { if (isFromBubble(e)) e.stopPropagation(); });
  shadow.addEventListener('focusin', () => { bubbleHasFocus = true; }, { capture: true });
  shadow.addEventListener('focusout', (ev: FocusEvent) => {
    const to = (ev.relatedTarget as Node | null) || (ev.composedPath?.()[0] as Node | null);
    bubbleHasFocus = !!(to && to instanceof Node && shadow.contains(to));
  }, { capture: true });

  // ───── Styles
  const css = document.createElement('style');
  css.textContent = `
  :host{all:initial}
  *,*::before,*::after{ box-sizing: border-box; }

  :root,:host{
    --bg: rgba(15,15,30,.55);
    --card: rgba(20,20,40,.55);
    --border: rgba(255,255,255,.12);
    --text: #e8ecff;
    --muted:#97a0c0;
    --chip:#1d1d3a;
    --glow1:#6ee7ff;
    --glow2:#7c4dff;
    --glow3:#00ffa6;
  }
  @media (prefers-color-scheme: light){
    :root,:host{ --bg: rgba(255,255,255,.6); --card: rgba(255,255,255,.65); --border: rgba(0,0,0,.08); --text:#0b1020; --muted:#506080; --chip:#eef1ff; }
  }
  @keyframes pop { from{transform:scale(.95);opacity:0} to{transform:scale(1);opacity:1} }
  @keyframes spin { to{ transform: rotate(360deg) } }

  .root{ position: fixed; z-index:2147483647; right:16px; bottom:16px; font-family: ui-sans-serif,system-ui,Segoe UI,Roboto,Arial; color:var(--text) }

  .fab{
    width:64px;height:64px;border-radius:18px;border:1px solid var(--border); backdrop-filter: blur(12px);
    background: radial-gradient(120% 120% at 100% 0%, var(--glow1)22%, transparent 45%), radial-gradient(120% 120% at 0% 100%, var(--glow2)25%, transparent 50%), var(--bg);
    box-shadow: 0 20px 60px rgba(0,0,0,.35), 0 0 24px #6ee7ff33, 0 0 36px #7c4dff22;
    display:flex;align-items:center;justify-content:center;cursor:pointer; user-select:none;
  }
  .fab svg{ width:28px;height:28px; fill:#fff }

  .dock{
    display:none; align-items:center; justify-content:center; cursor:pointer; user-select:none;
    width:32px; height:32px; border-radius:10px; border:1px solid var(--border); backdrop-filter: blur(10px);
    background: var(--card); box-shadow: 0 8px 22px rgba(0,0,0,.35);
  }
  .dock svg{ width:18px; height:18px; fill:#fff }

  .panel{
    position:absolute; right:0; bottom:76px; width:min(92vw, 460px); max-height:min(78vh, 560px);
    display:none; background: var(--card); border:1px solid var(--border); border-radius:18px;
    overflow: hidden;
    animation:pop .12s ease; box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 30px #6ee7ff22;
    backdrop-filter: blur(16px);
  }

  .head{ display:flex; gap:10px; align-items:center; justify-content:space-between; padding:10px 12px; border-bottom:1px solid var(--border) }
  .brand{ display:flex; gap:8px; align-items:center; font-weight:700 }
  .brand-dot{ width:10px;height:10px;border-radius:999px; background: radial-gradient(circle at 30% 30%, var(--glow3), var(--glow2)); box-shadow: 0 0 12px var(--glow3) }

  .head-actions{ display:flex; gap:8px; align-items:center }
  .iconbtn{
    width:28px; height:28px; display:flex; align-items:center; justify-content:center;
    border-radius:8px; border:1px solid var(--border); background: var(--bg); cursor:pointer;
  }
  .iconbtn svg{ width:16px; height:16px; fill:#fff }

  .chips{ display:flex; gap:8px; flex-wrap:wrap; max-width:100%; }
  .chip{
    font-size:12px; padding:7px 11px; border-radius:999px; border:1px solid var(--border); background: var(--chip);
    box-shadow: inset 0 0 0 1px #ffffff0a, 0 0 18px #00ffa60e; cursor:pointer; white-space:nowrap;
  }
  .chip:hover{ box-shadow: inset 0 0 0 1px #ffffff14, 0 0 24px #00ffa61a }

  .body{
    padding:12px; max-height: calc(min(78vh, 560px) - 56px);
    overflow-y:auto; overflow-x:hidden;
  }
  .body::-webkit-scrollbar{ width:8px; height:0 }
  .body::-webkit-scrollbar-thumb{ background: #ffffff22; border-radius:8px }

  .ta{
    width:100%; max-width:100%; min-height:100px; resize:vertical; padding:12px; border-radius:14px;
    border:1px solid var(--border); background: var(--bg); color:var(--text);
    box-shadow: inset 0 0 0 1px #ffffff0a, 0 0 40px #7c4dff17;
    display:block;
  }

  .ctrls{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:10px; max-width:100%; }
  .btn{
    padding:9px 13px; border-radius:12px; border:1px solid var(--border); background: var(--bg); color:var(--text);
    box-shadow: 0 2px 14px #00000033, inset 0 0 0 1px #ffffff0a;
    cursor:pointer; transition:.12s transform, .12s filter;
  }
  .btn:hover{ filter:brightness(1.05) }
  .btn:active{ transform: translateY(1px) }
  .btn.primary{
    background: linear-gradient(135deg, #6ee7ff 0%, #7c4dff 100%); color:#0a0d1a; border-color: transparent;
    box-shadow: 0 8px 22px #6ee7ff44, 0 8px 28px #7c4dff3a;
  }
  .toggle{ display:flex; align-items:center; gap:8px; font-size:12px; color:var(--muted); margin-right:auto }

  .out{
    white-space:pre-wrap; word-break:break-word;
    border:1px solid var(--border); border-radius:14px; padding:12px; margin-top:10px; background: var(--bg);
    box-shadow: inset 0 0 0 1px #ffffff0a; max-width:100%;
  }

  .history{ margin-top:12px; border-top:1px dashed var(--border); padding-top:10px }
  .history h4{ margin:0 0 8px; font-size:13px; color:var(--muted) }
  .hlist{ display:flex; flex-direction:column; gap:8px }
  .hitem{
    border:1px solid var(--border); border-radius:12px; background: var(--bg); padding:10px; display:grid;
    grid-template-columns: 1fr auto; gap:8px; align-items:start;
  }
  .hmeta{ font-size:12px; color:var(--muted); margin-bottom:4px }
  .hpreview{ font-size:12px; max-height:4.5em; overflow:hidden; }
  .hbtns{ display:flex; gap:6px }
  .hbtn{ font-size:12px; padding:5px 8px; border-radius:10px; border:1px solid var(--border); background:var(--card); cursor:pointer }
  .hbtn.primary{ background: linear-gradient(135deg, #6ee7ff 0%, #7c4dff 100%); color:#0a0d1a; border-color:transparent }

  .hint{ font-size:12px; color:var(--muted); margin-top:6px }
  .settings{ margin-top:12px; border-top:1px dashed var(--border); padding-top:10px; display:none }
  .settings h4{ margin:0 0 6px; font-size:13px }
  .sig{ width:100%; max-width:100%; min-height:70px; resize:vertical; padding:10px; border-radius:12px; border:1px solid var(--border); background:var(--bg); color:var(--text) }

  .spinner{ width:16px;height:16px;border-radius:999px;border:2px solid #ffffff55;border-top-color:#fff; animation:spin 1s linear infinite; display:inline-block; vertical-align:middle; margin-left:8px }
  .toast{ position:fixed; z-index:2147483647; right:16px; bottom:88px; padding:10px 14px; border-radius:12px; border:1px solid var(--border); background:var(--card); display:none; }

  /* Quickbar */
  .quickbar{
    position: fixed; z-index:2147483647; display:none;
    padding:6px; border-radius:10px; border:1px solid var(--border);
    background: var(--card); backdrop-filter: blur(10px);
    box-shadow: 0 8px 24px rgba(0,0,0,.35);
    gap:6px; align-items:center;
  }
  .qbtn{
    font-size:12px; padding:6px 10px; border-radius:999px; border:1px solid var(--border);
    background: var(--bg); color:var(--text); cursor:pointer; min-width:72px;
  }
  .qbtn.primary{
    background: linear-gradient(135deg, #6ee7ff 0%, #7c4dff 100%); color:#0a0d1a; border-color:transparent;
  }

  @media (max-width: 560px){
    .panel{ right:8px; bottom:84px; border-radius:16px; width: calc(100vw - 16px) }
    .chips{ gap:6px }
    .btn{ padding:8px 12px; border-radius:10px }
    .fab{ width:60px; height:60px; border-radius:16px }
  }
`;
  shadow.appendChild(css);

  // ───── UI
  const root = document.createElement('div'); root.className = 'root';
  const fab  = document.createElement('div'); fab.className  = 'fab';
  fab.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 2l3 6 6 .9-4.5 4.1 1.2 6.5L12 16.6 6.3 19.5 7.5 13 3 8.9 9 8z"/></svg>`;

  const dock = document.createElement('div'); dock.className = 'dock';
  dock.title = 'Apri AI W3X';
  dock.innerHTML = `<svg viewBox="0 0 24 24"><path d="M8 5l8 7-8 7V5z"/></svg>`;

  const panel = document.createElement('div'); panel.className = 'panel';

  const head = document.createElement('div'); head.className='head';
  const headLeft = document.createElement('div'); headLeft.className='brand';
  headLeft.innerHTML = `<span class="brand-dot"></span><span>AI W3X</span>`;

  const headRight = document.createElement('div'); headRight.className='head-actions';
  const btnCollapse = document.createElement('button'); btnCollapse.className='iconbtn'; btnCollapse.title='Minimizza';
  btnCollapse.innerHTML = `<svg viewBox="0 0 24 24"><path d="M16 19l-8-7 8-7v14z"/></svg>`;
  headRight.append(btnCollapse);

  const chips = document.createElement('div'); chips.className='chips';
  chips.innerHTML = `
      <span class="chip" data-k="rispondi">Rispondi</span>
      <span class="chip" data-k="riassumi">Riassumi</span>
      <span class="chip" data-k="short">Concisa</span>
      <span class="chip" data-k="english">EN</span>
  `;
  head.append(headLeft, chips, headRight);

  const body = document.createElement('div'); body.className='body';
  const ta = document.createElement('textarea'); ta.className='ta'; ta.placeholder='Scrivi qui… es: "Rispondi a questo"';
  const ctrls = document.createElement('div'); ctrls.className='ctrls';

  const toggleWrap = document.createElement('label'); toggleWrap.className='toggle';
  const autoCheck = document.createElement('input'); autoCheck.type='checkbox';
  const toggleLbl = document.createElement('span'); toggleLbl.textContent='Aggiungi firma';
  toggleWrap.append(autoCheck, toggleLbl);

  const btnSel = document.createElement('button'); btnSel.className='btn'; btnSel.textContent='Usa selezione';
  const btnPage= document.createElement('button'); btnPage.className='btn'; btnPage.textContent='Usa pagina';
  const btnReset=document.createElement('button'); btnReset.className='btn'; btnReset.textContent='Reset';
  const btnCopy = document.createElement('button'); btnCopy.className='btn'; btnCopy.textContent='Copia';
  const btnSet  = document.createElement('button'); btnSet.className='btn'; btnSet.textContent='Impostazioni';
  const btnSend = document.createElement('button'); btnSend.className='btn primary'; btnSend.textContent='Genera';

  const out = document.createElement('div'); out.className='out';

  // Storico (UI)
  const histBox = document.createElement('div'); histBox.className='history';
  const histTitle = document.createElement('h4'); histTitle.textContent = 'Storico';
  const histList = document.createElement('div'); histList.className='hlist';
  histBox.append(histTitle, histList);

  const hint= document.createElement('div'); hint.className='hint';
  hint.textContent = "Sviluppato da Raffaele Brancaccio";

  const settings = document.createElement('div'); settings.className='settings';
  const h4 = document.createElement('h4'); h4.textContent='Firma personalizzata';
  const sig = document.createElement('textarea'); sig.className='sig'; sig.placeholder='Es. Cordiali saluti,\nNome Cognome';
  const save = document.createElement('button'); save.className='btn primary'; save.textContent='Salva';

  settings.append(h4, sig, save);
  ctrls.append(toggleWrap, btnSel, btnPage, btnReset, btnCopy, btnSet, btnSend);
  body.append(ta, ctrls, out, histBox, hint, settings);
  panel.append(head, body);

  const toast = document.createElement('div'); toast.className='toast'; toast.textContent='';

  // Quickbar (vicino alla selezione) — tre bottoni
  const quick = document.createElement('div'); quick.className='quickbar';
  const qbR = document.createElement('button'); qbR.className='qbtn primary'; qbR.textContent='Rispondi';
  const qbQS = document.createElement('button'); qbQS.className='qbtn';        qbQS.textContent='Concisa';
  const qbS = document.createElement('button'); qbS.className='qbtn'; qbS.textContent='Riassumi';
  const qbT = document.createElement('button'); qbT.className='qbtn'; qbT.textContent='Traduci';
  quick.append(qbR, qbQS, qbS, qbT);

  root.append(fab, dock, panel);
  shadow.append(root, toast, quick);

  // ───── Load settings + pos + collapsed
  let cfg = { signature: DEFAULTS.signature, autoSign: DEFAULTS.autoSign };
  getSettings().then(s=>{ cfg=s; autoCheck.checked=s.autoSign; sig.value=s.signature; });
  (async()=>{
    const {x,y} = await getPos(); root.style.right=`${x}px`; root.style.bottom=`${y}px`;
    const isCollapsed = await getCollapsed();
    applyCollapsed(isCollapsed);
  })();

  const showToast=(t:string)=>{ toast.textContent=t; toast.style.display='block'; setTimeout(()=>toast.style.display='none',1200); };

  // ───── Context + override per “rispondi alla risposta”
  let manualSelectionOverride: string | null = null;

  function getCtx(selFirst:boolean){
    const selection = manualSelectionOverride ?? (window.getSelection()?.toString() || '');
    const textSample = document.body?.innerText?.slice(0,20000) || '';
    return { url:location.href, title:document.title, selection: selFirst?selection:'', textSample: selFirst && selection? '':textSample };
  }

  // ───── Collassa / Espandi
  function applyCollapsed(col: boolean){
    if(col){
      panel.style.display = 'none';
      fab.style.display = 'none';
      dock.style.display = 'flex';
      bubbleHasFocus = false;
    }else{
      fab.style.display = 'flex';
      dock.style.display = 'none';
    }
  }
  const openPanel = ()=>{
    const hidden = getComputedStyle(panel).display === 'none';
    panel.style.display = hidden ? 'block' : 'none';
    if (hidden) { ta.focus(); bubbleHasFocus = true; }
    else { bubbleHasFocus = false; }
  };

  const ensureOpen = async ()=>{
    const isCol = await getCollapsed();
    if(isCol){ await setCollapsed(false); applyCollapsed(false); }
    if(getComputedStyle(panel).display === 'none'){ panel.style.display='block'; ta.focus(); bubbleHasFocus=true; }
  };

  btnCollapse.addEventListener('click', async ()=>{ await setCollapsed(true); applyCollapsed(true); });
  dock.addEventListener('click', async ()=>{ await setCollapsed(false); applyCollapsed(false); openPanel(); });
  fab.addEventListener('click', openPanel);

  // ───── Chips
  chips.querySelectorAll<HTMLElement>('.chip').forEach(c=>{
    c.addEventListener('click', ()=>{
      const k=c.dataset.k;
      if(k==='rispondi') ta.value='Genera una risposta completa, chiara e pronta da inviare (non riscrivere il testo originale). Tono cortese e professionale. Se mancano informazioni, chiedi chiarimenti in modo gentile.';
      if(k==='riassumi') ta.value='Riassumi in modo fedele (punti chiave). Se utile, proponi anche una risposta pronta da inviare.';
      if(k==='short')  ta.value='Domanda: rispondi in modo conciso e diretto, massimo 3-5 frasi, senza premesse inutili.';
      if(k==='english')  ta.value='Translate the selected content into natural, idiomatic English with professional tone.';
      showToast('Prompt applicato');
    });
  });

  // ───── Actions
  const doCopyOut = async ()=>{
    const txt = (out.textContent||'').trim();
    if(!txt){ showToast('Niente da copiare'); return; }
    await navigator.clipboard.writeText(txt);
    showToast('Copiato');
  };
  btnCopy.addEventListener('click', doCopyOut);

  // Scorciatoia copia: Ctrl/Cmd + Shift + C (solo quando la bubble ha focus)
  document.addEventListener('keydown', (e)=>{
    if(!bubbleHasFocus) return;
    const isCopy = (e.key.toLowerCase()==='c') && (e.shiftKey) && (e.ctrlKey || e.metaKey);
    if(isCopy){ e.preventDefault(); e.stopPropagation(); doCopyOut(); }
  }, true);

  btnSel.addEventListener('click', ()=>{
    const s=window.getSelection()?.toString()||'';
    if(!s){ out.textContent='Nessuna selezione trovata.'; return; }
    ta.value='Genera una risposta completa, chiara e pronta da inviare (non riscrivere il testo originale). Tono cortese e professionale. Se mancano informazioni, chiedi chiarimenti in modo gentile.';
    out.textContent=`Selezione catturata (${s.length} caratteri).`;
    manualSelectionOverride = null;
  });
  btnPage.addEventListener('click', ()=>{ ta.value='Analizza la pagina e genera un testo utile, completo e pronto da incollare (eventuale risposta inclusa).'; out.textContent='Userò il contenuto della pagina.'; manualSelectionOverride=null; });
  btnReset.addEventListener('click', ()=>{ ta.value=''; out.textContent=''; manualSelectionOverride=null; showToast('Pulito'); });

  btnSet.addEventListener('click', ()=>{ settings.style.display = getComputedStyle(settings).display === 'none' ? 'block' : 'none'; });
  save.addEventListener('click', async ()=>{ const next={ signature: sig.value||cfg.signature, autoSign: !!autoCheck.checked };
    await saveSettings(next); cfg=next; showToast('Impostazioni salvate'); });

  // Enter = newline; Ctrl/Cmd + Enter = Genera
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnSend.click();
    }
  });

  // ───── Pulizia LaTeX/Markdown matematico
  function cleanMath(text: string) {
    return text
      .replace(/\\\(|\\\)/g, '')
      .replace(/\\\[|\\\]/g, '')
      .replace(/\$\$/g, '')
      .replace(/\$(.*?)\$/g, (_, inner) => inner);
  }

  // ───── Messaging
  type AIReply = { ok:boolean; data?:{text:string}; error?:string };
  function askAI(prompt:string, context:any):Promise<AIReply>{
    return new Promise<AIReply>((resolve)=>{
      try{
        chrome.runtime.sendMessage<{type:'AI_BUBBLE_GENERATE';prompt:string;context:any},AIReply>(
          {type:'AI_BUBBLE_GENERATE', prompt, context},
          (res)=>{
            const err=chrome.runtime.lastError;
            if(err) resolve({ok:false,error:err.message||String(err)});
            else    resolve(res ?? {ok:false,error:'Nessuna risposta dal background'});
          }
        );
      }catch(e:any){ resolve({ok:false,error:e?.message||String(e)}) }
    });
  }

  // ───── Storico: rendering
  function renderHistory(list: HistItem[]) {
    const histList = histBox.querySelector('.hlist') as HTMLDivElement;
    histList.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'hpreview';
      empty.textContent = 'Nessun elemento ancora. Genera una risposta per popolare lo storico.';
      histList.appendChild(empty);
      return;
    }
    for (const item of list) {
      const card = document.createElement('div'); card.className='hitem';

      const left = document.createElement('div');
      const meta = document.createElement('div'); meta.className='hmeta';
      const d = new Date(item.ts);
      meta.textContent = `${d.toLocaleString()} — ${new URL(item.url).hostname}`;
      const prev = document.createElement('div'); prev.className='hpreview';
      prev.textContent = item.output.slice(0, 300);

      left.append(meta, prev);

      const btns = document.createElement('div'); btns.className='hbtns';
      const bUse = document.createElement('button'); bUse.className='hbtn primary'; bUse.textContent='Usa';
      const bCont = document.createElement('button'); bCont.className='hbtn'; bCont.textContent='Continua';
      const bCopy = document.createElement('button'); bCopy.className='hbtn'; bCopy.textContent='Copia';
      const bDel = document.createElement('button'); bDel.className='hbtn'; bDel.textContent='✕';

      btns.append(bUse,bCont,bCopy,bDel);
      card.append(left, btns);
      histList.appendChild(card);

      bCopy.addEventListener('click', async ()=>{ await navigator.clipboard.writeText(item.output); showToast('Copiato'); });
      bDel.addEventListener('click', async ()=>{ const next = await removeHistory(item.id); renderHistory(next); showToast('Rimosso'); });

      bUse.addEventListener('click', ()=>{
        manualSelectionOverride = item.output;
        ta.value = 'Apporta le modifiche richieste al testo seguente. Indica cosa cambiare qui sopra.';
        out.textContent = item.output;
        showToast('Testo di partenza impostato');
        panel.scrollTop = 0;
        ta.focus();
      });
      bCont.addEventListener('click', ()=>{
        manualSelectionOverride = item.output;
        ta.value = 'Migliora e rifinisci il testo di partenza mantenendo il significato.';
        btnSend.click();
      });
    }
  }
  getHistory().then(renderHistory);

  // ───── Send
  let sending=false;
  btnSend.addEventListener('click', async ()=>{
    if(sending) return;

    const base = manualSelectionOverride;
    let prompt=(ta.value||'').trim()||'Genera un testo utile, completo e pronto da incollare.';
    if (base) {
      prompt = `Modifica/migliora il testo seguente secondo le mie istruzioni.

ISTRUZIONI:
${prompt}

TESTO DI PARTENZA:
${base}`;
    }
    const ctx=getCtx(true);

    sending=true;
    const old=btnSend.textContent; btnSend.textContent='Generando…'; const sp=document.createElement('span'); sp.className='spinner'; btnSend.append(sp);
    out.textContent=`Generazione in corso…`;

    const result = await Promise.race<AIReply|{ok:false;error:string}>([
      askAI(prompt, ctx),
      new Promise(r=>setTimeout(()=>r({ok:false,error:'Timeout background (15s)'}),15000)) as any
    ]);

    if((result as AIReply).ok){
      let text=(result as AIReply).data?.text||'';
      text = cleanMath(text);
      if(!!autoCheck.checked && (cfg.signature||'').trim()){
        const sign=cfg.signature.trim();
        if(!text.trim().endsWith(sign)) text=`${text.trim()}\n\n${sign}`;
      }
      out.textContent = text.trim() || '(nessun testo)';
      showToast('Pronto ✅');
      const updated = await pushHistory({ url: location.href, title: document.title, prompt, output: out.textContent });
      renderHistory(updated);
    }else{
      out.textContent = 'Errore: '+((result as any).error||'sconosciuto');
      showToast('Errore');
    }
    btnSend.textContent=old||'Genera'; sending=false;
  });

  // ───── Drag (salva posizione)
  (async()=>{ const p=await getPos(); root.style.right=`${p.x}px`; root.style.bottom=`${p.y}px`; })();
  let drag=false,sx=0,sy=0,sr=16,sb=16;
  fab.addEventListener('mousedown',e=>{
    if(e.button!==0) return;
    drag=true; sx=e.clientX; sy=e.clientY; sr=parseInt(root.style.right||'16',10); sb=parseInt(root.style.bottom||'16',10);
    const move=(ev:MouseEvent)=>{ if(!drag) return; const dx=sx-ev.clientX, dy=sy-ev.clientY; root.style.right=`${Math.max(8,sr+dx)}px`; root.style.bottom=`${Math.max(8,sb+dy)}px`; };
    const up=()=>{ drag=false; document.removeEventListener('mousemove',move); const x=parseInt(root.style.right||'16',10); const y=parseInt(root.style.bottom||'16',10); savePos(x,y); };
    document.addEventListener('mousemove',move); document.addEventListener('mouseup',up,{once:true});
  });

// ───── QUICKBAR: toggle con Shift (premi per mostrare, ripremi per nascondere)
let quickbarPinned = false;      // se true resta visibile finché non ripremi Shift o ESC
let lastToggleTs = 0;            // debounce contro key repeat

function hasSelection() {
  const s = window.getSelection();
  return !!s && s.rangeCount > 0 && s.toString().trim().length > 1;
}

const hideQuick = ()=>{
  quick.style.display='none';
};

const positionQuickAtSelection = ()=>{
  const sel = window.getSelection();
  if(!sel || sel.rangeCount===0) return false;
  const range = sel.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if(!rect || (rect.width===0 && rect.height===0)) return false;

  const pad = 8;
  let top  = rect.top  - 40 - pad;   // sopra la selezione
  let left = rect.left + pad;

  const vw = window.innerWidth, vh = window.innerHeight;
  const qbW = 230, qbH = 40;         // stima dimensioni
  if(left + qbW > vw) left = Math.max(8, rect.right - qbW);
  if(top  < 8)        top  = Math.min(vh - qbH - 8, rect.bottom + pad);

  quick.style.top  = `${Math.round(top)}px`;
  quick.style.left = `${Math.round(left)}px`;
  return true;
};

const showQuick = ()=>{
  if (!hasSelection()) { showToast('Seleziona un testo'); return false; }
  if (!positionQuickAtSelection()) { return false; }
  quick.style.display='flex';
  return true;
};

// Aggiorna posizione SOLO se “pinnata”
function refreshQuickbarIfPinned() {
  if (!quickbarPinned) return;
  if (!hasSelection()) { quickbarPinned = false; hideQuick(); return; }
  positionQuickAtSelection();
}

// Toggle con Shift (se non stai scrivendo in un input/textarea della pagina)
document.addEventListener('keydown', (e)=>{
  const tgt = e.target as HTMLElement | null;
  const isEditablePage = !!tgt && !shadow.contains(tgt) &&
    (tgt.isContentEditable || ['INPUT','TEXTAREA'].includes(tgt.tagName));
  if(isEditablePage) return;

  if (e.key === 'Shift') {
    const now = Date.now();
    if (now - lastToggleTs < 250) return;  // debounce contro auto-repeat
    lastToggleTs = now;

    if (quickbarPinned || getComputedStyle(quick).display !== 'none') {
      quickbarPinned = false;
      hideQuick();
    } else {
      // prova a mostrare; se va a buon fine, pinna
      if (showQuick()) quickbarPinned = true;
    }
  } else if (quickbarPinned) {
    // con quickbar aperta e pin attivo, non fare nulla per altri tasti
    // ma aggiorna posizione se cambia qualcosa
    refreshQuickbarIfPinned();
  }
}, true);

// ESC per chiudere la quickbar se è pinnata
document.addEventListener('keydown', (e)=>{
  if (e.key === 'Escape' && quickbarPinned) {
    quickbarPinned = false; hideQuick();
  }
}, true);

// Se cambia selezione o scrolli, riposiziona se è pinnata
document.addEventListener('selectionchange', refreshQuickbarIfPinned);
window.addEventListener('scroll', refreshQuickbarIfPinned, { passive:true });

// Click fuori: chiudi SOLO se non è pinnata (se è pinnata resta finché premi Shift/ESC)
document.addEventListener('mousedown', (ev)=>{
  const t = ev.target as Node | null;
  if(t && (shadow.contains(t) || quick.contains(t as any))) return;
  if (!quickbarPinned) hideQuick();
}, true);

// Azioni quickbar
const runQuick = async (mode: 'reply'|'summary'|'translate')=>{
  const sel = window.getSelection()?.toString() || '';
  if(!sel){ showToast('Seleziona un testo'); return; }
  manualSelectionOverride = sel;

  if(mode==='reply')    ta.value = 'Genera una risposta completa, chiara e pronta da inviare (non riscrivere il testo originale). Tono cortese e professionale. Se mancano informazioni, chiedi chiarimenti in modo gentile.';
  if(mode==='summary')  ta.value = 'Riassumi fedelmente con i punti chiave e, se utile, proponi anche una risposta pronta da inviare.';
  if(mode==='translate')ta.value = 'Traduci in italiano in modo naturale, accurato e professionale.';

  // dopo il click esegui e chiudi la quickbar
  quickbarPinned = false;
  hideQuick();

  await ensureOpen();
  btnSend.click();
};
qbR.addEventListener('click', ()=> runQuick('reply'));
qbS.addEventListener('click', ()=> runQuick('summary'));
qbT.addEventListener('click', ()=> runQuick('translate'));
})();
