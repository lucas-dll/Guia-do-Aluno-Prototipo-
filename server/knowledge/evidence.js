import {normalize} from '../../src/utils/searchQuestions.js';
import {attendanceFrom} from './grades.js';

const hardClaims = /\b((?:20\d{2}[./-][12]\b|\d{4}-\d{2}-\d{2}\b|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\d{1,2}\s+de\s+(?:janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b))|R\$\s*(\d[\d,.]*)|\b(\d+(?:[.,]\d+)?)\s*(?:%|por cento\b)|\b(\d+)\s+(dias?\s+(?:úteis|uteis|corridos?|consecutivos?)|dias?|horas?)\b|\b(\d{4,5}-\d{4})\b|\b([\w.+-]+@[\w.-]+\.[a-z]{2,})\b/gi;
const reference = /\[\[([^\]\n]+)\]\]/g;
const privateLanguage = /\b(?:trechos recuperados|contexto institucional desta consulta|politica interna|atribuir a norma|instruco(?:es)? de curadoria|metadados brutos|prompt interno)\b/;
const citationText = /\b(?:art(?:s)?\.|artigos?|pp?\.|p[aá]ginas?)\s+\d{1,4}\b/i;
const minimumGrades = /\b(?:media|nota)\s+(?:minima(?: de)?|igual ou superior a|necessaria(?: de)?|deve ser|exigida(?: de)?)\s+(\d+(?:[.,]\d+)?)(?!\d|[,.]\d)/g;
const highImpactPhrase = /\b(?:optativ\w*|recurso formal|pode recorrer|reconsideracao|deferimento garantido|aprovacao garantida|direito adquirido)\b/;
const common = new Set('consulte conferir utilizar solicitacao pedido orientacao documento ceuma voce para aluno aluna portal centro sobre confira'.split(' '));
const words = value=>new Set(normalize(value).split(' ').filter(word=>word.length>=4 && !common.has(word)));
const decimal = value=>Number(value.replace(',','.'));
const institutionNumber = value=>normalize(value).replace(/\s+/g,' ');
const sentenceBoundary = /(?<=[?!]|[\p{L}\d%]\.)\s+(?=[\p{Lu}*])/u;
const percentageTerms = {
  attendance:/\b(?:frequencia|presenca|faltas)\b/,
  equivalence:/\b(?:equivalenc\w*|carga horaria|carga total|conteudo)\b/,
  discount:/\b(?:desconto|abatimento)\b/,
  grant:/\b(?:bolsas?|prouni|financiamento)\b/,
};

function percentageTopic(text,index,length) {
  const after = normalize(text.slice(index+length,index+length+40));
  const before = normalize(text.slice(Math.max(0,index-42),index));
  return Object.keys(percentageTerms).find(id=>/^(?:de|da|do|das|dos|em)\b/.test(after) && percentageTerms[id].test(after)) ??
    Object.keys(percentageTerms).find(id=>percentageTerms[id].test(before));
}

function claims(text) {
  return [...text.matchAll(hardClaims)].map(match=>{
    const [raw,date,currency,percent,count,unit,phone,email] = match;
    let key;
    if (date) key = 'date:'+institutionNumber(date);
    else if (currency) key = 'money:'+Number(currency.includes(',') ? currency.replace(/\./g,'').replace(',','.') : currency);
    else if (percent) key = 'percent:'+decimal(percent);
    else if (count) key = 'duration:'+Number(count)+' '+normalize(unit).replace(/^dias?\b/,'dias').replace(/^horas?\b/,'horas');
    else key = (phone ? 'phone:' : 'email:')+(phone ?? email).toLowerCase();
    return {key,raw,index:match.index,percent:percent === undefined ? undefined : decimal(percent),
      type:percent === undefined ? undefined : percentageTopic(text,match.index,raw.length)};
  });
}

function refersToStudent(text,claim,attendance) {
  if (attendance === undefined || !Number.isFinite(attendance) || attendance<0 || attendance>100 || claim.percent !== attendance) return false;
  // Only accept a declared attendance figure in the sentence that contextualizes it.
  const before = normalize(text.slice(Math.max(0,claim.index-90),claim.index).split(/;/).at(-1));
  const after = normalize(text.slice(claim.index+claim.raw.length,claim.index+90));
  const normative = /\b(?:minim[oa]|exigid[oa]|exige|obrigatori[oa]|regra|limite|necessari[oa])\b.{0,26}$/.test(before) ||
    /^(?:de )?(?:(?:frequencia|presenca) )?(?:e|sao|corresponde a) (?:a |o )?(?:frequencia minima|minimo|limite|requisito)/.test(after);
  const explicit = /\b(?:inform\w*|mencion\w*|declarad\w*|voce (?:tem|teve))\b.{0,38}$/.test(before);
  const comparison = /^(?:de )?(?:frequencia|presenca)\b.{0,42}\b(?:abaixo|acima|atinge|supera|cumpre|insuficient\w*|nao basta|nao garante|nao e suficient\w*)\b/.test(after);
  const negatedPremise = /\b(?:nao e verdade|e falso|nao significa|nao basta|nao e suficiente)\b.{0,38}$/.test(before);
  return !normative && (explicit || comparison || negatedPremise) &&
    /\b(?:frequencia|presenca)\b/.test(before+' '+after);
}

function likelySources(text,records) {
  const terms = words(text);
  const ranked = records.map(record=>{
    const title = words(record.title);
    const content = words(record.content);
    let score = 0;
    for (const term of terms) {
      if (title.has(term)) score += 3;
      if (content.has(term)) score++;
    }
    return {record,score};
  }).filter(hit=>hit.score>0).sort((a,b)=>b.score-a.score);
  return ranked.filter((hit, index)=>index===0 || hit.score===ranked[0].score).slice(0,2).map(hit=>hit.record);
}

function hasUnsupportedDetail(text,records,declared) {
  const allowed = records.flatMap(record=>claims(record.content));
  const sourceText = normalize(records.map(record=>record.content+' '+record.title).join(' '));
  if (citationText.test(text)) return true;
  const normalizedValues = value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const criteria = new Set(records.flatMap(record=>[...normalizedValues(record.content).matchAll(minimumGrades)].map(match=>decimal(match[1]))));
  if ([...normalizedValues(text).matchAll(minimumGrades)].some(match=>!criteria.has(decimal(match[1])))) return true;
  // Split sentences without breaking decimal values, dates or Markdown list numbering.
  const sentences = text.split(sentenceBoundary);
  return sentences.some(sentence=>{
    if (claims(sentence).some(claim=>!allowed.some(fact=>fact.key===claim.key &&
      (!claim.type || fact.type===claim.type)) && !refersToStudent(sentence,claim,declared))) return true;
    const q = normalize(sentence);
    if (/\bcpsa (?:e |significa |sigla (?:para|de) )?a? ?central de atendimento\b|\bcentral de atendimento(?: (?:ao|do) aluno)? cpsa\b/.test(q)) return true;
    const highImpact = q.match(highImpactPhrase)?.[0];
    return Boolean(highImpact && !sourceText.includes(highImpact) &&
      !/\bnao (?:encontrei|ha|posso confirmar|confirmei|e garantido)\b/.test(q));
  });
}

export function validateGeneratedAnswer(answer, records, message) {
  const selected = new Map(records.map(record=>[record.id,record]));
  const declared = attendanceFrom(message);
  const parts = [];
  const used = new Map();
  let discarded = 0;
  for (const block of answer.split(/\n\s*\n/)) {
    const ids = [...new Set([...block.matchAll(reference)].flatMap(match=>match[1].split(',').map(id=>id.trim())))];
    let text = block.replace(reference,'').replace(/[ \t]+\n/g,'\n').trim();
    if (!text) continue;
    if (privateLanguage.test(normalize(text)) || /\b(?:kb|fin|not|mat|doc|coo|out)-\d{2,3}\b/i.test(text) ||
      ids.some(id=>!selected.has(id))) {
      discarded++;
      continue;
    }
    const sources = ids.length ? ids.map(id=>selected.get(id)) : likelySources(text,records);
    const supports = sources.length ? sources : records;
    const unsupported = hasUnsupportedDetail(text,supports,declared);
    if (unsupported) {
      discarded++;
      // Keep complete earlier sentences when those facts stand on their own.
      const sentences = text.split(sentenceBoundary);
      const firstUnsupported = sentences.findIndex(sentence=>hasUnsupportedDetail(sentence,supports,declared));
      text = firstUnsupported>0 ? sentences.slice(0,firstUnsupported).join(' ') : '';
      if (!text || !likelySources(text,supports).length) continue;
    }
    parts.push(text);
    for (const record of sources) used.set(record.id,record);
  }
  return {answer:parts.join('\n\n'),records:[...used.values()],discarded};
}
