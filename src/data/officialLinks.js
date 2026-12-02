// Conferência em 30/11/2026: disponibilidade do endereço não comprova vigência da regra.
const source = (label, url, status, note, authenticated = false) => ({ label, url, status, note, authenticated, lastChecked: '2026-11-30' });
export const officialLinks = {
  avaEnvironments: {label:'Ambientes AVA CEUMA',url:'https://aluno.ceuma.br/ambientes-ava.html',
    status:'documentacao-publica',note:'Página oficial que reúne os ambientes por modalidade.',lastChecked:'2026-12-02'},
  quick: source('Acessos rápidos do CEUMA', 'https://aluno.ceuma.br/', 'documentacao-publica', 'Página consultada: Área do Aluno, Rematrícula, Agendamento, Biblioteca e Boleto. Serviços individuais dependem de identificação.', true),
  portal: source('Portal do Aluno', 'https://portaldoaluno.grupoceuma.com.br/', 'documentacao-publica', 'Tela de acesso consultada. Procedimentos após autenticação não foram verificados.', true),
  ava: source('Abrir o AVA', 'https://ead.ceuma.br/', 'documentacao-publica', 'Tela de acesso consultada; orientações internas baseadas nas capturas do grupo de 18/11/2026.', true),
  faq: source('Perguntas frequentes do CEUMA', 'https://www.extranet.ceuma.br/novoportal/universidade/perguntas-frequentes', 'pendente', 'Endereço respondeu, mas o conteúdo não pôde ser extraído. Não confirma procedimentos específicos.'),
  calendar: source('Calendário acadêmico', 'https://comunicar.ceuma.br/calendarioacademico/', 'pendente', 'Consulta excedeu o tempo de resposta. Conferir semestre e campus no serviço oficial.'),
  rules: source('Normas acadêmicas', 'https://www.extranet.ceuma.br/novoportal/graduacao/condicoes-oferta-curso', 'pendente', 'Conteúdo não extraído; confirmar norma aplicável ao curso.'),
  entry: source('Modalidades de ingresso', 'https://www.extranet.ceuma.br/novoportal/universidade/ingresso', 'pendente', 'Conteúdo não extraído; confirmar oferta e critérios atuais.'),
  fies: source('FIES no Portal Único do MEC', 'https://acessounico.mec.gov.br/fies', 'pendente', 'Endereço respondeu sem conteúdo textual extraível; calendário e edital da edição não verificados.', true),
  prouni: source('ProUni no Portal Único do MEC', 'https://acessounico.mec.gov.br/prouni', 'pendente', 'Endereço respondeu sem conteúdo textual extraível; calendário e edital da edição não verificados.', true),
  library: source('Biblioteca — acervo virtual', 'https://www.extranet.ceuma.br/novoportal/biblioteca/acervo-virtual', 'documentacao-publica', 'Link Biblioteca identificado nos acessos rápidos. Regras de uso, acervo disponível e horários da unidade não verificados.'),
  grades: source('Nota Técnica nº 01/2023 — cursos presenciais', 'https://www.extranet.ceuma.br/ceuma-wordpress/wp-content/uploads/2024/06/Nota-T%C3%A9cnica-001-2023-referente-a-Resolu%C3%A7%C3%A3o-CEPE-065-2023.pdf', 'pendente', 'PDF de uma página localizado, sem leitura integral disponível. Âmbito presencial informado no briefing; vigência e aplicabilidade atual precisam de confirmação.'),
  credits: source('Resolução CEPE nº 258/2022 — aproveitamento de estudos', 'https://www.extranet.ceuma.br/ceuma-wordpress/wp-content/uploads/2024/06/APROVEITAMENTO-DE-ESTUDOS-RESOLU%C3%87%C3%83O-CEPE-UNI-n%C2%BA-258-2022-Altera-as-normas-de-aproveitametos-de-estudos-no-%C3%A2mbito-da-UNICEUMA-1.pdf', 'pendente', 'PDF de duas páginas localizado. Texto integral e vigência não confirmados; requisitos documentais devem ser conferidos na norma atual.'),
};
