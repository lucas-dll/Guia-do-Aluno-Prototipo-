import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { questions,categories } from '../src/data/knowledge.js';
const script=readFileSync('dist/assets/'+readdirSync('dist/assets').find(n=>n.endsWith('.js')),'utf8');
const tick=()=>new Promise(r=>setTimeout(r,50));
async function boot(path='') {
  const dom=new JSDOM('<div id="root"></div>',{url:'https://guia.example/prototipo/'+path,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window; w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  const intervals=new Map();let seq=0;
  w.setInterval=fn=>{intervals.set(++seq,fn);return seq;};w.clearInterval=id=>intervals.delete(id);
  w.eval(script);await tick();
  return {w,d:w.document,close:()=>w.close(),intervals};
}
function button(d,text) {const b=[...d.querySelectorAll('button')].find(b=>b.textContent.trim()===text);assert(b,`Botão: ${text}`);return b;}
async function route(w,path){w.location.hash=path;await tick();}

test('Navegação, AVA e programas com links diretos',async()=>{
  const {w,d,close}=await boot();try {
    assert.equal(d.querySelectorAll('nav a').length,3);
    assert.equal(d.querySelector('.metrics-settings'),null);
    await route(w,'mapa'); assert.equal(w.location.hash,'#campus/mapa');assert.match(d.querySelector('main').textContent,/Estamos preparando/);
    await route(w,'ava/confirmacao');assert.match(d.querySelector('details[open]').textContent,/Enviado para avaliação/);
    d.querySelector('details[open] summary').click();await tick();assert.equal(d.querySelectorAll('.guide-question[open]').length,0);
    await route(w,'fies-prouni/prouni/inscricao');assert(d.querySelector('input[value="prouni"]').checked);assert.equal(d.querySelector('details[open] .guide-action').href,'https://acessounico.mec.gov.br/prouni');
    await route(w,'fies-prouni/fies/manutencao');assert(![...d.querySelectorAll('details[open] a')].some(a=>a.href.includes('acessounico')));
    button(d.querySelector('details[open]'),'Não, ainda preciso de ajuda.').click();await tick();assert.match(d.querySelector('details[open]').textContent,/análise individual/);
    for(const path of ['fies-prouni/fies/manutencao','fies-prouni/prouni/pre-selecionado']) {
      await route(w,path);
      const answer=d.querySelector('.guide-question[open]');
      const negative=[...answer.querySelectorAll('button')].find(b=>b.textContent==='Não, ainda preciso de ajuda.');
      if(negative){negative.click();await tick();}
      const actions=answer.querySelector('.resolution-actions');
      assert.equal(actions.querySelector('.primary-action').href,'https://aluno.ceuma.br/');
      assert(actions.querySelector('button').textContent.includes('Iniciar outra consulta'));
    }
    await route(w,'inexistente');assert.match(d.querySelector('h1').textContent,/não encontrada/);
    w.history.back();await tick();assert.match(d.querySelector('h1').textContent,/FIES/);
    w.history.forward();await tick();assert.match(d.querySelector('h1').textContent,/não encontrada/);
    d.querySelector('.back-link').click();await tick();assert(d.querySelector('.home'));
  }finally{close();}
});

test('Chatbot: categorias, 35 respostas, feedback e sessão ao minimizar',async()=>{
 const {w,d,close}=await boot();try {
  d.querySelector('.chat-launcher').click();await tick();
  button(d,'Orientações guiadas').click();await tick();
  for(const c of categories){
   button(d,c.name).click();await tick();
   assert.equal(d.querySelectorAll('.chat-category-step .chat-options button').length,questions.filter(q=>q.categoryId===c.id).length);
   assert.equal(d.querySelector('.chat-category-step .user-message').textContent,c.name);
   assert.equal(d.querySelector('.chat-discovery'),null);
   button(d,'Voltar à etapa anterior').click();await tick();
  }
  button(d,'Financeiro').click();await tick();button(d,questions.find(q=>q.id==='fin-02').question).click();await tick();
  assert.equal(d.querySelector('.chat-category-step'),null);
  assert.equal(d.querySelector('.chat-discovery'),null);
  assert(!d.querySelector('.chat-answer').textContent.includes(questions.find(q=>q.id==='fin-02').question));
  button(d,'Não, ainda preciso de ajuda.').click();await tick();
  assert(d.querySelector('.resolution a[href="https://aluno.ceuma.br/"]'));
  d.querySelector('[aria-label="Minimizar assistente"]').click();await tick();d.querySelector('.chat-launcher').click();await tick();
  assert.match(d.querySelector('.chat-answer').textContent,/Vamos buscar o próximo passo/,'Feedback preservado ao minimizar');
  button(d,'Reiniciar atendimento').click();await tick();assert.equal(d.querySelectorAll('.chat-answer').length,0);
  for(const q of questions){await route(w,`chat/${q.id}`);const answers=[...d.querySelectorAll('.chat-answer')];assert.match(answers.at(-1).textContent,new RegExp(q.summary.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));assert(answers.at(-1).querySelectorAll('ol li').length>=2);}
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await tick();assert.equal(d.activeElement,d.querySelector('.chat-launcher'));
  d.querySelector('.chat-launcher').click();await tick();assert.equal(d.querySelectorAll('.chat-answer').length,35);
 }finally{close();}
});

test('Quiosque: sem links externos, aviso, cancelamento e limpeza completa',async()=>{
 const {w,d,close,intervals}=await boot('?mode=kiosk#chat/fin-02');try {
  assert(d.querySelector('.kiosk'));
  assert.equal(d.querySelectorAll('a[href^="https:"]').length,0);
  assert(d.querySelector('.chat-answer .context-qr svg'));
  const now=w.Date.now();w.Date.now=()=>now+106000;intervals.forEach(fn=>fn());await tick();assert(d.querySelector('[role="alertdialog"]'));
  button(d,'Continuar atendimento').click();await tick();assert.equal(d.querySelector('[role="alertdialog"]'),null);
  w.Date.now=()=>now+227000;intervals.forEach(fn=>fn());await tick();
  assert.equal(w.location.hash,'');assert.equal(w.location.search,'?mode=kiosk');assert(d.querySelector('.home'));
  d.querySelector('.chat-launcher').click();await tick();assert.equal(d.querySelectorAll('.chat-answer').length,0);assert.equal(d.querySelector('#chat-search').value,'');
 }finally{close();}
});

test('Pesquisa clicável, atalho de aba, nenhum resultado e feedback positivo opcional',async()=>{
 const {w,d,close}=await boot('?mode=test');try{
  d.querySelector('.chat-launcher').click();await tick();
  button(d,'Orientações guiadas').click();await tick();
  const type=async value=>{const input=d.querySelector('#chat-search');Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();};
  await type('checkpoint');assert.match(d.querySelector('[aria-label="Resultados da pesquisa"]').textContent,/nota/);
  button(d.querySelector('[aria-label="Resultados da pesquisa"]'),questions.find(q=>q.id==='not-01').question).click();await tick();assert.equal(w.location.hash,'#chat/not-01');
  d.querySelector('.metrics-settings input').click();await tick();
  button(d.querySelector('.chat-answer'),'Sim, esclareceu.').click();await tick();
  assert.equal(JSON.parse(w.localStorage.getItem('ceuma-feedback-v2'))[0].id,'not-01');
  assert(!w.localStorage.getItem('ceuma-feedback-v2').includes('checkpoint'));
  assert.equal(d.querySelector('#chat-search'),null);
  button(d,'Voltar à etapa anterior').click();await tick();
  assert.equal(d.querySelector('#chat-search').value,'checkpoint');
  await type('xyzzyq');assert.match(d.querySelector('[aria-label="Resultados da pesquisa"]').textContent,/Nenhum resultado/);
  await type('AVA');button(d,'Orientações do AVA').click();await tick();assert.equal(w.location.hash,'#ava');assert.equal(d.querySelector('#assistant').dataset.open,'false');
 }finally{close();}
});

test('QRs reais decodificados abrem o contexto em modo pessoal',async()=>{
 const {Resvg}=await import('@resvg/resvg-js');const {default:jsQR}=await import('jsqr');
 for(const path of ['','chat/fin-02','ava/atividades-prazos','fies-prouni/prouni/pre-selecionado','campus/mapa/biblioteca']){
  const {w,d,close}=await boot('?mode=kiosk#'+path);try {
   const selector=path.startsWith('chat') ? '.chat-answer .context-qr svg'
     : path ? '.guide-content .context-qr svg' : '.home-pocket svg';
   for(let attempt=0; attempt<10 && !d.querySelector(selector); attempt++) await tick();
   const svg=d.querySelector(selector);
   assert(svg,path);
   // No AVA há um QR por pergunta; selecionar o que pertence à pergunta aberta.
   const selected=path.startsWith('ava')||path.startsWith('fies')?d.querySelector('.guide-question[open] .context-qr svg'):svg;
   const rendered=new Resvg(new w.XMLSerializer().serializeToString(selected),{fitTo:{mode:'width',value:552}}).render();
   const decoded=jsQR(new Uint8ClampedArray(rendered.pixels),rendered.width,rendered.height);
   assert(decoded,path);const url=new URL(decoded.data);assert.equal(url.hash,path?'#'+path:'');assert.equal(url.search,'');assert.notEqual(url.hostname,'localhost');
   const fresh=await boot(url.hash);try {assert(!fresh.d.querySelector('.kiosk'));if(path.startsWith('chat')) {for(let attempt=0; attempt<10 && !fresh.d.querySelector('.chat-answer'); attempt++) await tick();assert(fresh.d.querySelector('.chat-answer'));}else if(path && !path.startsWith('campus'))assert(fresh.d.querySelector('.guide-question[open]'));}finally{fresh.close();}
  }finally{close();}
 }
});

test('Escolher pergunta preserva a aba e limita a rolagem ao chat',async()=>{
 const {w,d,close}=await boot('#ava/confirmacao');try{
  const main=d.querySelector('main');
  const openQuestion=main.querySelector('details[open]');
  d.querySelector('.chat-launcher').click();await tick();
  button(d,'Orientações guiadas').click();await tick();
  const chatScroll=d.querySelector('#assistant > .chat-scroll');
  Object.defineProperty(w.HTMLElement.prototype,'offsetTop',{
    configurable:true,
    get(){return this.matches('.chat-entry > .user-message') ? 370 : 0;},
  });
  let ancestorScrolls=0;
  w.HTMLElement.prototype.scrollIntoView=()=>ancestorScrolls++;
  button(d,'Financeiro').click();await tick();
  button(d,questions.find(q=>q.id==='fin-02').question).click();await tick();
  assert.equal(w.location.hash,'#chat/fin-02');
  assert.equal(d.querySelector('main'),main);
  assert.equal(main.querySelector('details[open]'),openQuestion);
  assert.equal(ancestorScrolls,0);
  assert.equal(d.activeElement?.textContent,questions.find(q=>q.id==='fin-02').question);
  assert.equal(chatScroll.scrollTop,358);
  button(d,'Voltar à etapa anterior').click();await tick();
  assert.equal(d.activeElement.textContent,'Financeiro');
  assert.equal(d.querySelectorAll('.chat-answer').length,1);
  w.history.back();await tick();assert.equal(w.location.hash,'#ava/confirmacao');
  w.history.forward();await tick();assert.equal(w.location.hash,'#chat/fin-02');
  assert.equal(d.querySelector('main'),main);
  assert.equal(d.querySelectorAll('.chat-answer').length,1);
 }finally{close();}
});

test('A tela inicial oferece os quatro atalhos e reabre o mesmo assistente', async () => {
  const {w, d, close} = await boot();
  try {
    assert.equal(d.querySelector('.home h1').textContent, 'Como podemos ajudar você?');
    const expected = ['#ava', '#fies-prouni', '#campus'];
    for (const href of expected) {
      const card = d.querySelector(`.home-card[href="${href}"]`);
      assert(card);
      card.click();
      await tick();
      assert.equal(w.location.hash, href);
      assert.equal(d.querySelector('nav [aria-current="page"]').getAttribute('href'), href);
      d.querySelector('.back-link').click();
      await tick();
    }
    const assistant = d.querySelector('#assistant');
    const card = d.querySelector('button.home-card');
    assert.equal(card.getAttribute('aria-controls'), assistant.id);
    card.click();
    await tick();
    assert.equal(assistant.dataset.open, 'true');
    assert(!d.querySelector('.ai-chat').hidden);
    button(d,'Orientações guiadas').click();
    await tick();
    assert.equal(d.querySelectorAll('.chat-category-button').length, 6);
    assert(d.querySelector('#chat-search'));
    button(d, 'Financeiro').click();
    await tick();
    button(d, questions.find(q => q.id === 'fin-02').question).click();
    await tick();
    d.querySelector('[aria-label="Fechar assistente"]').click();
    await tick();
    assert.equal(d.activeElement, card);
    const answer = assistant.querySelector('.chat-answer');
    assert(answer);
    d.querySelector('.chat-launcher').click();
    await tick();
    assert.equal(assistant.querySelector('.chat-answer'), answer);
    d.querySelector('[aria-label="Minimizar assistente"]').click();
    await tick();
    card.click();
    await tick();
    assert.equal(assistant.querySelector('.chat-answer'), answer);
    assert.equal(d.querySelector('.chat-scroll').scrollTop, 0);
    assert(d.querySelector('.home-pocket svg'));
    assert(d.querySelector('.home-share button'));
  } finally { close(); }
});

test('Abas usam o histórico da SPA e mantêm a conversa em memória', async () => {
  const {w, d, close} = await boot('#chat/fin-02');
  try {
    const answer = d.querySelector('.chat-answer');
    assert(answer);
    const originalDocument = w.document;
    const scrolls = [];
    let nativeHashChanges = 0;
    w.scrollTo = (...args) => scrolls.push(args);
    w.addEventListener('hashchange', () => nativeHashChanges++);
    for (const path of ['ava', 'fies-prouni', 'campus']) {
      d.querySelector(`nav a[href="#${path}"]`).click();
      await tick();
      assert.equal(w.location.hash, '#' + path);
      assert.equal(w.document, originalDocument);
      assert.equal(d.querySelector('.chat-answer'), answer);
      assert.equal(d.activeElement, d.querySelector('main h1'));
    }
    assert.equal(nativeHashChanges, 0);
    assert.equal(scrolls.length, 3);
    w.history.back();
    await tick();
    assert.equal(w.location.hash, '#fies-prouni');
    w.history.forward();
    await tick();
    assert.equal(w.location.hash, '#campus');
    assert.equal(d.querySelector('.chat-answer'), answer);
  } finally { close(); }
});

test('A transição roda apenas ao trocar de aba e respeita movimento reduzido', async () => {
  const {w, d, close} = await boot();
  try {
    const animations = [];
    let reducedMotion = false;
    w.matchMedia = () => ({get matches(){return reducedMotion;}});
    w.Element.prototype.animate = function(frames, options) {
      animations.push({node:this, frames, options});
      return {cancel(){}};
    };
    d.querySelector('nav a[href="#ava"]').click();
    await tick();
    assert.equal(animations.length, 1);
    assert(animations[0].node === d.querySelector('main'));
    d.querySelector('.guide-question summary').click();
    await tick();
    assert(d.querySelector('details[open] .guide-reveal'));
    assert.equal(animations.length, 1);
    reducedMotion = true;
    d.querySelector('nav a[href="#fies-prouni"]').click();
    await tick();
    assert.equal(animations.length, 1);
  } finally { close(); }
});

test('IA envia por Enter, impede duplicação, mantém contexto e oferece contingência', async () => {
  const {w,d,close} = await boot();
  try {
    const sent = [];
    let complete;
    w.fetch = (url, options) => {
      sent.push({url, ...JSON.parse(options.body)});
      return new Promise(resolve => {complete = resolve;});
    };
    const answer = (data, ok = true) => complete({ok, json: async () => data});
    const draft = d.querySelector('textarea[placeholder="Digite sua dúvida..."]');
    const setDraft = async value => {
      Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype,'value').set.call(draft,value);
      draft.dispatchEvent(new w.Event('input',{bubbles:true}));
      await tick();
    };
    const enter = () => draft.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    d.querySelector('.chat-launcher').click();
    await tick();
    assert(!d.querySelector('.ai-chat').hidden);
    await setDraft('Onde encontro a segunda via do boleto?');
    enter();
    enter();
    await tick();
    assert.equal(sent.length,1);
    assert.equal(sent[0].url,'/api/chat');
    assert(d.querySelector('.ai-processing'));
    answer({kind:'ai',answer:'Use a opção Boleto.',sourceIds:['quick'],sourceRefs:[
      {id:'kb:quick',label:'Acessos Rápidos CEUMA · Atalho Boleto',url:'https://aluno.ceuma.br/'},
      {id:'kb:paper',label:'Documento fornecido · p. 12',url:null},
    ]});
    await tick();
    assert.match(d.querySelector('.ai-chat').textContent,/Use a opção Boleto/);
    const sources = d.querySelector('.ai-chat .ai-sources');
    assert.equal(sources.querySelectorAll('a').length,1);
    assert.equal(sources.querySelector('a').href,'https://aluno.ceuma.br/');
    assert.match(sources.textContent,/Documento fornecido · p\. 12/);
    await setDraft('E se já paguei?');
    enter();
    await tick();
    assert.deepEqual(sent[1].history.map(turn=>turn.role),['user','assistant']);
    answer({error:'rate_limit'},false);
    await tick();
    assert.match(d.querySelector('.ai-chat').textContent,/limite de consultas/);
    button(d,'Tentar novamente').click();
    await tick();
    assert.deepEqual(sent[2],sent[1]);
    answer({error:'unavailable'},false);
    await tick();
    button(d,'Ver orientações guiadas').click();
    await tick();
    assert(d.querySelector('.ai-chat').hidden);
    assert(!d.querySelector('.chat-discovery').closest('[hidden]'));
    button(d,'Conversar com IA').click();
    await tick();
    assert.match(d.querySelector('.ai-chat').textContent,/Use a opção Boleto/);
    button(d,'Reiniciar atendimento').click();
    await tick();
    assert.equal(d.querySelectorAll('.ai-chat .chat-entry').length,0);
  } finally {close();}
});

test('Chat formata Markdown simples sem ativar HTML, imagens ou links e mantém fontes oficiais', async ()=>{
  const {w,d,close} = await boot();
  try {
    assert.match(script,/ai-answer-text/);
    d.querySelector('.chat-launcher').click();
    await tick();
    let packet;
    w.fetch = async (_url,options)=>{
      packet = JSON.parse(options.body);
      return {ok:true,json:async()=>({
        kind:'guidance',
        answer:'**Média** e *frequência*.\nLinha seguinte: (5 + 8) / 2 = 6,5.\n\n1. Primeiro\n2. Segundo\n\n- Uma\n- Duas\n\n<img src="https://exemplo.test/imagem" onerror="alert(1)">\n[Link malicioso](javascript:alert(1))\n![Imagem externa](https://exemplo.test/imagem)',
        sourceRefs:[{id:'kb:quick',label:'Acessos rápidos',url:'https://aluno.ceuma.br/'}],
        continuation:'estado-assinado-simulado',
      })};
    };
    const draft = d.querySelector('.ai-composer textarea');
    async function send(value) {
      Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype,'value').set.call(draft,value);
      draft.dispatchEvent(new w.Event('input',{bubbles:true}));
      await tick();
      draft.form.requestSubmit();
      await tick();
    }
    await send('Teste de formatação');
    const answer = d.querySelector('.ai-answer-text');
    assert.equal(answer.querySelector('strong').textContent,'Média');
    assert.equal(answer.querySelector('em').textContent,'frequência');
    assert.equal(answer.querySelectorAll('ol li').length,2);
    assert.equal(answer.querySelectorAll('ul li').length,2);
    assert(answer.querySelector('br'));
    assert.match(answer.textContent,/\(5 \+ 8\) \/ 2 = 6,5/);
    assert.equal(answer.querySelector('a,img,script,[onerror]'),null);
    assert.equal(d.querySelector('.ai-sources a').href,'https://aluno.ceuma.br/');
    await send('Sim.');
    assert.equal(packet.continuation,'estado-assinado-simulado');
  } finally {close();}
});
