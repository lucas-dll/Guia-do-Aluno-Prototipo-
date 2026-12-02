import {normalize} from '../../src/utils/searchQuestions.js';
import {knowledgeRecords, sourceReferences} from './catalog.js';
import {attendanceFrom, gradeRequest} from './grades.js';
import {noteProcedures, scopeOf, studyCreditScope} from './retrieval.js';

const exactFee = /\b(?:taxa|valor|custo|preco|multa)\b.*\b(?:exat[ao]|quanto)\b|\b(?:valor exato|taxa exata|quanto (?:custa|e a taxa|vou pagar)|qual (?:e )?(?:a taxa|o valor|o custo|o preco)|(?:tem|ha|existe) taxa)\b/;
const attendanceTopic = /\b(?:frequencia|presenca|faltas)\b/;
const attendanceRule = /\b(?:aprova\w*|reprova\w*|media|minim\w*|compens\w*|abonar|percentual|passar)\b/;
const progression = /\b(?:ascen\w*|progrid\w*|progressao|avanc\w*|pass\w*|subir|seguir)\b.{0,55}\bperiodo\b|\b(?:proximo periodo|regime especial)\b.{0,45}\b(?:dependencia|pendencia|reprov\w*|retencao|disciplina)\b|\b(?:dependencias?|pendencias?)\b.{0,55}\b(?:proximo periodo|ascensao|regime especial)\b/;
const creditDenial = /\b(?:negad\w*|indefer\w*|contest\w*|recorr\w*|recurso|reconsider\w*)\b/;

export function isCreditDenialFollowUp(message) {
  const q = normalize(message);
  return creditDenial.test(q) &&
    /^(?:e\b|se\b|caso\b|posso\b|como\b|o que\b)/.test(q) &&
    !/\b(?:nota|prova|frequencia|boleto|fies|prouni|bolsa|matricula|rematricula|estagio|outro assunto)\b/.test(q);
}

export function groundedIntent(message) {
  const q = normalize(message);
  if (studyCreditScope(q) === 'ordinary' && !/\b(?:quando|prazo|que dia|qual data)\b/.test(q)) return 'credit';
  const {correction,review} = noteProcedures(q);
  if (correction && review && /\b(?:notas?|prova|questoes?)\b/.test(q) && !/\b(?:quando|qual (?:o )?prazo)\b/.test(q)) {
    return 'noteProcedures';
  }
  if (progression.test(q) && !/\b(?:quando|qual (?:o )?prazo|data da rematricula)\b/.test(q)) return 'progression';
  if (attendanceTopic.test(q) && attendanceRule.test(q) && !gradeRequest(q) &&
    !/\b(?:retific\w*|revisao de faltas|lista de frequencia|registr\w*)\b/.test(q)) return 'attendance';
  if (exactFee.test(q)) return 'fee';
  return null;
}

function attendanceReply(message) {
  const q = normalize(message);
  const {modality,medicine} = scopeOf(q);
  if (medicine || ['ead','semipresencial'].includes(modality) ||
    (/\b(?:pratic[ao]s?|extensionistas?|extensao|estagios?|tcc)\b/.test(q) && !/\bteoric[ao] pratic[ao]s?\b/.test(q))) {
    return result('Essa atividade ou modalidade pode ter um critério de frequência específico. Confirme o requisito e as formas de regularizar ausências com o docente ou a coordenação.');
  }
  const declared = attendanceFrom(message);
  if (declared !== undefined && (!Number.isFinite(declared) || declared<0 || declared>100)) {
    return result('Qual percentual de frequência consta para essa disciplina? O valor deve estar entre 0% e 100%.');
  }
  const rule = 'Pela regra geral das disciplinas teóricas e teórico-práticas presenciais, são exigidos **7,0 de média e 75% de frequência**.';
  const value = declared === undefined ? null : String(declared).replace('.',',')+'%';
  const opening = value && declared<75 ? 'Com **'+value+' de frequência**, você fica abaixo do mínimo de **75%** nessa regra. A média 7,0 não compensa a frequência insuficiente.' :
    value ? 'A frequência mencionada, **'+value+'**, atinge o mínimo geral. A aprovação ainda depende da média e das regras da disciplina.' : '';
  const absences = /\b(?:compens\w*|extra\w*|abon\w*|regulariz\w*)\b/.test(q)
    ? 'Não encontrei uma regra geral que permita compensar faltas com atividades extras. Se as ausências decorreram de uma situação excepcional, consulte a coordenação sobre o procedimento aplicável.'
    : '';
  return result([opening,rule,absences].filter(Boolean).join('\n\n'),['kb-036']);
}

function result(answer,ids=[]) {
  const records = knowledgeRecords(ids);
  return {answer,records,sourceRefs:sourceReferences(records)};
}

export function groundedReply(intent,message) {
  const q = normalize(message);
  const {modality,medicine} = scopeOf(q);
  switch (intent) {
    case 'credit': {
      const asksAfterDenial = creditDenial.test(q);
      const denial = 'Se o pedido for negado, peça o motivo à coordenação ou à Central e confirme quais opções se aplicam ao seu caso. Não encontrei nas fontes consultadas um procedimento formal de recurso para esse pedido.';
      const state = {intent:'credit'};
      if (asksAfterDenial && studyCreditScope(q) !== 'ordinary') return {...result(denial,['kb-030','kb-031']),state};
      const answer = 'Se você já está matriculado, pode **solicitar aproveitamento das disciplinas cursadas**. O FAQ, que cita a Resolução CEPE 258/2022, indica equivalência mínima de **75% de carga horária e conteúdo**. A coordenação analisa a equivalência. O nome da disciplina, por si só, não garante deferimento.\n\n' +
        'Faça o pedido pela Central ou pelo Portal do Aluno. Separe o histórico ou a certidão e o programa das disciplinas com autenticação verificável. O reconhecimento do curso pode ser solicitado quando aplicável.';
      return {...result(answer+(asksAfterDenial ? '\n\n'+denial : ''),['kb-030','kb-031']),state};
    }
    case 'noteProcedures':
      if (medicine) return result('Medicina possui regras específicas de avaliação. Confirme com a coordenação como pedir a correção de uma nota lançada ou a revisão da correção de uma questão.');
      if (modality === 'ead') return result('No EaD, retificação é para divergência no lançamento da nota. Revisão é para contestar a correção e exige justificativa. O FAQ orienta conferir o procedimento no Portal ou na Central e apresentar a tela de notas do AVA quando aplicável. O texto integral da norma do EaD ainda não foi conferido pelo Guia.',['kb-046']);
      return result('Na graduação presencial, com exceções como Medicina, são dois pedidos diferentes.\n\n' +
        '- **Retificação de nota.** Use quando a nota lançada divergir da nota registrada na prova e no diário. A norma orienta anexar a prova original e os trabalhos, se houver, ao pedido institucional.\n' +
        '- **Revisão de nota.** Use quando discordar da correção de uma questão. Indique as questões e explique a discordância com fundamento teórico. Anexe a prova original e os trabalhos, se houver, ao pedido institucional.',['kb-038','kb-040']);
    case 'progression':
      if (medicine || modality === 'ead' || modality === 'semipresencial') {
        return result('A progressão depende da norma aplicável ao curso. Para essa modalidade ou curso, confirme com a coordenação os critérios para avançar com dependências.');
      }
      return result('**Uma dependência, por si só, não impede o avanço.** Pela regra documentada da graduação presencial, é preciso ter aprovação em pelo menos **duas disciplinas do período** e somar **no máximo cinco pendências**, entre dependências e adaptações.\n\n' +
        'Com mais de cinco pendências, não há avanço pela regra geral. A norma prevê solicitar pelo Portal o enquadramento em **regime especial**, sujeito a análise. Confirme com a coordenação o número de aprovações, as pendências totais e a regra aplicável ao seu curso.',['kb-044']);
    case 'attendance':
      return attendanceReply(message);
    case 'fee':
      return result('Não encontrei um valor exato confirmado para esse procedimento. Confira o valor no canal oficial que recebe o pedido ou no edital ou contrato aplicável.');
    default:
      return null;
  }
}

const publicCaveats = {
  norma_documentada:'A orientação vale no escopo da norma. Confirme exceções com a coordenação.',
  confirmar_vigencia:'A regra pode ter sido atualizada. Confirme a vigência antes de solicitar.',
  confirmar_edital_ou_contrato:'Confira as condições no edital ou contrato vigente.',
  confirmar_procedimento:'Confirme o procedimento atual no canal institucional.',
};
const guidanceToEditor = /^(?:atribuir|aplicar criterios|nao (?:afirmar|introduzir|garantir|usar|inferir|generalizar)|favor|fonte de verificacao|curadoria)\b/;

export function documentedAnswer(record) {
  if (!record?.sourceRefs) return record?.summary ?? '';
  if (record.id === 'kb-001') {
    return 'Você pode emitir a segunda via no Portal do Aluno ou pelo atalho **Boleto** nos Acessos Rápidos do CEUMA.\n\nConfira o vencimento, o valor e o beneficiário antes de pagar.';
  }
  const content = record.content.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/)
    .filter(sentence=>!guidanceToEditor.test(normalize(sentence))).slice(0,2).join(' ');
  if (!content) return '';
  return [content,publicCaveats[record.status]].filter(Boolean).join('\n\n');
}
