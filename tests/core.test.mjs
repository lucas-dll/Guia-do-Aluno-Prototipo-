import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

test('V2 oferece módulos de busca, URLs e 35 situações', async () => {
  assert(existsSync('src/data/knowledge.js'), 'Base de conhecimento V2 ainda não implementada');
  const { questions, categories } = await import('../src/data/knowledge.js');
  const { searchQuestions } = await import('../src/utils/searchQuestions.js');
  const { guideUrl } = await import('../src/utils/guideUrls.js');
  const { officialLinks } = await import('../src/data/officialLinks.js');
  assert.equal(questions.length, 35);
  assert.equal(categories.length, 6);
  assert.equal(new Set(questions.map(q => q.id)).size, 35);
  assert.equal(new Set(questions.map(q => q.question)).size, 35);
  for (const q of questions) {
    assert(categories.some(c => c.id === q.categoryId));
    assert(q.summary && q.description && q.steps.length && q.lastReviewed);
    for (const id of [...q.sourceIds, q.actionLinkId, q.fallbackLinkId].filter(Boolean)) assert(officialLinks[id], id);
    for (const id of q.relatedQuestionIds) assert(questions.some(r => r.id === id));
  }
  for (const [query, id] of [['nota errada','not-01'], ['nota não lançada','not-02'], ['discordo da correção','not-03'], ['boleto duplicado','fin-03'], ['reembolso','fin-03'], ['certificado','coo-05'], ['trancar faculdade','mat-04'], ['matéria de outra faculdade','coo-01'], ['faltas','not-04'], ['protocolo','out-01']]) {
    assert.equal(searchQuestions(query).questions[0]?.id, id, query);
  }
  assert(searchQuestions('CHECKPÓINT!!').questions.some(q => q.id === 'not-01'));
  assert(searchQuestions('rematr').questions.length);
  assert.equal(searchQuestions('xyzzyq').questions.length, 0);
  for (const term of ['AVA','FIES','ProUni','mapa']) assert(searchQuestions(term).shortcuts.length);
  assert.equal(guideUrl('chat/fin-02','https://guia.example/prototipo/?mode=kiosk#x'), 'https://guia.example/prototipo/#chat/fin-02');
  for(const url of ['http://localhost:5173/','http://127.0.0.1/','http://0.0.0.0/','http://[::1]/','javascript:alert(1)','banana']) assert.equal(guideUrl('',url),null);
  assert.equal(guideUrl('', '', 'http://localhost:5173/'),null);
  assert.equal(guideUrl('chat/fin-02?cpf=123','https://guia.example/'),null);
});

test('Rotas profundas, mapa antigo e identificadores inválidos',async()=>{
  const {parseRoute}=await import('../src/utils/routes.js');
  assert.equal(parseRoute('#mapa').path,'campus/mapa');
  for(const path of ['#chat/fin-02','#ava/atividades-prazos','#fies-prouni/prouni/pre-selecionado','#campus/mapa/biblioteca']) assert.notEqual(parseRoute(path).page,'invalid');
  for(const path of ['#chat/fin-99','#ava/qualquer','#fies-prouni/errado','#campus/mapa/lugar-inventado','#campus/mapa/biblioteca/extra']) assert.equal(parseRoute(path).page,'invalid');
});

test('Feedback é opcional, anônimo, local e tolera armazenamento indisponível',async()=>{
  const {saveFeedback}=await import('../src/utils/feedback.js');
  const data=new Map();const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const event={id:'fin-02',category:'fin',mode:'kiosk',resolved:true,query:'NÃO SALVAR',name:'NÃO SALVAR'};
  assert.equal(saveFeedback(storage,event,false),false);assert.equal(data.size,0);
  assert.equal(saveFeedback(storage,event,true),true);
  const record=JSON.parse(data.get('ceuma-feedback-v2'))[0];
  assert.deepEqual(Object.keys(record).sort(),['at','category','id','mode','resolved']);
  assert.equal(saveFeedback({getItem:()=>{throw new Error('bloqueado');}},event,true),false);
});
