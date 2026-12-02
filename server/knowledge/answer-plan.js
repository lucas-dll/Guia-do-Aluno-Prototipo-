import {normalize} from '../../src/utils/searchQuestions.js';
import {resolveConversation} from './conversation.js';
import {groundedIntent, groundedReply, isCreditDenialFollowUp} from './grounded.js';
import {gradeRequest} from './grades.js';
import {calendarSubject} from './calendar.js';
import {scopeOf, studyCreditScope} from './retrieval.js';
import {serviceContext} from './service-context.js';

const nextQuestion = /^(?:e (?:tambem |ainda )?|alem disso )?(?:quando|ate quando|como|onde|quanto|qual|quais|posso|o que|que nota|em que dia|existe)\b|^(?:caso|se)\b.{0,100}\b(?:posso|poderei|pode|consigo|devo)\b/;
const currentQuestion = /\?|(?:^|\s)(?:como|onde|qual|quais|quanto|posso|quando|o que devo)\b/i;
const implicitTime = /^(?:e (?:tambem |ainda )?|alem disso )?(?:quando|ate quando|qual (?:e )?(?:o |a )?(?:prazo|data)|em que dia)(?: (?:isso|esse procedimento|para isso))?(?: (?:em |de )?20\d{2}(?: [12])?)?$/;
const procedural = /^(?:como|o que|quem|onde)\b/;
const fees = /\b(?:taxa|valor|custo|quanto custa)\b/;
const linkedRequest = /\b(?:criterios?|caso|se|depois)\b.{0,70}\b(?:aproveit\w*|indefer\w*|negad\w*)\b/;

function requestParts(value) {
  const chunks = value.split(/(?<=[?!.])\s+|\s+(?=e\s+(?:(?:tamb[eé]m|ainda)\s+)?(?:quando|at[eé] quando|em que dia|qual|quais|onde|como|quanto|o que|posso)\b)/i);
  const parts = [];
  for (const chunk of chunks) {
    const text = chunk.trim();
    if (!text) continue;
    const recent = parts.at(-1);
    const q = normalize(text);
    const recentIntent = recent && groundedIntent(recent);
    const sameSubject = recentIntent && (groundedIntent(text) === recentIntent ||
      (recentIntent==='credit' && linkedRequest.test(q)));
    if (recent && !sameSubject && nextQuestion.test(q) &&
      (currentQuestion.test(recent) || gradeRequest(normalize(recent))) && parts.length < 4) {
      parts.push(text);
    } else if (recent) {
      parts[parts.length-1] += ' '+text;
    } else {
      parts.push(text);
    }
  }
  return parts;
}

function awaiting(state) {
  return state.intent === 'grades' || Boolean(state.missing || state.proposed);
}

export function planAnswer(message,history,previous,clock) {
  const parts = requestParts(message);
  const active = previous?.intent === 'multi' ? previous.tasks : previous ? [previous] : [];
  const next = new Map();
  const units = [];
  const scope = scopeOf(message);
  const creditContext = active.some(task=>task.intent==='credit') ||
    (!active.length && studyCreditScope(history.at(-2)?.content ?? '')==='ordinary');
  let continued = false;

  for (const [index,part] of parts.entries()) {
    const creditFollowUp = creditContext && isCreditDenialFollowUp(part);
    const grounding = groundedIntent(part) ?? (creditFollowUp ? 'credit' : null);
    if (grounding) {
      const standaloneScope = scopeOf(part);
      const context = !standaloneScope.modality && scope.modality ? part+' '+scope.modality : part;
      const reply = groundedReply(grounding,scope.medicine ? context+' Medicina' : context);
      if (reply.state) next.set(reply.state.intent,reply.state);
      units.push({part,topic:grounding,local:reply});
      if (grounding==='progression' && active.some(task=>task.intent==='grades')) continued = true;
      if (creditFollowUp) continued = true;
      continue;
    }

    const service = serviceContext(part,[...next.values(),...active],history);
    if (service) {
      next.set(service.state.intent,service.state);
      const continuesService = active.some(task=>task.intent===service.state.intent);
      const groupedDocument = parts.length > 1 && service.state.intent === 'documents' && !continuesService;
      if (service.local && !groupedDocument) {
        units.push({part,topic:service.state.intent,local:service.local});
        if (continuesService) continued = true;
        continue;
      }
    }

    const subject = index > 0 && implicitTime.test(normalize(part)) ? calendarSubject(parts[index-1]) : null;
    const question = subject ? part.replace(/[?!]+$/,'')+' sobre '+subject : part;
    const attempts = active.map(state=>resolveConversation(question,history,state,clock))
      .filter((turn,index)=>turn.topic === active[index].intent);
    const exact = attempts.filter(turn=>!turn.clarification);
    if (exact.length > 1) {
      units.push({part,topic:'clarification',local:{answer:'Você quer completar o cálculo das médias ou o período do calendário? Diga qual deles para eu continuar.'}});
      continued = true;
      continue;
    }
    const match = exact[0] ?? attempts[0];
    if (match) continued = true;
    const turn = match ?? resolveConversation(question,active.length ? [] : history,null,clock);
    if (turn.topic) {
      const state = turn.reply?.state ?? turn.state;
      if (state) next.set(state.intent,state);
      units.push({part,topic:turn.topic,local:turn.reply ?? turn.calendar});
      if (turn.topic==='calendar' && /^(?:e quando|e qual)\b/.test(normalize(part)) &&
        /\bsubstitutiv[ao]\b/.test(normalize(question)) && active.some(task=>task.intent==='grades')) continued = true;
    } else {
      units.push({part,topic:'knowledge',requiresKnowledge:true});
    }
  }

  const hasCalendar = units.some(unit=>unit.topic==='calendar');
  for (const [index,unit] of units.entries()) {
    if (!unit.requiresKnowledge) continue;
    const q = normalize(unit.part);
    if (index>0 && implicitTime.test(q)) {
      unit.requiresKnowledge = false;
      unit.local = {answer:'Não encontrei um prazo confirmado para esse procedimento. Confira o calendário ou o canal que recebe o pedido.'};
      unit.topic = 'procedureDeadline';
    } else if (hasCalendar && procedural.test(q) && !fees.test(q) && /\b(?:substitutiva|avaliacao|prova|revisao|retificacao)\b/.test(q)) {
      // A procedural question can use documented guidance alongside a verified date.
      unit.tryDocumented = true;
    }
  }

  if (continued) {
    for (const task of active) if (awaiting(task) && !units.some(unit=>unit.topic===task.intent)) next.set(task.intent,task);
  }
  const tasks = [...next.values()].slice(0,3);
  const state = tasks.length>1 ? {intent:'multi',tasks} : tasks[0];
  return {units,state};
}
