import test from 'node:test';
import assert from 'node:assert/strict';
import {createChatHandler} from '../server/chat.js';

const origin = 'https://guia.example';
const clock = Date.parse('2026-12-02T15:00:00Z');
function conversation({now = clock, fetcher = () => assert.fail('A conversa deveria ser resolvida no servidor')} = {}) {
  const handle = createChatHandler({key:'simulado',now:()=>now,fetcher,logger:()=>{}});
  const history = [];
  let continuation;
  return async message => {
    const response = await handle(new Request(origin + '/api/chat',{
      method:'POST',headers:{origin,'content-type':'application/json'},
      body:JSON.stringify({message,history:history.slice(-6),continuation}),
    }));
    assert.equal(response.status,200);
    const result = await response.json();
    continuation = result.continuation;
    history.push({role:'user',content:message},{role:'assistant',content:result.answer});
    return result;
  };
}

test('Conversa completa: calcula a substitutiva e confirma o semestre com “Sim”', async ()=>{
  const ask = conversation();
  const start = await ask('Quanto preciso tirar para passar?');
  assert.match(start.answer,/presencial.*semipresencial.*EaD/i);
  assert.match(start.answer,/bimestre/i);
  assert(!start.sourceRefs?.length);
  const calculation = await ask('Presencial, disciplina teórica. Tirei 5 e 8.');
  assert.match(calculation.answer,/6,0.*substitutiva/i);
  assert.match(calculation.answer,/\(5 \+ 8\) \/ 2 = 6,5/);
  assert.match(calculation.answer,/\(6 \+ 8\) \/ 2 = 7,0/);
  assert.match(calculation.answer,/frequência/i);
  assert(calculation.sourceRefs.some(ref=>/182\/2023/.test(ref.label) && /27.*III/.test(ref.label)));
  const period = await ask('E quando é a substitutiva?');
  assert.match(period.answer,/2026\.2\?/);
  assert(!period.sourceRefs?.length && !period.sourceIds?.length);
  const date = await ask('Sim.');
  assert.match(date.answer,/10 a 16 de dezembro de 2026/);
  assert.match(date.answer,/sujeitas a alterações/i);
  assert(date.sourceRefs.some(ref=>/p\. 13/.test(ref.label)));
});

test('Cálculo lida com decimais, ordem das notas, média atingida e limite de 10', async ()=>{
  const ask = conversation();
  const calc = scores => ask('Quanto preciso tirar na substitutiva? Presencial, disciplina teórica. Médias bimestrais: ' + scores);
  assert.match((await calc('8,25 e 4,5')).answer,/5,75.*substitutiva/i);
  assert.match((await calc('8 e 7')).answer,/já atingiu/i);
  assert.match((await calc('3,2 e 2')).answer,/10,8[\s\S]*acima de 10/i);
  assert.match((await calc('11 e 3')).answer,/entre 0 e 10/i);
  assert.match((await calc('-1 e 5')).answer,/entre 0 e 10/i);
  assert.match((await ask('Qual a nota mínima na substitutiva? Presencial, teórico-prática. N1 = 5; N2 = 8.')).answer,/6,0.*substitutiva/i);
});

test('Esclarecimentos curtos preservam modalidade e exigem médias completas', async ()=>{
  const ask = conversation();
  await ask('Quanto preciso tirar para passar?');
  assert.match((await ask('Presencial.')).answer,/teórica/i);
  assert.match((await ask('Teórica. Tirei 5 na prova e 8 no trabalho.')).answer,/médias.*bimestr/i);
  assert.match((await ask('Tirei 5 e 8.')).answer,/6,0.*substitutiva/i);
});

test('Fórmula é restrita à regra geral e não é aplicada a exceções', async ()=>{
  for (const scope of ['EaD','Semipresencial','Medicina presencial teórica','Presencial, disciplina prática',
    'Presencial, atividade extensionista','Presencial, estágio obrigatório','Presencial, TCC']) {
    const result = await conversation()('Quanto preciso tirar para passar? ' + scope + '. Tirei 5 e 8.');
    assert.doesNotMatch(result.answer,/\(6 \+ 8\)|14 -/);
    assert.match(result.answer,/regra|coordenação|docente/i);
  }
});

test('Calendar mantém evento e filtros ao receber período, modalidade, campus e público', async ()=>{
  const ask = conversation();
  await ask('Quando começam as aulas?');
  assert.match((await ask('2027.1.')).answer,/presencial.*EaD/);
  assert.match((await ask('Presencial.')).answer,/veterano ou calouro/i);
  assert.match((await ask('Renascença.')).answer,/veterano ou calouro/i);
  assert.match((await ask('Sou veterano.')).answer,/5 de fevereiro de 2027/);

  const alternative = conversation();
  await alternative('Quando é a substitutiva?');
  assert.match((await alternative('2027.2.')).answer,/9 a 15 de dezembro de 2027/);
  assert.match((await alternative('E a de 2028.2?')).answer,/não tenho o calendário de 2028/i);
});

test('AVA pergunta modalidade e apresenta somente o ambiente e as fontes aplicáveis', async ()=>{
  const ask = conversation();
  const clarification = await ask('Como entro no AVA?');
  assert.match(clarification.answer,/modalidade|presencial/i);
  assert(!clarification.sourceRefs?.length);
  const ead = await ask('Graduação EaD.');
  assert(ead.sourceRefs.some(ref=>ref.url==='https://edu.grupoceuma.com.br/'));
  assert(!ead.sourceRefs.some(ref=>ref.url==='https://ead.ceuma.br/'));
  const presencial = await conversation()('Onde encontro minhas atividades no AVA presencial?');
  assert.match(presencial.answer,/Meus Cursos/i);
  assert.match(presencial.answer,/mudado|diferente/i);
  assert(presencial.sourceRefs.some(ref=>ref.label.includes('pp. 8–10')));
  assert(presencial.sourceRefs.some(ref=>ref.url==='https://ead.ceuma.br/'));
});

test('Troca de assunto descarta esclarecimento pendente e histórico não vira fonte', async ()=>{
  const packets = [];
  const ask = conversation({fetcher:async (_endpoint,request)=>{
    packets.push(JSON.parse(JSON.parse(request.body).messages[1].content));
    return Response.json({choices:[{message:{content:'Use a opção Boleto.'}}]});
  }});
  await ask('Como entro no AVA?');
  assert.match((await ask('Onde consigo a segunda via do boleto?')).answer,/Boleto/);
  assert.equal(packets.length,1);
  assert.deepEqual(packets[0].historico,[]);
  assert(packets[0].trechos.every(record=>record.id!=='kb-075' && record.id!=='kb-076'));
  assert.doesNotMatch((await ask('Presencial.')).answer,/Abrir AVA/);
});

test('Estado expirado ou adulterado não autoriza confirmar um semestre', async () => {
  const fetcher = () => assert.fail('Uma confirmação sem contexto não deve consultar a Groq');
  let time = clock;
  const handle = createChatHandler({key:'simulado',now:()=>time,fetcher,logger:()=>{}});
  const send = async (message,continuation)=> (await handle(new Request(origin+'/api/chat',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message,continuation}),
  }))).json();
  const pending = await send('Quando é a substitutiva?');
  const [payload,signature] = pending.continuation.split('.');
  const changed = (payload[0]==='a' ? 'b' : 'a') + payload.slice(1) + '.' + signature;
  assert.doesNotMatch((await send('Sim',changed)).answer,/10 a 16 de dezembro/);
  time += 31 * 60_000;
  assert.doesNotMatch((await send('Sim',pending.continuation)).answer,/10 a 16 de dezembro/);
});

test('AVA mantém o ambiente para atividades e não pede outra vez a modalidade', async () => {
  const ask = conversation();
  await ask('Como abro o AVA presencial?');
  const reply = await ask('E onde encontro minhas atividades?');
  assert.match(reply.answer,/Meus Cursos/);
  assert(reply.sourceRefs.some(ref=>ref.url==='https://ead.ceuma.br/'));
});

test('Calendário mantém o evento ao corrigir ano e semestre informalmente', async ()=>{
  for (const expression of ['E a de 2027?','A de 2027 no caso.','E em 2027?','Quis dizer 2027.','2027.2 mesmo.']) {
    const ask = conversation();
    await ask('Quando é a substitutiva de 2026.2?');
    assert.match((await ask(expression)).answer,/9 a 15 de dezembro de 2027/,expression);
  }
  const ask = conversation();
  await ask('Quando é a substitutiva de 2026.2?');
  const clarification = await ask('e a de 2-27');
  assert.match(clarification.answer,/quis dizer 2027\?/i);
  assert.doesNotMatch(clarification.answer,/dezembro/);
  assert.match((await ask('A de 2027 no caso.')).answer,/9 a 15 de dezembro de 2027/);
  assert.match((await ask('Do segundo semestre.')).answer,/9 a 15 de dezembro de 2027/);

  const confirmed = conversation();
  await confirmed('Quando é a substitutiva de 2026.2?');
  await confirmed('e a de 2-27');
  assert.match((await confirmed('Sim.')).answer,/9 a 15 de dezembro de 2027/);
  assert.match((await confirmed('Do ano que vem.')).answer,/2027/);
});

test('Atividades do AVA presencial mantêm contexto para recuperar senha', async ()=>{
  const ask = conversation();
  assert.match((await ask('Como acesso minhas atividades no AVA?')).answer,/modalidade/i);
  assert.match((await ask('Faço graduação presencial.')).answer,/Meus Cursos/);
  const recovery = await ask('E se eu esquecer minha senha?');
  assert.match(recovery.answer,/recuperação de acesso/i);
  assert(recovery.sourceRefs.some(ref=>ref.url==='https://ead.ceuma.br/'));
  assert.doesNotMatch(recovery.answer,/envie.*senha/i);
});

test('Contingência factual e resposta combinada usam quebras reais', async ()=>{
  const ask = conversation({fetcher:async()=>Response.json({
    choices:[{message:{content:'A segunda via fica disponível dia 15 de março de 2028.'}}],
  })});
  const fallback = await ask('Onde consigo a segunda via do boleto?');
  assert.match(fallback.answer,/\nCEUMA/);
  assert(!fallback.answer.includes('\\n'));
  const combined = await ask('Como funciona a substitutiva e quando é a prova substitutiva de 2026.2?');
  assert.match(combined.answer,/\n\n2026\.2/);
  assert(!combined.answer.includes('\\n'));
});
