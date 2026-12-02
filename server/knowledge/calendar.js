import {normalize} from '../../src/utils/searchQuestions.js';
import {knowledge, sourceReferences} from './catalog.js';
import {compatibleScope, scopeOf, isFollowUp} from './retrieval.js';

const policy = knowledge.policies.calendarPolicy;
const dateParts = new Intl.DateTimeFormat('pt-BR',{timeZone:policy.timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const longDate = new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
const records = knowledge.records.filter(item=>item.category === 'calendario');
const caveat = 'Datas previstas no calendário fornecido, sujeitas a alterações. A versão mais recente ainda não foi confirmada.';
const clarification = (answer, missing) => ({answer,sourceIds:missing ? [] : ['calendar'],sourceRefs:[],missing});
const temporal = /\b(?:quando|data|periodo|prazo|proxim[ao]s?|calendario|ate que dia|em que dia)\b/;

function todayInFortaleza(clock) {
  const parts = Object.fromEntries(dateParts.formatToParts(clock).map(({type,value})=>[type,value]));
  return {year:Number(parts.year),semester:Number(parts.month) <= 6 ? 1 : 2,iso:parts.year + '-' + parts.month + '-' + parts.day};
}

export function currentCalendarPeriod(clock) {
  const {year,semester} = todayInFortaleza(clock);
  return policy.supportedYears.includes(year) ? year + '.' + semester : null;
}

function periodOf(value, today) {
  const normalized = normalize(value);
  const matches = [...value.matchAll(/\b(20\d{2})(?:[./-](\d+))?\b/g)];
  const first = /\b(?:primeiro semestre|semestre 1|1 semestre)\b/.test(normalized);
  const second = /\b(?:segundo semestre|semestre 2|2 semestre)\b/.test(normalized);
  if (first && second) return {ambiguous:true};
  const stated = first ? 1 : second ? 2 : undefined;
  if (matches.length) {
    if (matches.some(([, , semester])=>semester && (!['1','2'].includes(semester) ||
      (stated && stated !== Number(semester))))) return {ambiguous:true};
    const unique = [...new Map(matches.map(([,year,semester])=>{
      const value = {year:Number(year),semester:Number(semester) || stated};
      return [JSON.stringify(value),value];
    })).values()];
    const compare = /\b(?:compar\w*|versus|vs|entre)\b/.test(normalized) || /\b20\d{2}(?:[./-][12])?\s+e\s+20\d{2}\b/.test(value);
    return unique.length > 1 && !compare ? {ambiguous:true} : {periods:unique};
  }
  if (/\b(?:ano que vem|proximo ano|ano seguinte)\b/.test(normalized)) return {periods:[{year:today.year+1,semester:stated}]};
  if (/\b(?:ano passado|ano anterior)\b/.test(normalized)) return {periods:[{year:today.year-1,semester:stated}]};
  if (/\b(?:proximo semestre|semestre que vem|semestre seguinte)\b/.test(normalized)) {
    return {periods:[{year:today.year+(today.semester===2 ? 1 : 0),semester:3-today.semester}]};
  }
  if (/\b(?:semestre passado|semestre anterior)\b/.test(normalized)) {
    return {periods:[{year:today.year-(today.semester===1 ? 1 : 0),semester:3-today.semester}]};
  }
  if (/\b(?:este semestre|neste semestre|semestre atual)\b/.test(normalized)) {
    return {periods:[{year:today.year,semester:today.semester}]};
  }
  if (/\b(?:este ano|neste ano|ano atual)\b/.test(normalized)) return {periods:[{year:today.year,semester:stated}]};
  return stated ? {semester:stated} : {};
}

export function statedCalendarPeriods(value, clock) {
  return periodOf(value,todayInFortaleza(clock)).periods ?? [];
}

const events = [
  ['publication',/\b(?:nota|notas|resultado)\b.*\b(?:sai|saem|sair|publica\w*|divulg\w*|disponiv\w*|aparece\w*|lancad\w*)\b|\b(?:sai|saem|sair|publica\w*|divulg\w*|disponiv\w*|aparece\w*|lancad\w*)\b.*\b(?:nota|notas|resultado)\b/],
  ['diaries',/\bdiarios?\b/],
  ['review',/\brevis(?:ao|ar)\b/],
  ['retification',/\bretific(?:acao|ar)\b/],
  ['substitute',/\bsubstitutiv[ao]s?\b/],
  ['graduation',/\bcolacao\b/],
  ['classes',/\b(?:aulas?|volta as aulas)\b/],
  ['semesterEnd',/\b(?:encerramento|termin\w*|fim)\b.*\bsemestre\b/],
  ['semesterStart',/\b(?:inicio|comec\w*|abre|abertura)\b.*\bsemestre\b/],
  ['assessment',/\b(?:avaliacoes|avaliacao|provas?|regimental|regimentais|bimestre)\b/],
  ['readmission',/\b(?:readmissao|reingresso)\b/],
  ['vacation',/\bferias\b/],
  ['placement',/\bestagio\b/],
  ['activities',/\batividades complementares\b/],
  ['dependencyCancel',/\b(?:cancel\w*)\b.*\bdependencia\b/],
  ['adaptation',/\b(?:adaptacao|dependencia|regime especial|mudanca de (?:turno|turma|campus))\b/],
  ['credit',/\baproveitamento\b/],
  ['enrollment',/\b(?:matricula|rematricula)\b/],
  ['educators',/\bencontro de educadores\b/],
  ['representatives',/\brepresentantes de turma\b/],
  ['selfAssessment',/\bautoavaliacao\b/],
  ['seminars',/\bseminarios?\b/],
];

function eventOf(q) {
  return events.find(([,pattern])=>pattern.test(q))?.[0];
}

const eventSubjects = {
  substitute:'avaliação substitutiva',assessment:'avaliação',review:'revisão de notas',
  retification:'retificação de nota',readmission:'readmissão',credit:'aproveitamento de estudos',
  activities:'atividades complementares',enrollment:'matrícula',
  adaptation:'adaptação ou dependência',dependencyCancel:'cancelamento de dependência',
};

export function calendarSubject(value) {
  const q = normalize(value);
  if (/\b(?:fies|prouni|calendario do ava|ava|boleto|declaracao)\b/.test(q)) return null;
  return eventSubjects[eventOf(q)] ?? null;
}

function audienceOf(q) {
  return {
    group:q.match(/\b(calour[oa]s?|veteran[oa]s?|ingressantes?)\b/)?.[0]?.match(/^veteran/) ? 'veterano' :
      /\b(?:calour[oa]s?|ingressantes?)\b/.test(q) ? 'calouro' : undefined,
    formation:q.match(/\b(primeira|segunda|terceira|quarta) formacao\b/)?.[1] ??
      ({1:'primeira',2:'segunda',3:'terceira',4:'quarta'})[q.match(/\b([1-4])(?: a)? formacao\b/)?.[1]],
    bimestre:q.match(/\b(primeiro|segundo) bimestre\b/)?.[1] ??
      ({1:'primeiro',2:'segundo'})[q.match(/\b([12])(?: o)? bimestre\b/)?.[1]],
  };
}

function canCarryEvent(q) {
  return /^(?:e )?(?:a |o |em |no |na |de )?20\d{2}\b/.test(q) ||
    /^(?:e )?(?:a |o |qual (?:e )?(?:a |o )?)?(?:data|prazo|semestre|ano)\b/.test(q) ||
    /^(?:e )?(?:para |no |na |em )?(?:ead|presencial|veteran\w*|calour\w*|este ano|ano que vem|proximo semestre)\b/.test(q) ||
    /^(?:e )?(?:quando|e)\b.*\b(?:isso|essa|esse|ano que vem|semestre|20\d{2})\b/.test(q);
}

function matchesEvent(item, intent, q) {
  const title = normalize(item.title);
  const kind = eventOf(title);
  if (intent === 'credit' && kind === 'adaptation') {
    return /\b(?:inicio|comec\w*|abre|abertura)\b/.test(q) && /\baproveitamento\b/.test(title);
  }
  if (kind !== intent) return false;
  if (intent === 'review' || intent === 'diaries') {
    if (/\bsubstitutiv[ao]s?\b/.test(q)) return /\bsubstitutiva\b/.test(title);
    if (/\bbimestre\b/.test(q)) return /\bbimestre\b/.test(title);
  }
  if (['adaptation','credit'].includes(intent)) {
    if (/\b(?:inicio|comec\w*|abre|abertura)\b/.test(q)) return title.startsWith('inicio');
    if (/\b(?:final|fim|ate quando)\b/.test(q)) return title.includes('final');
  }
  if (intent === 'placement') {
    if (/\bnao obrigatorio\b/.test(q)) return /\bnao obrigatorio\b/.test(title);
    if (/\bobrigatorio\b/.test(q)) return /\bestagio obrigatorio\b/.test(title);
  }
  return true;
}

function formatEvent(item, today) {
  const [start,end] = [item.startDate,item.endDate];
  const format = date=>longDate.format(new Date(date));
  let date = start === end ? format(start) : start.slice(0,7) === end.slice(0,7)
    ? Number(start.slice(-2)) + ' a ' + format(end)
    : format(start) + ' a ' + format(end);
  if (item.id === 'kb-163') date = format(start) + ' e ' + format(end) +
    ' (p. 8; a p. 9 indica um intervalo. A programação de 31/07 precisa de confirmação.)';
  const passed = end < today.iso ? ' (data já passou)' : '';
  return item.semester + ' — ' + item.title + ': ' + date + passed + '.';
}

export function resolveCalendar(message, history, clock) {
  const today = todayInFortaleza(clock);
  const q = normalize(message);
  const current = periodOf(message,today);
  let intent = eventOf(q);
  if (/\b(?:quando|qual|data)\b.*\b(?:inicio|comec\w*)/.test(q) && /\baulas?\b/.test(q)) intent = 'classes';

  const ownDateIntent = temporal.test(q) || /\b(?:comec\w*|encerramento|inicio|termin\w*)\b/.test(q) ||
    (intent && (current.periods || current.semester || current.ambiguous) &&
      !/^(?:como|por que|qual (?:e )?a regra)\b/.test(q));
  const continuation = canCarryEvent(q) || (intent && /^e\b/.test(q) && temporal.test(q)) ||
    (isFollowUp(message) && !intent && /\b(?:data|prazo|quando)\b/.test(q) &&
    !/\b(?:boleto|pagamento|documento|taxa|multa|valor|biblioteca|fies|prouni)\b/.test(q));
  let previousQuery = '';
  let previousPeriod;
  let previousAudience = {};
  let previousScope = {};
  for (const turn of history.filter(turn=>turn.role==='user').reverse()) {
    if (!continuation) break;
    const earlier = normalize(turn.content);
    const earlierIntent = eventOf(earlier);
    const period = periodOf(turn.content,today);
    if (!earlierIntent && !canCarryEvent(earlier)) break;
    const audience = audienceOf(earlier);
    for (const [key,value] of Object.entries(audience)) if (value) previousAudience[key] ??= value;
    const scope = scopeOf(earlier);
    for (const [key,value] of Object.entries(scope)) if (value) previousScope[key] ??= value;
    previousPeriod ??= period.periods ?? (period.semester ? [{year:today.year,semester:period.semester}] : undefined);
    if (earlierIntent) {
      if (!temporal.test(earlier) && !period.periods && !/\b(?:inicio|comec\w*|fim)\b/.test(earlier)) break;
      intent ??= earlierIntent;
      previousQuery = earlier;
      break;
    }
  }
  if (!ownDateIntent && !(continuation && previousQuery)) return null;
  if (!intent) {
    const unsupported = current.periods?.find(period=>!policy.supportedYears.includes(period.year));
    if (unsupported && /\bcalendario\b/.test(q)) {
      return clarification('Não tenho o calendário de ' + unsupported.year + ' na base do guia. Consulte o calendário oficial do CEUMA.');
    }
    return /\bcalendario\b/.test(q) ? clarification('Qual evento, ano e semestre do calendário você quer consultar?','event') : null;
  }
  if (/\bceupi\b/.test(q)) return clarification('A base do guia cobre o calendário do CEUMA. Consulte o calendário da sua instituição para esse evento.');
  if (current.ambiguous) return clarification('Qual ano e semestre você quer consultar? Se quiser comparar períodos, indique os dois.','ambiguousPeriod');
  if (intent === 'publication') {
    return clarification('Não encontrei uma data confirmada de publicação de notas. O prazo de entrega dos diários não garante que a nota estará disponível. Confira pelo Portal do Aluno.');
  }
  const effective = current.periods?.map(period=>({...period,semester:period.semester ??
    (continuation && previousPeriod?.length === 1 ? previousPeriod[0].semester : undefined)})) ?? (current.semester
    ? (previousPeriod ?? [{year:today.year}]).map(({year})=>({year,semester:current.semester}))
    : previousPeriod);
  const next = /\bproxim[ao]s?\b/.test(q) && !/\bproxim[ao]s? (?:ano|semestre)\b/.test(q);
  if (!effective && !next) return clarification('Qual ano e semestre você quer consultar? Por exemplo, 2026.2 ou 2027.1.','period');
  const periods = effective ?? [{year:today.year}];
  const groups = [];
  const selected = [];
  const requested = scopeOf(message);
  const scope = {...previousScope};
  for (const [key,value] of Object.entries(requested)) if (value) scope[key] = value;
  const audience = {...previousAudience};
  for (const [key,value] of Object.entries(audienceOf(q))) if (value) audience[key] = value;
  const eventQuery = q + (intent === eventOf(q) && intent !== eventOf(previousQuery) &&
    !['diaries','review'].includes(intent) ? '' : ' ' + previousQuery);

  for (const {year,semester} of periods) {
    if (!policy.supportedYears.includes(year)) {
      groups.push('Não tenho o calendário de ' + year + ' na base do guia. Consulte o calendário oficial do CEUMA.');
      continue;
    }
    let matches = records.filter(item=>item.year === year && (!semester || item.semester === year + '.' + semester))
      .filter(item=>matchesEvent(item,intent,eventQuery) && compatibleScope(item,scope))
      .filter(item=>{
        const title = normalize(item.title);
        const itemAudience = audienceOf(title);
        if (['classes','enrollment'].includes(intent) && audience.group && (itemAudience.group || itemAudience.formation) &&
          !title.includes(audience.group)) return false;
        if (intent === 'classes' && audience.formation && itemAudience.formation !== audience.formation &&
          !(title.includes('ead') && scope.modality === 'ead')) return false;
        if (audience.bimestre && itemAudience.bimestre !== audience.bimestre) return false;
        return !next || item.endDate >= today.iso;
      }).sort((a,b)=>a.startDate.localeCompare(b.startDate));
    if (!matches.length) {
      groups.push('Não encontrei uma data para esse evento em ' + year + (semester ? '.' + semester : '') +
        ' no calendário disponível para o recorte informado.');
      continue;
    }
    if (intent === 'classes' && !scope.mixedModalities) {
      const modalities = new Set(matches.map(item=>scopeOf(item.title).modality));
      if (modalities.size > 1 && !scope.modality) return clarification('Você estuda na modalidade presencial ou EaD?','modality');
      if (matches.filter(item=>item.semester === matches[0].semester).length > 1 &&
        modalities.has('presencial') && !audience.formation) {
        return clarification(audience.group ? 'Qual é a formação da sua turma (primeira, segunda, terceira ou quarta)?' :
          'Você é veterano ou calouro? Para calouros presenciais, informe também a formação da turma.',audience.group ? 'formation' : 'audience');
      }
    }
    if (next) matches = matches.slice(0,1);
    if (intent === 'enrollment' && !audience.group && matches.some(item=>audienceOf(normalize(item.title)).group)) {
      return clarification('Você é veterano ou calouro?','audience');
    }
    if (matches.length > 5 || selected.length + matches.length > 8) {
      return clarification('Qual semestre, bimestre ou público desse evento você quer consultar?','details');
    }
    selected.push(...matches);
    groups.push(...matches.map(item=>formatEvent(item,today)));
  }
  const includesDiaries = selected.some(item=>eventOf(normalize(item.title)) === 'diaries');
  if (includesDiaries) groups.push('A entrega dos diários não garante a publicação das notas nessa data.');
  if (selected.length && (scope.campus || /\bcurso (?:de|do|da)\b/.test(q))) {
    groups.push('Para o seu curso ou campus, confirme a aplicação das datas no calendário oficial.');
  }
  if (selected.length) groups.push(caveat);
  return {answer:groups.join('\n'),sourceIds:['calendar'],sourceRefs:sourceReferences(selected)};
}
