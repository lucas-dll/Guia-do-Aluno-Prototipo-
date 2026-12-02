import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledge, validateKnowledge, sourceReferences} from '../server/knowledge/catalog.js';
import {retrieveKnowledge} from '../server/knowledge/retrieval.js';
import {resolveCalendar} from '../server/knowledge/calendar.js';
import {createChatHandler} from '../server/chat.js';

const now = Date.parse('2026-12-02T15:00:00Z');
const history = message => [{role:'user',content:message},{role:'assistant',content:'Orientação anterior.'}];
const ids = (question, turns) => retrieveKnowledge(question,turns).records.map(record=>record.id);
const dates = (question, turns = [], clock = now) => resolveCalendar(question,turns,clock);

test('Valida 188 registros, as 35 correspondências, fontes e datas', () => {
  assert.equal(knowledge.records.length,188);
  assert.equal(Object.keys(knowledge.legacyCrosswalk.items).length,35);
  assert.equal(knowledge.records.filter(item=>item.year===2026).length,60);
  assert.equal(knowledge.records.filter(item=>item.year===2027).length,45);
  assert.equal(knowledge.records.filter(item=>item.year===null).length,83);
  for (const change of [
    base=>{base.records[1].id = base.records[0].id;},
    base=>{base.records[0].sourceRefs[0].sourceId = 'desconhecida';},
    base=>{base.records[0].status = 'desconhecido';},
    base=>{base.records.find(item=>item.year===2026).startDate = '2026-02-30';},
    base=>{base.legacyCrosswalk.items['fin-01'] = ['nao-existe'];},
  ]) {
    const invalid = structuredClone(knowledge);
    change(invalid);
    assert.throws(()=>validateKnowledge(invalid));
  }
});

test('Prioriza norma específica, distingue revisão e retificação e respeita a modalidade', () => {
  assert.equal(ids('Minha nota foi lançada errada. O que faço?')[0],'kb-038');
  const comparison = ids('Qual a diferença entre revisão e retificação?');
  assert(comparison.includes('kb-038') && comparison.includes('kb-040'));
  assert.equal(ids('Minha nota foi lançada errada no EaD')[0],'kb-046');
  assert(!ids('Qual a regra de retificação de nota em Medicina?').includes('kb-038'));
});

test('Reconhece sinônimos, erros de digitação, retomadas e mudanças de assunto', () => {
  assert.equal(ids('Onde consigo a segunda via do boleto?')[0],'kb-001');
  assert.equal(ids('Como tiro a 2ª via do bolleto?')[0],'kb-001');
  assert.equal(ids('E onde faço isso?',history('Onde consigo a segunda via do boleto?'))[0],'kb-001');
  assert(!ids('Como renovar um empréstimo da biblioteca?',history('Onde consigo a segunda via do boleto?')).includes('kb-001'));
  assert.deepEqual(ids('Quando? Qual o prazo?'),[]);
  assert.deepEqual(ids('Regimento de 2000, o que ele dizia?'),[]);
  assert.deepEqual(ids('Como trocar a bateria da minha bicicleta?'),[]);
  assert.deepEqual(ids('E como troco a bateria da minha bicicleta?',history('Segunda via do boleto?')),[]);
});

test('Referências de FAQ, calendário e norma têm identidade própria e endereço oficial', () => {
  const refs = sourceReferences(ids('Segunda via do boleto?').map(id=>knowledge.records.find(item=>item.id===id)));
  assert(refs.some(ref=>ref.id==='kb:faq' && ref.label.includes('112–113')));
  assert(refs.some(ref=>ref.id==='kb:quick' && ref.url==='https://aluno.ceuma.br/'));
  const calendar = dates('Quando são as avaliações do segundo bimestre de 2026.2?');
  assert(calendar.sourceRefs.some(ref=>ref.label.includes('p. 12') && !ref.label.includes('p. 13')));
});

test('Separa calendários e preserva evento e período em perguntas complementares', () => {
  const first = 'Quando é a substitutiva de 2026.2?';
  assert.match(dates(first).answer,/10 a 16 de dezembro de 2026/);
  assert.match(dates('E a de 2027.2?',history(first)).answer,/9 a 15 de dezembro de 2027/);
  assert.match(dates('E em 2027?',history(first)).answer,/9 a 15 de dezembro de 2027/);
  assert.match(dates('Quando será a substitutiva de 2028?').answer,/calendário de 2028/);
  const comparison = dates('Compare a substitutiva de 2026.2 e 2027.2').answer;
  assert.match(comparison,/2026\.2.*10 a 16/s);
  assert.match(comparison,/2027\.2.*9 a 15/s);
  assert.match(dates('E qual é a data?',history(first)).answer,/10 a 16 de dezembro de 2026/);
  assert.match(dates('Quando é a revisão da substitutiva de 2026.2?').answer,/21 de dezembro/);
  assert.match(dates('Quando começa o semestre de 2027.1?').answer,/3 de fevereiro/);
});

test('Distingue público, modalidade, fuso, eventos passados e publicação de notas', () => {
  assert.match(dates('Quando começam as aulas de 2027.1 para veteranos presenciais?').answer,/5 de fevereiro de 2027/);
  assert.match(dates('Quando começam as aulas de 2027.1 para alunos EaD?').answer,/13 de fevereiro de 2027/);
  assert.match(dates('Quando começam as aulas de 2027.2 para veteranos EaD?').answer,/7 de agosto de 2027/);
  assert.match(dates('Quando começam as aulas de 2027.1 para calouros presenciais?').answer,/formação/i);
  assert.match(dates('Quando sai a nota da substitutiva de 2026.2?').answer,/Não encontrei uma data confirmada/i);
  assert.match(dates('Qual dia as notas serão lançadas em 2027.2?').answer,/Não encontrei uma data confirmada/i);
  assert.match(dates('Quando foi a substitutiva de 2026.1?').answer,/22 a 27 de junho de 2026/);
  assert.match(dates('Quando será a próxima substitutiva de 2026.1?').answer,/não encontrei/i);
  assert.match(dates('Quando é a substitutiva este semestre?',[],Date.parse('2027-01-01T01:00:00Z')).answer,/dezembro de 2026/);
  assert.match(dates('Quando é a substitutiva no próximo semestre?').answer,/21 a 26 de junho de 2027/);
  assert.match(dates('Quando foi o encontro de educadores em 2026.2?').answer,/31\/07/);
});

test('Datas do calendário e valores exatos sem evidência não dependem da IA', async ()=>{
  const handler = createChatHandler({key:'simulado',now:()=>now,fetcher:()=>assert.fail('Não deveria consultar a Groq')});
  const url = 'https://guia-preview.example/api/chat';
  async function ask(message, turns = []) {
    const response = await handler(new Request(url,{method:'POST',headers:{origin:new URL(url).origin,
      'content-type':'application/json'},body:JSON.stringify({message,history:turns})}));
    return response.json();
  }
  const calendar = await ask('Qual regra se aplica e quando é a prova substitutiva do semestre 2027.2?');
  assert.equal(calendar.kind,'guidance');
  assert.match(calendar.answer,/9 a 15 de dezembro de 2027/);
  assert.match((await ask('Qual é a taxa exata para este procedimento?',history('Como solicito revisão de nota?'))).answer,/valor exato/i);
});

test('Recusa data inventada pela Groq e limita o contexto aos registros pertinentes', async ()=>{
  const message = 'Onde consigo a segunda via do boleto?';
  let data;
  const handler = createChatHandler({key:'simulado',now:()=>now,logger:()=>{},fetcher:async (_url, init)=>{
    data = JSON.parse(init.body).messages[1].content;
    return Response.json({choices:[{message:{content:'A segunda via fica disponível em 15 de março de 2028.'}}]});
  }});
  const url = 'https://guia-preview.example/api/chat';
  const turns = [...history('Renovar empréstimo na biblioteca?'),...history(message),...history('E onde faço isso?')];
  const result = await handler(new Request(url,{method:'POST',headers:{origin:new URL(url).origin,
    'content-type':'application/json'},body:JSON.stringify({message,history:turns})}));
  const reply = await result.json();
  assert.equal(reply.kind,'guidance');
  assert.match(reply.answer,/Acessos Rápidos/);
  assert.doesNotMatch(reply.answer,/2028/);
  assert(Buffer.byteLength(data) <= 5600);
  const context = JSON.parse(data);
  assert(context.trechos.length <= 3 && context.trechos[0].id === 'kb-001');
  assert(!data.includes('Renovar empréstimo') && !data.includes('cal2027'));
});
