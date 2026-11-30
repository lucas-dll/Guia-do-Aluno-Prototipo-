export const programs = {
  fies:{name:'FIES', description:'Financiamento estudantil', ongoing:'Já utilizo o FIES e tenho dúvidas sobre renovação ou aditamento'},
  prouni:{name:'ProUni', description:'Bolsa de estudos', ongoing:'Já possuo bolsa e tenho dúvidas sobre manutenção ou atualização'},
};
export function programSituations(id) {
  const program=programs[id];
  if(!program)return [];
  return [
    {id:'inscricao',title:'Quero me inscrever',summary:`Consulte a seleção do ${program.name} no Portal Único de Acesso ao Ensino Superior.`,steps:['Abra a página oficial do programa.','Confira o edital e o calendário da edição em que pretende participar.','Verifique as condições e a documentação dessa edição antes de iniciar a inscrição.'],caution:'Prazos, critérios e documentos dependem da edição. O guia não confirma elegibilidade nem realiza inscrição.',sourceIds:[id],action:id},
    {id:'pre-selecionado',title:'Fui pré-selecionado. E agora?',summary:`A pré-seleção no ${program.name} exige atenção às próximas etapas da sua chamada.`,steps:['Consulte as orientações e o prazo da sua chamada no programa selecionado.','Confira a orientação institucional específica para sua edição e unidade.','Confirme os documentos e a forma de apresentação exigidos antes de enviar qualquer informação.'],caution:'Não há lista de documentos, horário ou setor específico confirmado neste guia. Use os acessos oficiais para consultar o canal aplicável ao procedimento.',sourceIds:[id,'quick'],action:id},
    {id:'manutencao',title:program.ongoing,summary:id==='fies'?'A orientação de renovação ou aditamento depende da etapa do seu financiamento.':'A manutenção ou atualização da bolsa depende das orientações para seu campus e semestre.',steps:id==='fies'?['Identifique a etapa e a pendência do seu financiamento.','Tenha a descrição da pendência em mãos.','Nos canais oficiais, informe que a dúvida é sobre renovação ou aditamento e confirme o responsável pelo caso.']:['Consulte as orientações do CEUMA para bolsistas do seu campus e semestre.','Identifique a pendência apresentada.','Ao solicitar ajuda, informe que se trata da atualização de uma bolsa já concedida.'],caution:'O canal do procedimento específico e seus prazos ainda precisam de confirmação. O link de seleção não resolve manutenção, renovação ou aditamento.',sourceIds:['quick'],action:'quick'},
  ];
}
