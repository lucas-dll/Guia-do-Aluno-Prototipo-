import {createHmac, timingSafeEqual} from 'node:crypto';
import {normalize} from '../../src/utils/searchQuestions.js';
import {currentCalendarPeriod, resolveCalendar, statedCalendarPeriods} from './calendar.js';
import {knowledge, sourceReferences} from './catalog.js';
import {gradeReply} from './grades.js';
import {scopeOf} from './retrieval.js';

export const MAX_CONTINUATION_LENGTH = 3072;
const lifetime = 30 * 60_000;
const sign = (payload, key) => createHmac('sha256',key).update('ceuma-chat-continuation/v1:').update(payload).digest('base64url');

export function encodeContinuation(state, key, now) {
  if (!state) return undefined;
  const payload = Buffer.from(JSON.stringify({state,expires:now+lifetime})).toString('base64url');
  const value = payload + '.' + sign(payload,key);
  return value.length <= MAX_CONTINUATION_LENGTH ? value : undefined;
}

export function decodeContinuation(value, key, now) {
  if (!value || value.length > MAX_CONTINUATION_LENGTH || !/^[\w-]+\.[\w-]{43}$/.test(value)) return null;
  const [payload,signature] = value.split('.');
  if (!timingSafeEqual(Buffer.from(signature),Buffer.from(sign(payload,key)))) return null;
  try {
    const {state,expires} = JSON.parse(Buffer.from(payload,'base64url').toString());
    return Number.isFinite(expires) && expires > now ? state : null;
  } catch {
    return null;
  }
}

const environments = {
  presencial:{label:'Disciplinas presenciais',url:'https://ead.ceuma.br/'},
  semipresencial:{label:'Disciplinas semipresenciais',url:'https://ceumasp.grupoceuma.com.br/'},
  graduation:{label:'Graduação EaD',url:'https://edu.grupoceuma.com.br/'},
  specialization:{label:'Especialização EaD',url:'https://posead.grupoceuma.com.br/'},
};
const avaNavigation = knowledge.records.find(({id})=>id==='kb-126');
const affirmative = /^(?:sim(?: isso| claro| mesmo)?|(?:e )?isso(?: ai| mesmo)?|correto|esse mesmo|e esse|pode ser|exatamente|confirmo)$/;
const negative = /^(?:nao(?: (?:e|era) ess[ea](?: ano| semestre| periodo)?)?|outro (?:ano|semestre|periodo))$/;
const avaTopic = /\b(?:ava|moodle|ambiente virtual|sala de aula virtual)\b/;
const explicitPeriod = /\b20\d{2}(?:[./-][12])?\b/g;
const periodPrefix = /^(?:(?:na verdade|quis dizer|me refiro a|estava falando de|isso mesmo|e isso) |(?:e|a|as|o|os|de|do|da|dos|das|em|no|na|para|pra|nao|era|seria|digo|corrigindo|sim|isso) )+/;
const periodSuffix = /(?: (?:mesmo|no caso|entao|por favor|isso|correto|sim))+$/;
const periodValue = /^(?:20\d{2}(?: [12])?|primeiro semestre|segundo semestre|ano que vem|proximo ano|este ano|neste ano|ano passado|neste semestre|este semestre|proximo semestre|semestre passado)$/;
const previousPeriod = /\b(?:(?:primeiro|segundo|[12][º°]?|neste|este|pr[oó]ximo|[uú]ltimo) semestre|semestre (?:passado|[12])|ano que vem|pr[oó]ximo ano|este ano|neste ano|ano passado)\b/gi;
const separateTopic = /\b(?:outro assunto|mudando de assunto|boleto|pagamento|biblioteca|prazo de matricula|rematricula|trancamento|declaracao|fies|prouni|pro uni|atividades complementares|horas complementares)\b/;
const navigationVerb = /\b(?:onde|como|achar|encontr\w*|ver|localiz\w*|procur\w*|buscar|consult\w*|acess\w*|registr\w*)\b/;
const inAvaContent = /\b(?:atividades?|materiais|meus cursos|tarefas|aulas?(?: gravadas)?|disciplinas|notas)\b/;
const avaLocation = /\b(?:por la|ali|nele|dentro|nesse ambiente|na plataforma|na disciplina|nas disciplinas|meus cursos)\b/;
const otherAcademicIntent = /\b(?:retific\w*|revisao de notas?|nota .*errad[ao]|frequencia|faltas|calendario|cronograma|substitutiv[ao]s?)\b/;

function periodFragment(q) {
  return q.replace(periodPrefix,'').replace(/^(?:ano|semestre) (?=\d{2,})/,'').replace(periodSuffix,'')
    .replace(/^(?:([12]) semestre|semestre ([12]))$/,(_,before,after)=>(before ?? after) === '1' ? 'primeiro semestre' : 'segundo semestre');
}

function semesterChoice(q) {
  const fragment = periodFragment(q.replace(/^quero (?:consultar |ver )?/,'').replace(/^so /,''));
  if (/^(?:[12] e [12]|(?:os )?dois(?: semestres)?|ambos(?: os semestres)?|(?:primeiro e segundo) semestres?)$/.test(fragment) &&
    !/^([12]) e \1$/.test(fragment)) return 'both';
  if (/^(?:1|primeiro(?: semestre)?)$/.test(fragment)) return 'first';
  if (/^(?:2|segundo(?: semestre)?)$/.test(fragment)) return 'second';
  return null;
}

function yearCandidates(message,q) {
  const raw = message.replace(/[–—]/g,'-').match(/\b(?:2\s*-\s*\d{2}|20\s*-\s*\d|202\s*-)(?!\d)/)?.[0];
  if (!raw || normalize(raw) !== periodFragment(q)) return null;
  const compact = raw.replace(/\s/g,'');
  if (/^2-\d{2}$/.test(compact)) return ['20'+compact.slice(2)];
  const pattern = compact.split('');
  return knowledge.policies.calendarPolicy.supportedYears.map(String)
    .filter(year=>pattern.every((digit,index)=>digit === '-' || digit === year[index]));
}

function avaReply(q, previous) {
  const ownTopic = avaTopic.test(q);
  if (separateTopic.test(q) || otherAcademicIntent.test(q)) return null;
  const scope = scopeOf(q);
  const graduation = /\bgraduacao\b/.test(q);
  const specialization = /\b(?:especializacao|pos|pos graduacao)\b/.test(q);
  const describesMode = (scope.modality || scope.mixedModalities || graduation || specialization) &&
    !/\b(?:quando|onde|como|prazo|qual|quanto|calendario|nota)\b/.test(q);
  const recovery = /\b(?:senha|credenciais|acesso)\b/.test(q) &&
    /\b(?:esquec\w*|perd\w*|recuper\w*|reset\w*|redefin\w*|nao lembr\w*)\b/.test(q);
  const asksForContent = inAvaContent.test(q) && navigationVerb.test(q);
  const inside = avaLocation.test(q);
  const selectedContent = previous?.missing === 'activityKind' &&
    (ownTopic || inside || /\b(?:disciplina|disciplinas|tarefas|aulas)\b/.test(q));
  const referringBack = /^e\b/.test(q) || /\b(?:isso|nesse caso|por la|nele)\b/.test(q);
  if (!ownTopic && !(previous && (describesMode || recovery || asksForContent || selectedContent ||
    (referringBack && navigationVerb.test(q))))) return null;
  if (previous && !ownTopic && asksForContent && /\batividades?\b/.test(q) &&
    !inside && !referringBack && !selectedContent && !/\b(?:disciplinas?|tarefas|aulas?|meus cursos)\b/.test(q)) {
    return {answer:'Você está falando das atividades das suas disciplinas no AVA ou das horas de atividades complementares?',
      state:{...previous,missing:'activityKind'}};
  }

  const intent = recovery ? 'recovery' : asksForContent || selectedContent ? 'activities' :
    ownTopic ? 'access' : previous.operation;
  const modality = scope.mixedModalities ? null : scope.modality ?? previous?.modality;
  const state = {intent:'ava',operation:intent,modality,missing:'modality'};
  const knownEnvironment = !scope.mixedModalities && !graduation && !specialization && modality === previous?.modality
    ? previous?.environment : undefined;
  if (!modality && !graduation && !specialization) {
    return {answer:'Qual é sua modalidade? Disciplinas presenciais, semipresenciais, graduação EaD ou especialização EaD?',state};
  }
  if (modality === 'ead' && !graduation && !specialization && !knownEnvironment) {
    return {answer:'Seu curso EaD é de graduação ou de especialização?',state:{...state,missing:'level'}};
  }
  const id = specialization ? 'specialization' : graduation && (!modality || modality === 'ead') ? 'graduation' : knownEnvironment ?? modality;
  const environment = environments[id];
  if (!environment) return {answer:'Qual é a modalidade do seu curso?',state};
  const sourceRefs = [{id:'kb:ava_oficial',label:'Ambientes AVA CEUMA · ' + environment.label,url:environment.url}];
  let answer = 'Para abrir seu AVA, use o link **' + environment.label + '** abaixo.';
  if (intent === 'activities') {
    if (id === 'presencial') {
      answer += '\n\n1. Acesse **Meus Cursos**.\n2. Selecione sua disciplina.\n3. Procure as atividades nos tópicos disponíveis.\n\nOs nomes dos menus podem ter mudado desde o tutorial de 2021.';
      sourceRefs.push(...sourceReferences([avaNavigation]).filter(ref=>ref.id!=='kb:ava_oficial'));
    } else {
      answer += '\n\nProcure as atividades dentro da disciplina. Se não encontrar, confira a orientação da sua turma. O guia não tem os nomes dos menus confirmados para essa modalidade.';
    }
  }
  if (intent === 'recovery') answer += '\n\nUse a recuperação de acesso da tela oficial, se disponível. Se precisar de ajuda, procure o atendimento institucional.';
  return {answer,sourceRefs,state:{...state,modality:modality ?? 'ead',environment:id,missing:null}};
}

function calendarFragment(message, q, missing) {
  if (periodValue.test(periodFragment(q))) return 'period';
  if (/^(?:e |sou |para |sou (?:um|uma) )?(?:veteran[oa]s?|calour[oa]s?|ingressantes?)$/.test(q)) return 'audience';
  if (/^(?:e |no |na |para )?(?:presencial|ead|a distancia|semipresencial)$/.test(q)) return 'modality';
  if (/^(?:primeira|segunda|terceira|quarta|[1-4] a)(?: formacao)?$/.test(q) && missing === 'formation') return 'formation';
  if (/^(?:primeiro|segundo) bimestre$/.test(q)) return 'append';
  const {campus} = scopeOf(message);
  if (campus && [campus,'campus '+campus,'campus de '+campus,'no campus '+campus].includes(q)) return 'append';
  if (missing === 'event' && !/\b(?:boleto|fies|prouni|ava|biblioteca)\b/.test(q) && q.split(' ').length <= 6) return 'event';
  return null;
}

function replacePeriod(query, period, clock) {
  const base = query.replace(explicitPeriod,'').replace(previousPeriod,'');
  if (/^(?:primeiro|segundo) semestre$/.test(period)) {
    const years = [...new Set(statedCalendarPeriods(query,clock).map(({year})=>year))];
    if (years.length > 1) return null;
    if (years.length === 1) {
      return base + ' ' + years[0] + '.' + (period.startsWith('primeiro') ? '1' : '2');
    }
  }
  return base + ' ' + period;
}

function calendarTurn(message, q, state, clock, replay) {
  if (!state) return null;
  const candidates = yearCandidates(message,q);
  if (candidates) {
    const proposed = candidates.length === 1 && !replay ? candidates[0] : null;
    return {answer:proposed ? 'Você quis dizer ' + proposed + '?' : 'Qual ano você quer consultar?',
      state:{...state,proposed,missing:'period'}};
  }
  if (!replay && state.proposed && affirmative.test(q)) return replacePeriod(state.query,state.proposed,clock);
  if (state.proposed && negative.test(q)) return {answer:'Qual ano e semestre você quer consultar?',state:{...state,proposed:null}};
  if (/^(?:e )?(?:quando (?:e|vai ser) isso|qual (?:e )?a data(?: mesmo| disso)?|pode repetir a data)$/.test(q) &&
    state.year && !state.proposed) return state.query;
  const selection = semesterChoice(q);
  if (selection) {
    const years = [...new Set(statedCalendarPeriods(state.query,clock).map(({year})=>year))];
    const year = state.year ?? (years.length === 1 ? years[0] : undefined);
    if (year && !state.proposed) {
      const suffix = selection === 'both' ? '' : selection === 'first' ? '.1' : '.2';
      return replacePeriod(state.query,String(year)+suffix,clock);
    }
    return {answer:'Qual ano você quer consultar para esses semestres?',state:{...state,missing:'period',proposed:null}};
  }
  const fragment = calendarFragment(message,q,state.missing);
  if (!fragment) return null;
  const value = message.replace(/[.!?]+$/,'');
  let query = state.query;
  if (fragment === 'period') {
    const period = periodFragment(q).replace(/^(20\d{2}) ([12])$/,'$1.$2');
    return replacePeriod(query,period,clock) ??
      {answer:'Qual ano você quer consultar para esse semestre?',state:{...state,proposed:null}};
  }
  if (fragment === 'modality') query = query.replace(/\b(?:presencia(?:l|is)|semipresencia(?:l|is)|ead|a dist[aâ]ncia)\b/gi,'');
  if (fragment === 'audience') query = query.replace(/\b(?:veteran[oa]s?|calour[oa]s?|ingressantes?)\b/gi,'');
  if (fragment === 'formation' && !/formacao/.test(q)) return query + ' ' + value + ' formação';
  if (fragment === 'event' && !resolveCalendar(query+' '+value,[],clock)) return null;
  return query + ' ' + value;
}

function contextualClarification(q, previous) {
  if (!previous || separateTopic.test(q) || avaTopic.test(q)) return null;
  const vague = /^(?:e )?(?:aquel[ea]s?|ess[ea]s?|iss[oa]|nao sei|nao lembro|(?:ainda )?nao entendi|talvez|pode repetir|na verdade|corrigindo|como assim)\b/.test(q) ||
    affirmative.test(q) || negative.test(q) || /^(?:e )?(?:a |as |o |os )?(?:de|do|da|em)\b/.test(q);
  if (!vague || q.split(' ').length > 12) return null;
  const prompts = {
    calendar:'Qual ano e semestre você quer consultar para esse evento?',
    ava:previous.missing === 'level' ? 'Seu curso EaD é de graduação ou de especialização?' :
      previous.environment ? 'Você quer localizar as atividades das disciplinas ou recuperar o acesso ao AVA?' :
      'Qual é a modalidade da disciplina? Ela pode ser presencial, semipresencial ou EaD.',
    grades:'Para completar o cálculo, informe a modalidade, o tipo da disciplina ou as duas médias bimestrais que faltam.',
  };
  const answer = prompts[previous.intent];
  return answer ? {answer,state:previous} : null;
}

function resolveTurn(message, history, previous, clock, replay = false) {
  const q = normalize(message).replace(/^(?:(?:ok|okay|certo|beleza|entendi) )+/,'');
  const ava = avaReply(q,previous?.intent==='ava' ? previous : null);
  if (ava) return {reply:ava,topic:'ava'};
  const grades = gradeReply(message,q,previous?.intent==='grades' ? previous : null);
  if (grades) return {reply:grades,topic:'grades'};

  const carried = calendarTurn(message,q,previous?.intent==='calendar' ? previous : null,clock,replay);
  if (carried && typeof carried !== 'string') return {reply:carried,topic:'calendar'};
  const effectiveMessage = carried ? carried.trim().replace(/\s+/g,' ') : message;
  const calendar = resolveCalendar(effectiveMessage,carried ? [] : history,clock);
  if (!calendar) {
    const reply = contextualClarification(q,previous);
    return reply ? {reply,topic:previous.intent,clarification:true} : {};
  }
  const {missing,...reply} = calendar;
  // An explicit answer overrides a suggestion. The suggestion itself never supplies dates.
  const proposed = missing === 'period' && !carried && !replay ? currentCalendarPeriod(clock) : null;
  const storedQuestion = effectiveMessage.length <= 900 ? effectiveMessage : null;
  const periods = statedCalendarPeriods(effectiveMessage,clock);
  const years = [...new Set(periods.map(({year})=>year))];
  const state = storedQuestion ? {intent:'calendar',query:storedQuestion,missing,proposed,
    year:years.length === 1 ? years[0] : undefined,semester:periods.length === 1 ? periods[0].semester : undefined} : undefined;
  if (proposed) reply.answer = 'Você está perguntando sobre o semestre ' + proposed + '?';
  return {calendar:reply,state,effectiveMessage,topic:'calendar'};
}

export function resolveConversation(message, history, previous, clock) {
  if (!previous && !affirmative.test(normalize(message)) && !negative.test(normalize(message))) {
    // Rebuild only from the student's own words. A suggested period still requires signed state.
    for (const {role,content} of history) {
      if (role !== 'user') continue;
      const turn = resolveTurn(content,[],previous,clock,true);
      previous = turn.reply?.state ?? turn.state;
    }
  }
  return resolveTurn(message,history,previous,clock);
}
