import {normalize} from '../../src/utils/searchQuestions.js';
import {knowledge, sourceReferences} from './catalog.js';

const scale = 10000;
const passing = 7 * scale;
const format = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:5});
const compact = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
const refs = sourceReferences(knowledge.records.filter(({id})=>['kb-033','kb-034','kb-036'].includes(id)));
const numeric = '(-?\\d+(?:[,.]\\d+)?)(?!\\d|[,.]\\d)';
const gradeValue = numeric + '(?!\\s*%)';
const pair = new RegExp('(?:^|\\b(?:tirei|notas|medias(?: bimestrais)?|bimestres)\\s*[:=]?\\s*)' + gradeValue +
  '\\s*(?:e|;|,\\s+)\\s*' + gradeValue,'i');
const additionalGrade = /^\s*(?:e|;|,\s+)\s*-?\d(?!\s*%)/i;
const component = '(?:provas?|trabalhos?|atividades?|regimentais?|regimental|componentes?)';
const individual = new RegExp('\\b(?:da|do|na|no|uma|um) ' + component + '(?!\\s+substitutiva)\\b');
const numberWord = /\b(?:primeiro|segundo|[12](?:º|°|o))\s+bimestre\b/;
const periodOnly = /^(?:e )?(?:em |de |as? de |os? de )?20\d{2}(?: [12])?$/;
const gradeContext = /\b(?:bimestres?|n[12]|notas|media|tirei|fiquei|teoric[ao]s?|presencia(?:l|is))\b/;
const academicDate = /\b(?:quando|data|prazo|calendario|taxa|preco|boleto)\b/;
const separateProcedure = /\b(?:retific\w*|revisao|lancament\w*|recurs\w*|contest\w*|historico|documentos)\b|^(?:onde|como) (?:vejo|consulto|encontro)\b/;

const fold = value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function scaledNumber(value) {
  const [whole,fraction=''] = value.replace(',','.').split('.');
  if (fraction.length > 4 || value.length > 12) return NaN;
  return (whole.startsWith('-') ? -1 : 1) * (Math.abs(Number(whole)) * scale + Number(fraction.padEnd(4,'0')));
}

const bimesters = ['primeiro','segundo'].map((name,index)=>{
  const order = index+1;
  const label = '(?:n'+order+'|(?:'+name+'|'+order+'(?:o|º|°))(?:\\s+bimestre)?|bimestre\\s+'+order+')';
  const after = new RegExp('\\b'+label+'\\s*(?:[:=]\\s*)?(?:(?:eu|foi|fiquei|fiz|tive|tirei|nota|media|de|com|obtive|era)\\s+){0,5}'+gradeValue);
  const before = new RegExp(gradeValue+'\\s+(?:em|no|do|na|da)\\s+(?:'+component+'\\s+(?:no|do|da|de)\\s+)?'+label+'\\b');
  return {before,after};
});

export function attendanceFrom(message) {
  const raw = fold(message);
  const before = new RegExp(numeric+'\\s*%\\s*(?:de\\s+)?(?:frequencia|presenca)\\b');
  const after = new RegExp('(?:frequencia|presenca)\\s*[:=]?\\s*(?:(?:de|e|esta|foi|ficou|em)\\s+){0,3}'+numeric+'\\s*%');
  const match = raw.match(before) ?? raw.match(after);
  return match ? scaledNumber(match[1])/scale : undefined;
}

export function gradeRequest(q) {
  return /\b(?:quanto .*tirar|quanto .*substitutiva|(?:calcul\w*|qual) .*media|quanto .*passar|qual (?:a )?nota .*(?:passar|precis\w*|substitutiva)|nota (?:minima|necessaria) .*substitutiva|que nota .*preciso)\b/.test(q) &&
    !academicDate.test(q);
}

export function gradeDetails(message) {
  const q = normalize(message);
  const raw = fold(message).trim();
  const excluded = /\b(?:medicina|ead|distancia|semipresencia(?:l|is)|estagios?|tcc|extensionistas?|extensao)\b/.test(q) ||
    (/\bpratic[ao]s?\b/.test(q) && !/\bteoric[ao] pratic[ao]s?\b/.test(q));
  const inPerson = /\bpresencia(?:l|is)\b/.test(q);
  const theoretical = /\bteoric[ao]\b/.test(q) && !/\bnao (?:e )?teoric[ao]\b/.test(q);
  const scope = /\b(?:medias bimestrais|media de cada bimestre|medias dos bimestres|notas finais dos bimestres)\b/.test(q);
  const isolated = individual.test(q) && !scope;
  const labeled = bimesters.map(({before,after})=>raw.match(before)?.[1] ?? raw.match(after)?.[1]);
  const bothLabeled = labeled.every(value=>value !== undefined);
  const unlabeled = bothLabeled ? null : raw.match(pair);
  const multiple = unlabeled && additionalGrade.test(raw.slice(unlabeled.index+unlabeled[0].length));
  const values = bothLabeled ? labeled : multiple ? null : unlabeled?.slice(1);
  return {excluded,inPerson,theoretical,complete:(scope || bothLabeled) && !isolated,isolated,
    grades:values?.map(scaledNumber),attendance:attendanceFrom(message),bimestralMention:numberWord.test(q)};
}

export function gradeReply(message, q, previous) {
  const initial = gradeRequest(q);
  const isConfirmation = /^(?:sim|isso(?: mesmo)?|correto|sao as medias|sao sim)$/.test(q);
  const isDenial = /^(?:nao|nao sao|sao notas de provas)$/.test(q);
  if (!initial && (!previous || periodOnly.test(q) ||
    separateProcedure.test(q) ||
    /\b(?:quando|calendario|boleto|biblioteca|fies|prouni|ava|matricula)\b/.test(q))) return null;
  const data = gradeDetails(message);
  const supplemental = data.grades || data.attendance !== undefined || data.bimestralMention ||
    (gradeContext.test(q) && q.split(' ').length <= 30) || data.excluded;
  if (!initial && !supplemental && !(previous.awaitingConfirmation && (isConfirmation || isDenial))) return null;
  if (data.excluded) {
    return {answer:'A regra geral de duas médias bimestrais não pode ser aplicada a essa disciplina ou modalidade. Confira os critérios de avaliação com o docente ou a coordenação, inclusive a frequência e a possibilidade de substitutiva.',
      sourceRefs:refs};
  }

  const state = {...previous,intent:'grades',inPerson:data.inPerson || Boolean(previous?.inPerson),
    theoretical:data.theoretical || Boolean(previous?.theoretical)};
  if (data.grades?.some(note=>!Number.isFinite(note) || note < 0 || note > 10*scale)) {
    delete state.notes;
    return {answer:'As duas médias precisam estar entre 0 e 10. Confira os valores e envie as médias completas dos dois bimestres.',state};
  }
  let attendanceNotice = '';
  if (data.attendance !== undefined) {
    if (!Number.isFinite(data.attendance) || data.attendance < 0 || data.attendance > 100) {
      attendanceNotice = 'A frequência precisa estar entre 0% e 100%. Confira o percentual.';
      delete state.attendance;
    } else {
      state.attendance = data.attendance;
    }
  }

  if (isDenial || (data.isolated && !data.grades)) {
    delete state.notes;
    delete state.awaitingConfirmation;
  } else if (data.grades) {
    state.notes = data.grades;
    state.awaitingConfirmation = data.isolated || (!data.complete && !previous?.askedForAverages);
  } else if (isConfirmation) {
    state.awaitingConfirmation = false;
  }

  const questions = [];
  if (!state.inPerson) questions.push('Vamos calcular sua média. Sua disciplina é presencial, semipresencial ou EaD?');
  if (!state.theoretical) questions.push('A disciplina é teórica ou teórico-prática presencial, fora das regras específicas de Medicina?');
  if (!state.notes) questions.push('Quais foram as médias completas do primeiro e do segundo bimestre?');
  else if (state.awaitingConfirmation) {
    const [first,second] = state.notes.map(note=>compact.format(note/scale));
    questions.push('Você informou '+first+' e '+second+'. Essas notas são as médias completas dos dois bimestres?');
  }
  if (questions.length) {
    if (attendanceNotice) questions.push(attendanceNotice);
    return {answer:questions.join(' '),state:{...state,askedForAverages:!state.notes}};
  }

  const [first,second] = state.notes;
  const highest = Math.max(first,second);
  const current = (first+second)/(2*scale);
  const required = 2*passing-highest;
  const grade = value=>format.format(value/scale);
  const short = value=>compact.format(value/scale);
  const currentFormula = 'Sua média atual: ('+short(first)+' + '+short(second)+') / 2 = '+format.format(current)+'.';
  const frequency = state.attendance === undefined
    ? (attendanceNotice || 'Pela regra geral, a aprovação também exige pelo menos **75% de frequência**.')
    : 'A frequência informada, **'+compact.format(state.attendance)+'%**, '+(state.attendance<75
      ? 'fica abaixo do mínimo geral de **75%**.'
      : 'atinge o mínimo geral de **75%**. A frequência, por si só, não garante aprovação.');
  let answer;
  if (current >= passing/scale) {
    answer = '**Você já atingiu a média 7,0.**\n\n'+currentFormula;
  } else if (required > 10*scale) {
    answer = 'A nota necessária seria **'+grade(required)+'**, acima de 10. Pela regra geral, a substitutiva sozinha não permite alcançar média 7,0 nesse caso.\n\n'+currentFormula;
  } else {
    answer = 'Você precisa tirar **pelo menos '+grade(required)+' na substitutiva** para alcançar a média 7,0 pela regra geral.\n\n'+
      currentFormula+'\n\nCom a substitutiva: ('+short(required)+' + '+short(highest)+') / 2 = 7,0.\n\n'+
      'Quando aplicável, a substitutiva pode substituir a menor média bimestral se for vantajosa.';
  }
  return {answer:answer+'\n\n'+frequency,sourceRefs:refs};
}
