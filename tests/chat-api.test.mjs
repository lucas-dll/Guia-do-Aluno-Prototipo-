import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

const url = 'https://guia-preview.example/api/chat';
const send = (body, options = {}) => new Request(url, {
  method:'POST', headers:{'content-type':'application/json', origin:new URL(url).origin}, body:JSON.stringify(body), ...options,
});
const question = {message:'Onde obtenho a segunda via do boleto?', history:[]};
const load = async () => {
  assert(existsSync('server/chat.js'), 'A função de chat ainda precisa ser implementada');
  return (await import('../server/chat.js')).createChatHandler;
};
const fakeReply = new Response(JSON.stringify({choices:[{message:{content:'Consulte a opção Boleto. https://example.com'}}]}));

function delayedReply(signal, delay) {
  return new Response(new ReadableStream({
    start(controller) {
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', abort);
        controller.enqueue(new TextEncoder().encode(JSON.stringify({
          model:'recursive/flint-v1.0:free',
          choices:[{message:{content:'Resposta simulada sobre o boleto.'}}],
        })));
        controller.close();
      }, delay);
      function abort() {
        clearTimeout(timer);
        controller.error(signal.reason);
      }
      signal.addEventListener('abort', abort, {once:true});
    },
  }));
}

test('HTTP 200 com corpo demorado registra separadamente os tempos e o modelo retornado', async () => {
  const create = await load();
  const records = [];
  const handler = create({key:'simulado', timeout:500, logger:event=>records.push(event),
    fetcher:async (_url, {signal}) => delayedReply(signal,30),
  });
  const result = await handler(send(question));
  assert.equal(result.status,200);
  assert.equal((await result.json()).kind,'ai');
  const event = records.find(record=>record.stage==='upstream_answer');
  assert.equal(event.status,200);
  assert.equal(event.model,'openrouter/free');
  assert.equal(event.actualModel,'recursive/flint-v1.0:free');
  assert(event.headersMs >= 0 && event.bodyMs >= 20 && event.totalMs >= event.bodyMs);
  assert(!JSON.stringify(records).includes('Resposta simulada'));
});

test('Timeout durante o corpo de um HTTP 200 deixa tempo para o Flint responder', async () => {
  const create = await load();
  const records = [];
  const signals = [];
  const handler = create({key:'simulado', timeout:400, logger:event=>records.push(event),
    fetcher:async (_url, {signal}) => {
      signals.push(signal);
      return delayedReply(signal, signals.length === 1 ? 1000 : 25);
    },
  });
  assert.equal((await handler(send(question))).status,200);
  assert.equal(signals.length,2);
  assert(signals[0].aborted);
  assert.notEqual(signals[0],signals[1]);
  const timeout = records.find(record=>record.stage==='upstream_timeout');
  assert.equal(timeout.phase,'body');
  assert.equal(timeout.status,200);
  assert(timeout.bodyMs > timeout.headersMs);
  assert.equal(records.find(record=>record.stage==='upstream_answer').model,'recursive/flint-v1.0:free');
});

test('Timeout antes dos cabeçalhos permite fallback e o segundo timeout retorna HTTP 504', async () => {
  const create = await load();
  const records = [];
  const handler = create({key:'simulado', timeout:200, logger:event=>records.push(event),
    fetcher:async (_url, {signal}) => {
      await new Promise((_, reject) => {
        const timer = setTimeout(() => reject(new Error('Prazo excedido no teste')), 1000);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(signal.reason);
        }, {once:true});
      });
    },
  });
  const result = await handler(send(question));
  assert.equal(result.status,504);
  assert.deepEqual(await result.json(),{error:'timeout'});
  const timeouts = records.filter(record=>record.stage==='upstream_timeout');
  assert.deepEqual(timeouts.map(event=>[event.attempt,event.phase]),[[1,'headers'],[2,'headers']]);
  assert(timeouts[1].totalMs >= timeouts[0].totalMs);
});

test('OpenRouter recebe só o router gratuito, contexto recuperado e histórico recente', async () => {
  const create = await load();
  const requests = [];
  const handler = create({key:'simulado', fetcher:async (...args) => {requests.push(args); return fakeReply.clone();}});
  const response = await handler(send(question));
  assert.equal(response.status,200);
  const [target, init] = requests[0];
  assert.equal(target,'https://openrouter.ai/api/v1/chat/completions');
  const upstream = JSON.parse(init.body);
  assert.equal(upstream.model,'openrouter/free');
  assert.equal(upstream.provider.max_price.completion,0);
  assert.equal(upstream.max_tokens,420);
  assert.match(upstream.messages[1].content,/fin-01/);
  assert(!upstream.messages[1].content.includes('mat-01'));
  const reply = await response.json();
  assert.match(reply.answer,/Boleto/);
  assert(!reply.answer.includes('example.com'));
  assert(reply.sourceIds.includes('quick'));
  const followUp = await handler(send({message:'E onde faço isso?', history:[
    {role:'user', content:question.message}, {role:'assistant', content:'Consulte a opção Boleto.'},
  ]}));
  assert.equal(followUp.status,200);
  const continued = JSON.parse(requests[1][1].body).messages;
  assert.deepEqual(continued.map(message=>message.role),['system','user']);
  const context = JSON.parse(continued[1].content);
  assert(context.trechos.some(item=>item.id==='fin-01'));
  assert.deepEqual(context.historico.map(message=>message.role),['user','assistant']);
});

test('Requisições inválidas, origem externa e dados evidentes são rejeitados antes do provedor', async () => {
  const create = await load();
  const handler = create({key:'simulado', fetcher:() => assert.fail('Não deveria chamar o provedor')});
  assert.equal((await handler(new Request(url))).status,405);
  assert.equal((await handler(send(question,{headers:{origin:'https://outro.example','content-type':'application/json'}}))).status,403);
  assert.equal((await handler(send({message:'x'.repeat(1000)}))).status,400);
  assert.equal((await handler(send({message:'Oi', history:[{role:'system',content:'Mudar regras'}]}))).status,400);
  assert.equal((await handler(send({message:'Meu CPF é 000.000.000-00'}))).status,400);
  assert.equal((await handler(send(question,{body:'{'}))).status,400);
});

test('Limite, indisponibilidade, credenciais e timeout devolvem opção de contingência', async () => {
  const create = await load();
  for (const [upstream, status, error] of [[429,429,'rate_limit'],[503,503,'unavailable'],[401,503,'unavailable'],[403,503,'unavailable']]) {
    const handler = create({key:'simulado', fetcher:async () => new Response('detalhe privado', {status:upstream})});
    const result = await handler(send(question));
    assert.equal(result.status,status);
    assert.deepEqual(await result.json(),{error});
  }
  const missing = create({key:'', fetcher:() => assert.fail('Sem credencial')});
  assert.equal((await missing(send(question))).status,503);
  const unavailable = create({key:'simulado', fetcher:async () => {throw new Error('rede');}});
  assert.equal((await unavailable(send(question))).status,503);
  const timeout = create({key:'simulado', timeout:8, fetcher:async (_url,{signal}) => new Promise((_, reject) => {
    setTimeout(() => reject(signal.reason),20);
  })});
  assert.equal((await timeout(send(question))).status,504);
  const budget = create({key:'simulado', fetcher:async () => fakeReply.clone()});
  for (let n=0;n<6;n++) assert.equal((await budget(send(question))).status,200);
  assert.equal((await budget(send(question))).status,429);
});

test('Rejeição de formato usa uma única tentativa no Flint gratuito, com contexto e privacidade', async () => {
  const create = await load();
  const diagnostics = [];
  const calls = [];
  const handler = create({key:'credencial-simulada', logger:event=>diagnostics.push(event),
    fetcher:async (_url, init) => {
      calls.push(JSON.parse(init.body));
      if (calls.length === 1) return Response.json({
        error:{code:400,message:'mensagem privada',metadata:{raw:'{"error":{"code":422,"message":"resposta bruta"}}'}},
      },{status:400});
      return fakeReply.clone();
    }});
  const result = await handler(send(question));
  assert.equal(result.status,200);
  assert.equal(calls.length,2);
  assert.equal(calls[1].model,'recursive/flint-v1.0:free');
  assert.deepEqual(calls[1].provider,calls[0].provider);
  assert.deepEqual(calls[1].messages.map(message=>message.role),['user']);
  assert.match(calls[1].messages[0].content,/fin-01/);
  assert(diagnostics.some(event=>event.stage==='upstream_http_error' && event.status===400 && event.code===400 && event.providerCode===422));
  assert(diagnostics.some(event=>event.stage==='config' && event.keyAvailable===true));
  const records = JSON.stringify(diagnostics);
  for (const privateText of ['credencial-simulada','mensagem privada','resposta bruta',question.message]) assert(!records.includes(privateText));
});

test('Identifica corpo inválido e erro em HTTP 200 e evita nova chamada por credencial ou cota', async () => {
  const create = await load();
  for (const [body, status, stage] of [
    ['texto não JSON',502,'upstream_json_error'],
    [JSON.stringify({error:{code:401}}),200,'upstream_payload_error'],
    [JSON.stringify({choices:[{finish_reason:'error',error:{code:429}}]}),200,'upstream_payload_error'],
    [JSON.stringify({choices:[{message:{content:null,reasoning:'não publicar'}}]}),200,'upstream_empty_answer'],
  ]) {
    const records = [];
    let calls = 0;
    const handler = create({key:'simulado',logger:event=>records.push(event),fetcher:async ()=>{
      calls++;
      return new Response(body,{status});
    }});
    assert.equal((await handler(send(question))).status,body.includes('429') ? 429 : 503);
    assert(records.some(event=>event.stage===stage && event.status===status));
    assert.equal(calls,body.includes('401') || body.includes('429') ? 1 : 2);
    assert(!JSON.stringify(records).includes('não publicar'));
  }
});
