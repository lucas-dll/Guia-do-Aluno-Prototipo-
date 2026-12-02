import {questions} from '../../src/data/knowledge.js';
import {normalize, searchQuestions} from '../../src/utils/searchQuestions.js';
import {knowledge, knowledgeRecords} from './catalog.js';

const ignored = new Set(('a o as os e de da do das dos em no na nos nas um uma ao aos eu ja meu minha meus minhas ' +
  'ele ela esse essa deste este esta isso isto aquilo entao qual quais onde como quando que quem se para por com ' +
  'sem ate pode posso consigo fazer faco obter pegar tirar quero preciso informa informar saiba sera vai ' +
  'prazo prazos data datas procedimento trocar troca dia periodo semestre ano ceuma aluno alunos proximo anterior ' +
  'correto erro errada errado erradas errados lancada lancado pedido solicitacao requerimento ' +
  'exata exato diferenca compare historico antigo dizia inicia comeca comecam inicio final fim').split(' '));
const synonym = value => normalize(value)
  .replace(/\b2\s*(?:a\s*)?via\b/g,'segunda via')
  .replace(/\b(?:a distancia|ensino remoto)\b/g,'ead')
  .replace(/\b(?:pro uni)\b/g,'prouni')
  .replace(/\b(?:nota (?:foi )?(?:lancada |digitada )?(?:errada|incorreta)|corrigir (?:a )?nota|erro na nota)\b/g,'retificacao nota')
  .replace(/\b(?:volta das aulas|volta as aulas|primeiro dia de aula)\b/g,'inicio aulas')
  .replace(/\b(?:calouro[as]?|novato[as]?|ingressante[s]?)\b/g,'calouro')
  .replace(/\b(?:veterano[as]?)\b/g,'veterano')
  .replace(/\b(?:provas?|regimentais)\b/g,'avaliacao')
  .replace(/\b(?:substitutivas?|substituicao de avaliacao)\b/g,'substitutiva');

const tokens = value => [...new Set(synonym(value).split(' ').filter(word=>
  word.length >= 3 && /[a-z]/.test(word) && !ignored.has(word)))];
const grams = value => new Set(tokens(value));
const contains = (text,phrase) => (' ' + text + ' ').includes(' ' + phrase + ' ');

function oneEdit(a,b) {
  if (a.length < 5 || b.length < 5 || Math.abs(a.length-b.length) > 1) return false;
  if (a.length > b.length) [a,b] = [b,a];
  let index = 0;
  while (index < a.length && a[index] === b[index]) index++;
  if (a.length !== b.length) return a.slice(index) === b.slice(index+1);
  return a.slice(index+1) === b.slice(index+1) ||
    (a[index] === b[index+1] && a[index+1] === b[index] && a.slice(index+2) === b.slice(index+2));
}

function indexed(record) {
  return {
    record, titles:grams(record.title), keys:grams(record.keywords.join(' ')), body:grams(record.content),
    phrases:[...new Set(record.keywords.map(value=>tokens(value).join(' ')))].filter(phrase=>phrase.includes(' ')),
  };
}

const general = knowledge.records.filter(record=>record.category !== 'calendario').map(indexed);
const termFrequency = new Map();
for (const {titles,keys} of general) {
  for (const term of new Set([...titles,...keys])) termFrequency.set(term,(termFrequency.get(term) ?? 0)+1);
}
const specializations = new Set(knowledge.records.flatMap(record=>tokens(record.scope)));
const legacy = questions.filter(item=>knowledge.legacyCrosswalk.items[item.id].length === 0).map(item=>indexed({
  ...item,title:item.question,content:[item.summary,...item.steps,...item.cautions].join(' '),
}));

export function scopeOf(value) {
  const q = normalize(value);
  const modalities = [...new Set(q.match(/\b(?:ead|a distancia|semipresencia(?:l|is)|presencia(?:l|is))\b/g) ?? [])]
    .map(word=>word === 'ead' || word === 'a distancia' ? 'ead' : word.startsWith('semi') ? 'semipresencial' : 'presencial');
  return {
    modality:new Set(modalities).size === 1 ? modalities[0] : undefined,
    mixedModalities:new Set(modalities).size > 1,
    medicine:/\bmedicina\b/.test(q),
    campus:q.match(/\b(?:renascenca|anil|cohama|imperatriz|sao luis|bacabal|pinheiro|sao jose de ribamar|teresina)\b/)?.[0],
  };
}

export function compatibleScope(record, requested) {
  const titleScope = normalize(record.title + ' ' + record.scope);
  const {modality,medicine,campus} = requested;
  if (medicine && (record.sourceRefs?.some(ref=>ref.sourceId === 'cepe182') || record.category === 'calendario') &&
    !/\bmedicina\b/.test(normalize(record.title))) return false;
  if (record.id === 'kb-046' && (medicine || (!requested.mixedModalities && modality !== 'ead'))) return false;
  if (modality === 'ead' && record.id === 'kb-047') return true;
  const available = scopeOf(titleScope);
  if (modality && available.modality && modality !== available.modality) return false;
  if (campus && available.campus && campus !== available.campus && !/\btodos os campi\b/.test(titleScope)) return false;
  return true;
}

export function isFollowUp(value) {
  const q = normalize(value);
  return /\b(?:isso|isto|esse|essa|este procedimento|nesse caso|desse|dessa)\b/.test(q) ||
    /^(?:e\b|qual (?:o |e o )?(?:prazo|passo|data)|quais (?:documentos|dados))/.test(q);
}

const followUpWords = new Set(['dados','documentos','passo','passos','devo','conferir','antes','depois',
  'pagar','presencial','ead','semipresencial','medicina','nesse','caso','desse','dessa','proximos','tambem']);
const canInherit = value => isFollowUp(value) && tokens(value).every(word=>followUpWords.has(word));

function rank(query, index, scope) {
  const queryParts = tokens(query).filter(word=>!['presencial','ead','semipresencial','medicina',scope.campus].includes(word));
  const phraseText = queryParts.join(' ');
  const topics = normalize(query);
  return index.filter(({record})=>compatibleScope(record,scope) &&
    (record.category !== 'fies' || /\b(?:fies|aditamento|financiamento)\b/.test(topics)) &&
    (record.category !== 'prouni' || /\b(?:prouni|pro uni|bolsas?)\b/.test(topics))).map(entry=>{
    let evidence = 0;
    let exact = 0;
    let score = 0;
    for (const word of queryParts) {
      if (entry.titles.has(word) || entry.keys.has(word)) {
        const common = (termFrequency.get(word) ?? 0) >= 7;
        score += (entry.titles.has(word) ? 7 : 5) - (common ? 2 : 0);
        evidence++;
        exact++;
      } else if ([...entry.titles,...entry.keys].some(known=>oneEdit(word,known))) {
        score += 4;
        evidence++;
      } else if (entry.body.has(word) && !specializations.has(word)) {
        score += 1;
      }
    }
    for (const phrase of entry.phrases) if (contains(phraseText,phrase)) score += 5;
    if (evidence && entry.record.id === 'kb-046' && scope.modality === 'ead') score += 8;
    if (evidence && entry.record.status === 'norma_documentada') score += 2;
    return {record:entry.record,evidence,exact,score};
  }).filter(row=>row.evidence > 0 && (queryParts.length < 2 || row.exact || row.evidence >= 2) &&
    row.score >= (queryParts.length < 4 ? 4 : 7))
    .sort((a,b)=>b.score-a.score || a.record.id.localeCompare(b.record.id));
}

export function studyCreditScope(value) {
  const q = normalize(value);
  const credit = /\b(?:aproveit\w*|equivalenc\w*)\b/.test(q) ||
    (/\b(?:dispensar|dispensa|validar|validacao)\b/.test(q) && /\b(?:disciplinas?|cadeiras?|creditos)\b/.test(q));
  if (/\b(?:notorio saber|aproveitamento extraordinario|extraordinario aproveitamento|abreviacao do curso|conclu\w* .*antecipad\w*)\b/.test(q)) return 'extraordinary';
  if (!credit) return null;
  const financing = /\b(?:fies|aditamento)\b/.test(q) &&
    !/\b(?:sem fies|nao (?:tenho|uso|utilizo|possuo) (?:o )?fies)\b/.test(q);
  if (financing) return 'fies';
  if (/\bdisciplinas? isoladas?\b/.test(q) &&
    (!/\b(?:ja cursei|ja fiz|aprovad[ao]s?|transferid\w*)\b/.test(q) || /\b(?:pretendo|posso cursar|quero cursar|autorizacao previa)\b/.test(q))) return 'isolated';
  if (/\b(?:aproveitamento de estudos|disciplinas?|cadeiras?|equivalenc\w*|curriculos?|transferid\w*|transferencia|creditos)\b/.test(q)) return 'ordinary';
  return null;
}

export function noteProcedures(value) {
  const q = normalize(value);
  const correction = /\bretific\w*\b|\bnota\b.{0,55}\b(?:diferente|divergente|digitada errada|lancada errada)\b/.test(q);
  const review = /\brevis\w*\b|\b(?:questao|questoes|correcao)\b.{0,70}\b(?:injust\w*|errad\w*|discord\w*)\b|\bdiscord\w*\b.{0,55}\bcorrecao\b/.test(q);
  return {correction,review};
}

function scopedRecords(message,scope) {
  const q = normalize(message);
  const credit = studyCreditScope(message);
  const creditIds = {
    ordinary:['kb-030','kb-031'],
    isolated:['kb-032'],
    fies:['kb-070'],
    extraordinary:['kb-077','kb-078',/\b(?:banca|aprovacao|reprovado)\b/.test(q) ? 'kb-080' : 'kb-079'],
  };
  if (credit) return knowledgeRecords(creditIds[credit]).filter(record=>compatibleScope(record,scope));
  const {correction,review} = noteProcedures(q);
  if (correction && review && /\b(?:notas?|prova|questoes?|retific\w*)\b/.test(q)) {
    const ids = scope.modality === 'ead' ? ['kb-046'] : ['kb-038','kb-040'];
    return knowledgeRecords(ids).filter(record=>compatibleScope(record,scope));
  }
  if (/\b(?:atividades complementares|horas complementares)\b/.test(q)) {
    const ids = /\b(?:regist\w*|lanc\w*|anex\w*|envi\w*|solicit\w*)\b/.test(q) ? ['kb-024','kb-022'] :
      ['kb-022','kb-023','kb-024'];
    return knowledgeRecords(ids);
  }
  if (/\b(?:ava|moodle|ambiente virtual)\b/.test(q)) {
    const ids = /\b(?:senha|recuper\w*|esquec\w*)\b/.test(q) ? ['kb-075','kb-128'] :
      /\b(?:atividades?|materiais|tarefas|disciplinas?)\b/.test(q) ? ['kb-126','kb-075'] : ['kb-075','kb-076'];
    return knowledgeRecords(ids).filter(record=>compatibleScope(record,scope));
  }
  if (/\bdeclaracao\b.{0,30}\b(?:matricul\w*|vinculo|situacao academica)\b/.test(q)) return knowledgeRecords(['kb-017']);
  if (/\brematricula\b/.test(q) && !/\b(?:faltas|ausente|retencao|ascensao|dependencia)\b/.test(q)) {
    const id = /\b(?:problema|erro|bloquead\w*|pendencia|nao consegui|nao (?:foi )?conclu\w*)\b/.test(q) ? 'mat-02' : 'mat-01';
    return [legacy.find(entry=>entry.record.id===id).record];
  }
  if (/\bmatricula\b/.test(q) && /\b(?:calour\w*|ingress\w*|primeira matricula)\b/.test(q)) return knowledgeRecords(['kb-072']);
  return null;
}

function relevantHistory(records, history) {
  if (!records.length) return [];
  const keys = new Set(records.map(record=>record.id));
  const recent = [];
  for (let i = history.length - 2; i >= 0; i -= 2) {
    const turn = history[i];
    const index = records[0].id.startsWith('kb-') ? general : legacy;
    const scope = scopeOf(turn.content);
    const best = (scopedRecords(turn.content,scope) ?? [rank(turn.content,index,scope)[0]?.record])[0];
    if (best && !keys.has(best.id)) break;
    if (!best && !canInherit(turn.content)) break;
    recent.unshift(turn,history[i+1]);
  }
  return recent;
}

export function retrieveKnowledge(message, history = []) {
  const {shortcuts} = searchQuestions(message);
  const scope = scopeOf(message);
  if (/\b(?:regimento de 2000|ceupi|prouni de 2024|manual (?:do aluno )?prouni (?:de )?2024)\b/.test(normalize(message))) {
    return {records:[],shortcuts,history:[]};
  }
  const direct = scopedRecords(message,scope);
  if (direct) return {records:direct,shortcuts,history:relevantHistory(direct,history)};
  let ranked = rank(message,general,scope);
  let legacyRanked = rank(message,legacy,scope);
  if (!ranked.length && !legacyRanked.length && canInherit(message)) {
    const previous = history.filter(turn=>turn.role === 'user').reverse();
    for (const turn of previous) {
      const inherited = scopeOf(turn.content);
      if (scope.modality) inherited.modality = scope.modality;
      if (scope.medicine) inherited.medicine = true;
      if (scope.campus) inherited.campus = scope.campus;
      const scoped = scopedRecords(turn.content,inherited);
      if (scoped) return {records:scoped,shortcuts,history:relevantHistory(scoped,history)};
      ranked = rank(turn.content,general,inherited);
      legacyRanked = rank(turn.content,legacy,inherited);
      if (ranked.length || legacyRanked.length || !canInherit(turn.content)) break;
    }
  }
  let records = ranked.filter(row=>row.score >= Math.max(4,ranked[0].score * .58)).slice(0,3).map(row=>row.record);
  if (!records.length && legacyRanked.length) records = [legacyRanked[0].record];
  return {records,shortcuts,history:relevantHistory(records,history)};
}
