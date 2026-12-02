import data from './ceuma.json' with {type:'json'};
import {questions} from '../../src/data/knowledge.js';

const sourceStatuses = new Set([
  'publicacao_localizada','norma_listada','vigencia_a_confirmar','versao_a_confirmar','historico',
  'excluido_escopo','parcial','nao_autoritativo','pagina_verificada','referencia_oficial','interface_antiga',
]);
const excludedStatuses = new Set(['historico','excluido_escopo','nao_autoritativo']);
const recordStatuses = new Set([
  'orientacao_documentada','norma_documentada','pagina_verificada','confirmar_edital_ou_contrato',
  'confirmar_procedimento','confirmar_vigencia','data_prevista',
]);
const allowedHosts = new Set(['www.extranet.ceuma.br','aluno.ceuma.br','comunicar.ceuma.br','acessounico.mec.gov.br']);
const text = value => typeof value === 'string' && value.trim().length > 0;
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const isoDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;

function officialUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && allowedHosts.has(url.host) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateKnowledge(base) {
  const check = (condition, name) => { if (!condition) throw new Error('Base CEUMA inválida: ' + name); };
  check(object(base) && base.schemaVersion === '1.0' && isoDate(base.reviewDate), 'versão ou data de revisão');
  const calendar = base.policies?.calendarPolicy;
  check(object(base.policies?.statusRules) && [...recordStatuses].every(status=>text(base.policies.statusRules[status])) &&
    calendar?.timezone === 'America/Fortaleza' && Array.isArray(calendar.supportedYears) &&
    calendar.supportedYears.length > 0 && new Set(calendar.supportedYears).size === calendar.supportedYears.length &&
    calendar.supportedYears.every(year=>Number.isInteger(year) && year >= 2000 && year < 2100), 'políticas');
  check(object(base.sources), 'fontes');
  for (const [id, source] of Object.entries(base.sources)) {
    check(/^[a-z][a-z0-9_]*$/.test(id) && object(source) && text(source.title) && text(source.scope) &&
      text(source.note) && sourceStatuses.has(source.status) &&
      (source.date === null || isoDate(source.date) || /^\d{4}$/.test(source.date)) &&
      (source.url === null || officialUrl(source.url)), id);
  }
  check(Array.isArray(base.excludedNotes) && base.excludedNotes.every(note=>
    note && Object.hasOwn(base.sources,note.sourceId) && text(note.reason)), 'exclusões');
  check(Array.isArray(base.records) && base.records.length > 0, 'registros');
  const ids = new Map();
  for (const record of base.records) {
    check(object(record) && /^kb-\d+$/.test(record.id) && !ids.has(record.id), 'identificador de registro');
    const {id,status,sourceRefs,year,semester,startDate,endDate} = record;
    ids.set(id,record);
    check([record.title,record.category,record.scope,record.content].every(text) &&
      Array.isArray(record.keywords) && record.keywords.length > 0 && record.keywords.every(text) &&
      isoDate(record.lastReviewed) && recordStatuses.has(status), id);
    check(Array.isArray(sourceRefs) && sourceRefs.length > 0 && sourceRefs.every(ref=>
      ref && Object.hasOwn(base.sources,ref.sourceId) && !excludedStatuses.has(base.sources[ref.sourceId].status) &&
      text(ref.locator)) && sourceRefs.some(ref=>base.sources[ref.sourceId].status !== 'interface_antiga'), id + ' fontes');
    if (record.category === 'calendario') {
      check(status === 'data_prevista' && calendar.supportedYears.includes(year) &&
        [year + '.1',year + '.2'].includes(semester) && isoDate(startDate) && isoDate(endDate) &&
        startDate.startsWith(year + '-') && endDate.startsWith(year + '-') && startDate <= endDate &&
        sourceRefs.every(ref=>ref.sourceId === 'cal' + year), id + ' período');
    } else {
      check(year === null && semester === null && startDate === undefined && endDate === undefined &&
        status !== 'data_prevista', id + ' período');
    }
  }
  const mappings = base.legacyCrosswalk?.items;
  check(object(mappings) && Object.keys(mappings).length === questions.length &&
    questions.every(({id})=>Object.hasOwn(mappings,id) && Array.isArray(mappings[id]) &&
      new Set(mappings[id]).size === mappings[id].length &&
      mappings[id].every(target=>ids.get(target)?.year === null)),
  'correspondências legadas');
  return base;
}

export const knowledge = validateKnowledge(data);
const byId = new Map(knowledge.records.map(record=>[record.id,record]));

export function knowledgeRecords(ids) {
  return ids.map(id=>byId.get(id)).filter(Boolean);
}

export function sourceReferences(records) {
  const grouped = new Map();
  for (const record of records) {
    for (const {sourceId,locator} of record.sourceRefs ?? []) {
      if (!grouped.has(sourceId)) grouped.set(sourceId,new Set());
      grouped.get(sourceId).add(locator);
    }
  }
  return [...grouped].map(([id,locators])=>{
    const {title,url} = knowledge.sources[id];
    return {id:'kb:' + id,label:title + ' · ' + [...locators].join('; '),url};
  });
}
