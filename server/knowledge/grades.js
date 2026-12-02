import {normalize} from '../../src/utils/searchQuestions.js';
import {knowledge, sourceReferences} from './catalog.js';

const scale = 10000;
const passing = 7 * scale;
const format = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:5});
const compact = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
const refs = sourceReferences(knowledge.records.filter(({id})=>['kb-033','kb-034','kb-036'].includes(id)));
const numeric = '(-?\\d+(?:[,.]\\d+)?)';
const pair = new RegExp('(?:^|\\b(?:tirei|notas|medias(?: bimestrais)?|bimestres)\\s*[:=]?\\s*)' + numeric +
  '\\s*(?:e|;|,\\s+)\\s*' + numeric + '(?![\\d,.]\\d|\\d)', 'i');
const labeled = new RegExp('\\bN1\\s*[:=]?\\s*' + numeric + '\\s*(?:e|,|;)?\\s*N2\\s*[:=]?\\s*' + numeric, 'i');
const bySemester = new RegExp('\\bprimeiro bimestre\\s*[:=]?\\s*' + numeric +
  '\\s*(?:e|,|;)?\\s*segundo bimestre\\s*[:=]?\\s*' + numeric, 'i');
const additionalGrade = /^\s*(?:e|;|,\s+)\s*-?\d/i;
const components = /\b(?:trabalhos?|atividades?|regimentais?|regimental|provas?|componentes?)\b/;

function scaledNumber(value) {
  const [whole,fraction=''] = value.replace(',','.').split('.');
  if (fraction.length > 4 || value.length > 12) return NaN;
  return (whole.startsWith('-') ? -1 : 1) * (Math.abs(Number(whole)) * scale + Number(fraction.padEnd(4,'0')));
}

export function gradeRequest(q) {
  return /\b(?:quanto .*tirar|quanto .*substitutiva|(?:calcul\w*|qual) .*media|quanto .*passar|qual (?:a )?nota .*(?:passar|precis\w*|substitutiva)|nota (?:minima|necessaria) .*substitutiva|que nota .*preciso)\b/.test(q) &&
    !/\b(?:quando|data|prazo|calendario|taxa|preco|boleto)\b/.test(q);
}

function details(message) {
  const q = normalize(message);
  const excluded = /\b(?:medicina|ead|distancia|semipresencia(?:l|is)|estagios?|tcc|extensionistas?|extensao)\b/.test(q) ||
    (/\bpratic[ao]s?\b/.test(q) && !/\bteoric[ao] pratic[ao]s?\b/.test(q));
  const inPerson = /\bpresencia(?:l|is)\b/.test(q);
  const theoretical = /\bteoric[ao]\b/.test(q) && !/\bnao (?:e )?teoric[ao]\b/.test(q);
  const complete = /\b(?:medias bimestrais|media de cada bimestre|medias dos bimestres|notas finais dos bimestres)\b/.test(q);
  const isolated = components.test(q) && !complete;
  const raw = message.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const bimesters = raw.match(labeled) ?? raw.match(bySemester);
  const grades = bimesters ?? raw.match(pair);
  const onlyTwo = grades && !additionalGrade.test(raw.slice(grades.index+grades[0].length));
  return {excluded,inPerson,theoretical,complete:complete || Boolean(bimesters),isolated,
    grades:onlyTwo ? grades.slice(1).map(scaledNumber) : undefined,
    ambiguous:grades && !onlyTwo};
}

export function gradeReply(message, q, previous) {
  const data = details(message);
  const initial = gradeRequest(q);
  const scopedReply = /^(?:e |sou |curso |estudo |disciplina |modalidade |e uma? )?(?:presencial|semipresencial|ead|medicina|teoric[ao]|pratica|extensionista|estagio|tcc)\b/.test(q);
  const gradeOnly = /^(?:tirei|minhas notas|as notas|medias|bimestres|n1)\b|^-?\d/.test(q);
  const isConfirmation = /^(?:sim|isso|correto|sao as medias|sao sim)$/.test(q);
  const isDenial = /^(?:nao|nao sao|sao notas de provas)$/.test(q);
  if (!initial && !(previous && (scopedReply || gradeOnly || (previous.awaitingConfirmation && (isConfirmation || isDenial))) &&
    !/\b(?:quando|calendario|boleto|biblioteca|fies|prouni|ava|matricula)\b/.test(q))) return null;
  if (data.excluded) {
    return {answer:'A regra geral de duas médias bimestrais não pode ser aplicada a essa disciplina ou modalidade. Confira os critérios de avaliação com o docente ou a coordenação, inclusive a frequência e a possibilidade de substitutiva.',
      sourceRefs:refs};
  }

  const state = {...previous,intent:'grades',inPerson:data.inPerson || Boolean(previous?.inPerson),
    theoretical:data.theoretical || Boolean(previous?.theoretical)};
  if (data.grades?.some(note=>!Number.isFinite(note) || note < 0 || note > 10 * scale)) {
    return {answer:'As duas médias precisam estar entre 0 e 10. Confira os valores e envie as médias completas dos dois bimestres.',state};
  }
  if (data.isolated || data.ambiguous || isDenial) {
    delete state.notes;
    delete state.awaitingConfirmation;
  } else if (data.grades) {
    state.notes = data.grades;
    state.awaitingConfirmation = !data.complete && !previous?.askedForAverages;
  } else if (isConfirmation) {
    state.awaitingConfirmation = false;
  }
  if (!state.inPerson) {
    return {answer:'Vamos calcular sua média. Sua disciplina é presencial, semipresencial ou EaD? Se for presencial, diga também se é teórica e informe as médias completas dos dois bimestres.',
      state:{...state,askedForAverages:true}};
  }
  if (!state.theoretical || !state.notes || state.awaitingConfirmation) {
    const questions = [];
    if (!state.theoretical) questions.push('A disciplina é teórica ou teórico-prática presencial, fora das regras específicas de Medicina?');
    if (!state.notes) questions.push('Quais foram as médias completas do primeiro e do segundo bimestre?');
    else if (state.awaitingConfirmation) questions.push('Essas notas são as médias completas dos dois bimestres?');
    return {answer:questions.join(' '),state:{...state,askedForAverages:true}};
  }

  const [first,second] = state.notes;
  const highest = Math.max(first,second);
  const current = (first + second) / (2 * scale);
  const required = 2 * passing - highest;
  const grade = value=>format.format(value / scale);
  const short = value=>compact.format(value / scale);
  const currentFormula = 'Sua média atual: (' + short(first) + ' + ' + short(second) + ') / 2 = ' + format.format(current) + '.';
  const frequency = 'Pela regra geral, a aprovação também exige pelo menos **75% de frequência**.';
  let answer;
  if (current >= passing / scale) {
    answer = '**Você já atingiu a média 7,0.**\n\n' + currentFormula + '\n\n' + frequency;
  } else if (required > 10 * scale) {
    answer = 'A nota necessária seria **' + grade(required) + '**, acima de 10. Pela regra geral, a substitutiva sozinha não permite alcançar média 7,0 nesse caso.\n\n' + currentFormula;
  } else {
    answer = 'Você precisa tirar **pelo menos ' + grade(required) + ' na substitutiva** para alcançar a média 7,0 pela regra geral.\n\n' +
      currentFormula + '\n\nCom a substitutiva: (' + short(required) + ' + ' + short(highest) + ') / 2 = 7,0.\n\n' +
      'Quando aplicável, a substitutiva pode substituir a menor média bimestral se for vantajosa. ' + frequency;
  }
  return {answer,sourceRefs:refs};
}
