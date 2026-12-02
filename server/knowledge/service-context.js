import {normalize} from '../../src/utils/searchQuestions.js';
import {knowledgeRecords} from './catalog.js';

const documents = [
  {id:'history',name:'histórico acadêmico',match:/\bhistorico (?:academico|escolar)\b|\b(?:meu|do|o) historico\b/,
    guide:'No **Portal do Aluno**, abra **Relatórios** para solicitar o histórico acadêmico. O FAQ indica uma via gratuita por semestre.',
    records:['kb-014'],fee:true},
  {id:'declaration',name:'declaração de situação acadêmica',match:/\bdeclarac(?:ao|oes) (?:de (?:matricula|vinculo|situacao academica)|academica)\b/,
    guide:'Peça a **declaração de situação acadêmica** no **Portal do Aluno** e justifique o pedido. Ela informa se você está matriculado, trancado ou em outra situação acadêmica.',
    records:['kb-017','kb-015'],fee:true},
  {id:'certificate',name:'certidão específica',match:/\bcertid(?:ao|oes)\b/,
    guide:'A **certidão específica** pode ser fornecida enquanto o diploma está em confecção. Confirme com a instituição como solicitar e se o destinatário aceita o documento.',
    records:['kb-010']},
  {id:'diploma',name:'diploma',match:/\bdiploma\b/,records:[],fee:true},
  {id:'syllabus',name:'plano de ensino',match:/\bplano de ensino\b/,records:[],fee:true},
];

const issue = /\b(?:ped\w*|peco|solicit\w*|emit\w*|emiss\w*|tir\w*|segunda via|2a via|obtenh\w*|consegu\w*)\b/;
const extra = /\b(?:segunda via|2a via|outr[oa]s?|nov[oa] via|de novo|novamente|ja (?:tiver |tenho |foi )?(?:solicit\w*|ped\w*|emit\w*|tir\w*|peg\w*))\b/;
const price = /\b(?:gratuit\w*|cobr\w*|taxa|quanto (?:custa|pago)|valor)\b/;
const followUp = /^(?:e\b|ok\b|se\b|caso\b|mas\b|ja\b|preciso\b|posso\b|pago\b|quanto\b|tem\b)/;
const newSubject = /\b(?:boleto|rematricula|fies|prouni|pro uni|bolsa|ava|biblioteca|substitutiva|aproveitamento|transferencia|diploma|frequencia|estagio|pagamento|notas?|outro assunto)\b/;
const financing = /\b(?:fies|cpsa|aditamento|financiamento estudantil)\b/;
const queue = /\b(?:central|atendimento|cpsa)\b.*\b(?:lotad\w*|chei\w*|filas?|atende\w*|fechad\w*|demor\w*)\b|\b(?:lotacao|filas?|espera|lotad\w*)\b/;
const cpsa = 'Comissão Permanente de Supervisão e Acompanhamento';
const contract = 'Para dúvidas sobre seu contrato, consulte a **CPSA ('+cpsa+')** da instituição e o agente financeiro. O Guia não consegue consultar a situação individual do seu financiamento.';
const reply = (state,answer,ids=[]) => ({state,local:{answer,records:knowledgeRecords(ids)}});

export function serviceContext(message,active,history) {
  const q = normalize(message);
  const recent = normalize(history.at(-2)?.content ?? '');
  const priorDocument = active.find(task=>task.intent==='documents');
  const explicitDocument = documents.find(doc=>doc.match.test(q));
  const contextualDocument = followUp.test(q) && !newSubject.test(q) &&
    (documents.find(doc=>doc.id===priorDocument?.document) ??
      (!active.length && issue.test(recent) ? documents.find(doc=>doc.match.test(recent)) : null));
  const document = explicitDocument ?? contextualDocument;
  if (document && !/\b(?:aproveitamento|transferencia|fies|prouni)\b/.test(q) &&
      (issue.test(q) || extra.test(q) || price.test(q))) {
    const state = {intent:'documents',document:document.id,operation:'issue'};
    if (extra.test(q) || price.test(q)) {
      const first = extra.test(q) ? '' : 'O FAQ indica primeira emissão gratuita para esse documento. ';
      const repeated = first+'Se você já emitiu o mesmo documento neste semestre, a nova emissão **pode ser cobrada**. O FAQ não informa o valor atual. Confirme no Portal do Aluno ou com a Central.';
      const limited = 'A documentação disponível descreve a finalidade da certidão, mas não confirma se uma nova emissão é cobrada. Confira o procedimento e eventual taxa com a instituição.';
      const answer = '**'+document.name+'**\n\n'+(document.fee ? repeated : limited);
      return reply(state,answer,document.fee ? ['kb-015'] : document.records);
    }
    if (document.guide) return reply(state,document.guide,document.records);
    return {state};
  }

  const priorFinancing = active.some(task=>task.intent==='fies') || (!active.length && financing.test(recent));
  const contextualFinancing = priorFinancing && followUp.test(q) &&
    !explicitDocument && !/\b(?:prouni|pro uni|boleto|ava|biblioteca|matricula|rematricula|notas?|substitutiva|outro assunto)\b/.test(q);
  if ((!financing.test(q) && !contextualFinancing) || /\baproveitamento\b/.test(q)) return null;

  const state = {intent:'fies'};
  if (queue.test(q)) {
    const enrollment = active.find(task=>task.intent==='fies')?.operation === 'application';
    const action = enrollment ? 'Você pode acompanhar a inscrição e o resultado pelo Portal Único do MEC.' : contract;
    return reply({...state,operation:enrollment ? 'application' : 'contract'},
      'Não tenho informações em tempo real sobre a lotação da Central nem uma alternativa de atendimento presencial confirmada. '+action,['kb-071']);
  }
  if (/\b(?:suspens\w*|suspend\w*)\b/.test(q)) {
    return reply({...state,operation:'contract'},'Se não for usar o financiamento no semestre, confira a **suspensão** com a CPSA ('+cpsa+') e o agente financeiro. Suspensão e encerramento são procedimentos diferentes.',['kb-068']);
  }
  if (/\b(?:aditamento|renovacao|renovar)\b/.test(q)) {
    return reply({...state,operation:'contract'},'O aditamento é a renovação semestral. Segundo o FAQ, um aditamento rejeitado retorna à CPSA ('+cpsa+') para avaliação e nova liberação. Confira prazos e condições no sistema e no contrato vigente.',['kb-069']);
  }
  if (/\b(?:inscri\w*|edital|pre selecion\w*|processo seletivo)\b/.test(q)) {
    return reply({...state,operation:'application'},'Consulte o **Portal Único do MEC** e o edital vigente para acompanhar inscrição, seleção e prazos do FIES. Para dúvidas sobre um contrato já firmado, procure a CPSA ('+cpsa+') e o agente financeiro.',['kb-071']);
  }
  if (/\b(?:contrato|situacao|acompanhar|cpsa)\b/.test(q)) return reply({...state,operation:'contract'},contract,['kb-071']);
  if (contextualFinancing && /\b(?:central|atendimento|agente|financeir\w*|por la|por onde|e agora)\b/.test(q)) return reply(active.find(task=>task.intent==='fies') ?? state,
    'Sua dúvida sobre o FIES é sobre a inscrição, o contrato, a suspensão ou o aditamento?');
  return financing.test(q) ? {state} : null;
}
