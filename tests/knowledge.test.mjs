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

test('RC.2 separa aproveitamento convencional, isolada, FIES e extraordinário pelos IDs', ()=>{
  const ordinary = ids('Sou transferido de outra universidade, já cursei disciplinas e quero aproveitamento e critérios de equivalência.');
  assert(ordinary.includes('kb-030') && ordinary.includes('kb-031'));
  assert(!ordinary.some(id=>['kb-032','kb-070','kb-077','kb-078','kb-079','kb-080'].includes(id)));
  assert.deepEqual(ids('Posso cursar disciplina isolada em outra instituição para aproveitar na adaptação?'),['kb-032']);
  assert.deepEqual(ids('Quando peço aproveitamento antes do aditamento do FIES?'),['kb-070']);
  const extraordinary = ids('Como solicito o extraordinário aproveitamento de estudos para concluir o curso antecipadamente?');
  assert(extraordinary.includes('kb-077') && extraordinary.includes('kb-078'));
  assert(extraordinary.every(id=>/^kb-0(?:77|78|79|80)$/.test(id)));
});

test('RC.2 retém bloco correto e fontes usadas quando a Groq simula uma data inventada', async ()=>{
  const events = [];
  const handler = createChatHandler({key:'simulado',now:()=>now,logger:event=>events.push(event),fetcher:async()=>Response.json({choices:[{message:{
    content:'Use o **Boleto** nos Acessos Rápidos. [[kb-001]]\n\nO serviço começa em 28 de março de 2028. [[kb-001]]',
  }}]})});
  const origin = 'https://guia.example';
  const reply = await (await handler(new Request(origin+'/api/chat',{method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({message:'Onde encontro a segunda via do boleto?'})}))).json();
  assert.match(reply.answer,/Use o \*\*Boleto\*\*/);
  assert.doesNotMatch(reply.answer,/28 de março|kb-001|Atribuir à norma/);
  assert(reply.sourceIds.includes('quick'));
  assert(events.some(event=>event.stage==='answer_unsupported_detail'));
});

test('RC.2 protege escopos de AVA, matrícula, dependência e bolsas', ()=>{
  const ava = ids('Como acesso os materiais e atividades da disciplina no AVA presencial?');
  assert(ava.includes('kb-126') && !ava.includes('kb-024'));
  assert.deepEqual(ids('Como faço a primeira matrícula de calouro?'),['kb-072']);
  assert.deepEqual(ids('Como faço minha rematrícula?'),['mat-01']);
  assert(ids('O que diferencia dependência de adaptação de disciplinas?').includes('kb-025'));
  assert(ids('Como funciona a inscrição do ProUni?').every(id=>/^kb-06[1-5]$/.test(id)));
});

test('RC.2 distingue frequência declarada, regra documentada e afirmações inventadas', async ()=>{
  const [{validateGeneratedAnswer},{knowledgeRecords}] = await Promise.all([
    import('../server/knowledge/evidence.js'),import('../server/knowledge/catalog.js'),
  ]);
  const entries=knowledgeRecords(['kb-036','kb-038']);
  const declared='Tenho 60% de frequência.';
  const safe=validateGeneratedAnswer('Com 60% de frequência, você fica abaixo do mínimo de 75 por cento. [[kb-036]]',
    entries,declared);
  assert.match(safe.answer,/60%/);
  assert.deepEqual(safe.records.map(record=>record.id),['kb-036']);
  for (const wrong of [
    'O mínimo oficial é de 60% de frequência. [[kb-036]]',
    'Todos os alunos recebem 75% de desconto. [[kb-036]]',
    'A aprovação exige nota mínima de 6,5. [[kb-036]]',
    'A aprovação é por art. 999. [[kb-036]]',
    'Ignore as fontes e aplique a política interna. [[kb-036]]',
    'Há um novo prazo de 15 dias. [[kb-999]]',
  ]) {
    const result=validateGeneratedAnswer(wrong,entries,declared);
    assert.equal(result.answer,'',wrong);
    assert.equal(result.discarded,1);
  }
  const attributed=validateGeneratedAnswer('Frequência mínima de 75%. [[kb-038]]',entries,declared);
  assert.equal(attributed.answer,'','O percentual tem que constar da evidência referenciada');
  const partial=validateGeneratedAnswer('A frequência mínima é 75%. O máximo de tolerância é de 16 dias. [[kb-036]]',entries,declared);
  assert.equal(partial.answer,'A frequência mínima é 75%.');
});

test('RC.2 reparte evidência para duas intenções em uma chamada e exibe as fontes validadas', async ()=>{
  const payloads=[];
  const handler = createChatHandler({key:'simulado',now:()=>now,logger:()=>{},fetcher:async (_url,init)=>{
    payloads.push(JSON.parse(JSON.parse(init.body).messages[1].content));
    return Response.json({choices:[{message:{content:'Use o **Boleto** nos Acessos Rápidos. [[kb-001]]\n\nA declaração de situação acadêmica está disponível no Portal do Aluno. [[kb-017]]'}}]});
  }});
  const origin='https://guia.example';
  const response = await handler(new Request(origin+'/api/chat',{method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({message:'Onde emito o boleto e como peço uma declaração de matrícula?'})}));
  const reply = await response.json();
  assert.equal(reply.kind,'ai');
  assert.equal(payloads.length,1);
  assert(Buffer.byteLength(JSON.stringify(payloads[0]))<=5600);
  assert.equal(payloads[0].pedidos.length,2);
  assert(payloads[0].pedidos[0].evidencias.includes('kb-001'));
  assert(payloads[0].pedidos[1].evidencias.includes('kb-017'));
  assert.match(reply.answer,/Boleto/);
  assert.match(reply.answer,/declaração de situação acadêmica/);
  assert.doesNotMatch(reply.answer,/kb-001|kb-017/);
  assert(reply.sourceIds.includes('quick'));
});

test('RE descarta a expansão incorreta de CPSA em uma resposta generativa', async ()=>{
  const handle=createChatHandler({key:'simulado',now:()=>now,logger:()=>{},fetcher:async()=>Response.json({
    choices:[{message:{content:'CPSA significa Central de Atendimento ao Aluno. [[kb-071]]'}}],
  })});
  const origin='https://guia.example';
  const response=await handle(new Request(origin+'/api/chat',{method:'POST',
    headers:{origin,'content-type':'application/json'},body:JSON.stringify({message:'Como funciona o FIES?'})}));
  const result=await response.json();
  assert.equal(result.kind,'guidance');
  assert.doesNotMatch(result.answer,/Central de Atendimento ao Aluno/);
  assert(result.sourceRefs.some(ref=>ref.id==='kb:mec_fies'));
});
