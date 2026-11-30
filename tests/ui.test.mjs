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
  for(const c of categories){button(d,c.name).click();await tick();assert.equal(d.querySelectorAll('.chat-categories .chat-options button').length,questions.filter(q=>q.categoryId===c.id).length+1);button(d,'Voltar às categorias').click();await tick();}
  button(d,'Financeiro').click();await tick();button(d,questions.find(q=>q.id==='fin-02').question).click();await tick();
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
  const input=d.querySelector('#chat-search');
  const type=async value=>{Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();};
  await type('checkpoint');assert.match(d.querySelector('[aria-label="Resultados da pesquisa"]').textContent,/nota/);
  button(d.querySelector('[aria-label="Resultados da pesquisa"]'),questions.find(q=>q.id==='not-01').question).click();await tick();assert.equal(w.location.hash,'#chat/not-01');
  d.querySelector('.metrics-settings input').click();await tick();
  button(d.querySelector('.chat-answer'),'Sim, esclareceu.').click();await tick();
  assert.equal(JSON.parse(w.localStorage.getItem('ceuma-feedback-v2'))[0].id,'not-01');
  assert(!w.localStorage.getItem('ceuma-feedback-v2').includes('checkpoint'));
  await type('xyzzyq');assert.match(d.querySelector('[aria-label="Resultados da pesquisa"]').textContent,/Nenhum resultado/);
  await type('AVA');button(d,'Orientações do AVA').click();await tick();assert.equal(w.location.hash,'#ava');assert.equal(d.querySelector('#assistant').dataset.open,'false');
 }finally{close();}
});

test('QRs reais decodificados abrem o contexto em modo pessoal',async()=>{
 const {Resvg}=await import('@resvg/resvg-js');const {default:jsQR}=await import('jsqr');
 for(const path of ['chat/fin-02','ava/atividades-prazos','fies-prouni/prouni/pre-selecionado','campus/mapa/biblioteca']){
  const {w,d,close}=await boot('?mode=kiosk#'+path);try {
   const svg=d.querySelector(path.startsWith('chat')?'.chat-answer .context-qr svg':'.guide-content .context-qr svg');
   assert(svg,path);
   // No AVA há um QR por pergunta; selecionar o que pertence à pergunta aberta.
   const selected=path.startsWith('ava')||path.startsWith('fies')?d.querySelector('.guide-question[open] .context-qr svg'):svg;
   const rendered=new Resvg(new w.XMLSerializer().serializeToString(selected),{fitTo:{mode:'width',value:552}}).render();
   const decoded=jsQR(new Uint8ClampedArray(rendered.pixels),rendered.width,rendered.height);
   assert(decoded,path);const url=new URL(decoded.data);assert.equal(url.hash,'#'+path);assert.equal(url.search,'');assert.notEqual(url.hostname,'localhost');
   const fresh=await boot(url.hash);try {assert(!fresh.d.querySelector('.kiosk'));if(path.startsWith('chat'))assert(fresh.d.querySelector('.chat-answer'));else if(!path.startsWith('campus'))assert(fresh.d.querySelector('.guide-question[open]'));}finally{fresh.close();}
  }finally{close();}
 }
});

test('Escolher pergunta preserva a aba e limita a rolagem ao chat',async()=>{
 const {w,d,close}=await boot('#ava/confirmacao');try{
  const main=d.querySelector('main');
  const openQuestion=main.querySelector('details[open]');
  d.querySelector('.chat-launcher').click();await tick();
  const chatScroll=d.querySelector('.chat-scroll');
  const rect=w.HTMLElement.prototype.getBoundingClientRect;
  w.HTMLElement.prototype.getBoundingClientRect=function(){
    if(this.matches('.chat-answer h3')) return {top:450-chatScroll.scrollTop};
    if(this===chatScroll) return {top:80};
    return rect.call(this);
  };
  let ancestorScrolls=0;
  w.HTMLElement.prototype.scrollIntoView=()=>ancestorScrolls++;
  button(d,'Financeiro').click();await tick();
  button(d,questions.find(q=>q.id==='fin-02').question).click();await tick();
  assert.equal(w.location.hash,'#chat/fin-02');
  assert.equal(d.querySelector('main'),main);
  assert.equal(main.querySelector('details[open]'),openQuestion);
  assert.equal(ancestorScrolls,0);
  assert.equal(d.activeElement,d.querySelector('.chat-answer h3'));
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
