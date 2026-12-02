import {createHmac, timingSafeEqual} from 'node:crypto';
import {normalize} from '../../src/utils/searchQuestions.js';
import {currentCalendarPeriod, resolveCalendar} from './calendar.js';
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
const affirmative = /^(?:sim|isso|correto|esse mesmo|e esse|pode ser)$/;
const negative = /^(?:nao|nao e esse|outro semestre)$/;
const avaTopic = /\b(?:ava|moodle|ambiente virtual|sala de aula virtual)\b/;
const explicitPeriod = /\b20\d{2}(?:[./-][12])?\b/g;
const informalPeriod = /^(?:(?:e|a|o|de|do|da|em|no|na|para|pra|semestre|ano) |quis dizer )*(20\d{2}(?: [12])?|primeiro semestre|segundo semestre|ano que vem|este ano|neste semestre|este semestre|proximo semestre|semestre passado)(?: mesmo| no caso)?$/;
const likelyYear = /^(?:(?:e|a|o|de|do|da|em|no|na|para|pra|ano) |quis dizer )*2\s*[-./]\s*(\d{2})(?: mesmo| no caso)?[.!?]*$/i;

function avaReply(q, previous) {
  const ownTopic = avaTopic.test(q);
  if (/\b(?:retific\w*|revisao de notas?|nota .*errad[ao]|frequencia|faltas)\b/.test(q)) return null;
  const scope = scopeOf(q);
  const graduation = /\bgraduacao\b/.test(q);
  const specialization = /\b(?:especializacao|pos|pos graduacao)\b/.test(q);
  const short = /^(?:(?:e|no|na|sou|faco|curso|de|da|do|ensino|disciplina|disciplinas|modalidade|pos|graduacao|especializacao|presencial|presenciais|semipresencial|semipresenciais|ead|a|distancia) ?)+$/.test(q);
  const forgottenPassword = /^(?:e )?(?:se eu )?(?:esquec\w*|perd\w*|nao lembr\w*)\b.*\bsenha\b/.test(q);
  const followUp = (forgottenPassword || (/^e (?:onde|como)\b/.test(q) &&
    /\b(?:atividades?|materiais|meus cursos|tarefas|aulas? gravadas|isso)\b/.test(q))) &&
    !/\b(?:boleto|biblioteca|prazo|quando|fies|prouni)\b/.test(q);
  if (!ownTopic && !(previous && (short || followUp))) return null;

  const intent = /\b(?:resetar|redefinir|recuper\w*|esqueci|senha)\b/.test(q) ? 'recovery' :
    /\b(?:atividades?|materiais|meus cursos|tarefas|aulas? gravadas|disciplinas|notas)\b/.test(q) &&
      /\b(?:onde|como|achar|encontr\w*|ver|localiz\w*|procur\w*)\b/.test(q) ? 'activities' :
      ownTopic ? 'access' : previous.operation;
  const modality = scope.mixedModalities ? null : scope.modality ?? previous?.modality;
  const state = {intent:'ava',operation:intent,modality};
  const knownEnvironment = !scope.mixedModalities && !graduation && !specialization && modality === previous?.modality
    ? previous?.environment : undefined;
  if (!modality && !graduation && !specialization) {
    return {answer:'Qual é sua modalidade? Disciplinas presenciais, semipresenciais, graduação EaD ou especialização EaD?',state};
  }
  if (modality === 'ead' && !graduation && !specialization && !knownEnvironment) {
    return {answer:'Seu curso EaD é de graduação ou de especialização?',state};
  }
  const id = specialization ? 'specialization' : graduation && (!modality || modality === 'ead') ? 'graduation' : knownEnvironment ?? modality;
  const environment = environments[id];
  if (!environment) return {answer:'Qual é a modalidade do seu curso?',state};
  const sourceRefs = [{id:'kb:ava_oficial',label:'Ambientes AVA CEUMA · ' + environment.label,url:environment.url}];
  let answer = 'Para abrir seu AVA, use o link **' + environment.label + '** abaixo.';
  if (intent === 'activities') {
    if (id === 'presencial') {
      answer += '\n\n1. Entre em **Meus Cursos** e abra a disciplina.\n2. Procure as atividades nos tópicos da disciplina.\n\nOs nomes dos menus podem ter mudado desde o tutorial de 2021.';
      sourceRefs.push(...sourceReferences([avaNavigation]).filter(ref=>ref.id!=='kb:ava_oficial'));
    } else {
      answer += '\n\nProcure as atividades dentro da disciplina. Se não encontrar, confira a orientação da sua turma. O guia não tem os nomes dos menus confirmados para essa modalidade.';
    }
  }
  if (intent === 'recovery') answer += '\n\nUse a recuperação de acesso da tela oficial, se disponível. Se precisar de ajuda, procure o atendimento institucional.';
  return {answer,sourceRefs,state:{...state,modality:modality ?? 'ead',environment:id}};
}

function calendarFragment(message, q, missing) {
  if (informalPeriod.test(q)) return 'period';
  if (/^(?:e |sou |para |sou (?:um|uma) )?(?:veteran[oa]s?|calour[oa]s?|ingressantes?)$/.test(q)) return 'audience';
  if (/^(?:e |no |na |para )?(?:presencial|ead|a distancia|semipresencial)$/.test(q)) return 'modality';
  if (/^(?:primeira|segunda|terceira|quarta|[1-4] a)(?: formacao)?$/.test(q) && missing === 'formation') return 'formation';
  if (/^(?:primeiro|segundo) bimestre$/.test(q)) return 'append';
  const {campus} = scopeOf(message);
  if (campus && [campus,'campus '+campus,'campus de '+campus,'no campus '+campus].includes(q)) return 'append';
  if (missing === 'event' && !/\b(?:boleto|fies|prouni|ava|biblioteca)\b/.test(q) && q.split(' ').length <= 6) return 'event';
  return null;
}

function replacePeriod(query, period) {
  const current = [...query.matchAll(explicitPeriod)].at(-1)?.[0];
  const [, year, semester] = current?.match(/^(20\d{2})(?:[./-]([12]))?$/) ?? [];
  const base = query.replace(explicitPeriod,'').replace(/\b(?:neste|este|pr[oó]ximo|[uú]ltimo) semestre\b|\bano que vem\b/gi,'');
  if (/^20\d{2}$/.test(period) && semester) return base + ' ' + period + '.' + semester;
  if (/^(?:primeiro|segundo) semestre$/.test(period) && year) {
    return base + ' ' + year + '.' + (period.startsWith('primeiro') ? '1' : '2');
  }
  return base + ' ' + period;
}

function calendarTurn(message, q, state, clock) {
  if (!state) return null;
  const typo = message.trim().match(likelyYear);
  if (typo) {
    const proposed = '20' + typo[1];
    return {answer:'Você quis dizer ' + proposed + '?',state:{...state,proposed}};
  }
  if (state.proposed && affirmative.test(q)) return replacePeriod(state.query,state.proposed);
  if (state.proposed && negative.test(q)) return {answer:'Qual ano e semestre você quer consultar?',state:{...state,proposed:null}};
  const fragment = calendarFragment(message,q,state.missing);
  if (!fragment) return null;
  const value = message.replace(/[.!?]+$/,'');
  let query = state.query;
  if (fragment === 'period') {
    const period = q.match(informalPeriod)[1].replace(/^(20\d{2}) ([12])$/,'$1.$2');
    return replacePeriod(query,period);
  }
  if (fragment === 'modality') query = query.replace(/\b(?:presencia(?:l|is)|semipresencia(?:l|is)|ead|a dist[aâ]ncia)\b/gi,'');
  if (fragment === 'audience') query = query.replace(/\b(?:veteran[oa]s?|calour[oa]s?|ingressantes?)\b/gi,'');
  if (fragment === 'formation' && !/formacao/.test(q)) return query + ' ' + value + ' formação';
  if (fragment === 'event' && !resolveCalendar(query+' '+value,[],clock)) return null;
  return query + ' ' + value;
}

export function resolveConversation(message, history, previous, clock) {
  const q = normalize(message);
  const ava = avaReply(q,previous?.intent==='ava' ? previous : null);
  if (ava) return {reply:ava};
  const grades = gradeReply(message,q,previous?.intent==='grades' ? previous : null);
  if (grades) return {reply:grades};

  const carried = calendarTurn(message,q,previous?.intent==='calendar' ? previous : null,clock);
  if (carried && typeof carried !== 'string') return {reply:carried};
  const effectiveMessage = carried ? carried.trim().replace(/\s+/g,' ') : message;
  const calendar = resolveCalendar(effectiveMessage,carried ? [] : history,clock);
  if (!calendar) return {};
  const {missing,...reply} = calendar;
  // An explicit answer overrides a suggestion. The suggestion itself never supplies dates.
  const proposed = missing === 'period' && !carried ? currentCalendarPeriod(clock) : null;
  const storedQuestion = effectiveMessage.length <= 900 ? effectiveMessage : null;
  const state = storedQuestion ? {intent:'calendar',query:storedQuestion,missing,proposed} : undefined;
  if (proposed) reply.answer = 'Você está perguntando sobre o semestre ' + proposed + '?';
  return {calendar:reply,state,effectiveMessage};
}
