# Guia do Aluno CEUMA V2.2 | Grupo M16

## Contexto e limites

Aplicação pública de orientação acadêmica do Grupo M16, construída incrementalmente em React 19, JavaScript, Vite e CSS. Não é canal oficial do CEUMA e não substitui funcionários. Redução de filas e autonomia são hipóteses a avaliar, não resultados medidos.

Trabalhe exclusivamente em PROTOTIPO. Preserve alterações locais e os recursos existentes. Não faça push, publicação externa ou alterações destrutivas sem autorização. A pasta local pode não conter metadados Git válidos; não importe mudanças do repositório automaticamente.

O briefing V2.0 de 30/11/2026 substitui o escopo anterior. As três abas são, nesta ordem: AVA (Ambiente Virtual de Aprendizagem), FIES e ProUni, O que tem no campus?. A rota antiga #mapa redireciona para #campus/mapa. Preserve Voltar/Avançar, retorno ao início e tratamento de endereços inválidos.

## Estrutura e interface

Reaproveite src/main.jsx, GuidePages.jsx, styles.css, guide-pages.css e public/Logo-Ceuma.png. As extensões V2 estão em src/v2.css. Use azul #073D5B, #125775 e #39B8CD, fundo #F3F7F9 e texto #103E58. Prefira divisórias, foco visível, fonte legível, controles de 44px ou mais e quebra natural no celular.

Na avaliação exploratória da V2.1 com dois usuários, ambos avaliaram positivamente a proposta e um perguntou “E agora?” ao abrir a página inicial. A V2.2 prioriza a descoberta das ações. A nova tela de entrada ainda precisa ser validada com estudantes.

A página inicial apresenta a logo original do CEUMA e o nome Guia do Aluno, seguidos do título “Como podemos ajudar você?” e quatro atalhos: AVA, FIES e ProUni, campus e assistente. O cartão do assistente abre a mesma conversa do botão flutuante e mostra as opções no início da janela. Preservar as três abas e o retorno ao início.

Em telas largas e no quiosque, usar grade de duas colunas com alvos amplos. O QR geral fica abaixo da grade. No celular pessoal, empilhar os cartões e priorizar o compartilhamento com alternativa de copiar o link. Reservar espaço lateral para o botão flutuante onde houver risco de sobreposição. O Assistente CEUMA permanece acessível em todas as páginas.

## Assistente determinístico

src/data/knowledge.js contém 35 situações com identificadores estáveis e seis categorias: Financeiro; Notas e frequência; Matrícula e rematrícula; Documentos acadêmicos; Coordenação acadêmica; Outros assuntos e atendimento.

Não criar categorias extras para AVA, FIES, ProUni ou infraestrutura. A pesquisa encaminha esses termos às abas próprias. src/utils/searchQuestions.js normaliza texto e ordena resultados por relevância; nunca escolhe uma resposta automaticamente. Não incluir IA externa, backend, autenticação, anexos ou dados pessoais.

Cada orientação apresenta resumo, etapas, cuidados, fontes e feedback. Feedback positivo significa dúvida esclarecida, não procedimento concluído. Feedback negativo permite perguntas relacionadas e encaminhamento aos acessos oficiais. Histórico e pesquisa ficam apenas na memória da sessão; fechar/minimizar preserva o atendimento, reiniciar limpa.

## Fontes e confiabilidade

Centralize destinos externos em src/data/officialLinks.js. Registrar data de conferência, status e limite da verificação. Diferenciar documentação pública, orientação geral e pendência. Um endereço que responde não comprova o procedimento ou a vigência de uma norma.

Em 30/11/2026 foram identificados os acessos rápidos (Área do Aluno, Rematrícula, Agendamento, Biblioteca e Boleto), a tela de acesso ao AVA e a tela do Portal do Aluno. FAQ, normas, ingresso, biblioteca e páginas MEC não forneceram conteúdo textual suficiente para validar procedimentos específicos. O calendário excedeu o tempo de resposta. PDFs de 2022 e 2023 foram localizados, mas não tiveram leitura integral e vigência confirmadas. Manter essas ressalvas nas orientações e na configuração.

Não inventar prazos, documentos obrigatórios, contatos, responsáveis, horários, regras de desconto ou elegibilidade. Referências antigas devem conservar ano e ressalva de aplicabilidade. Encaminhar ao canal específico apenas se confirmado; na falta dele, apresentar os acessos oficiais como canal geral, sem afirmar que concluem o procedimento.

## Modos pessoal e quiosque

Modo pessoal é o padrão, inclusive no desktop. Somente ?mode=kiosk ativa painel público. A configuração em src/hooks/useKioskMode.js usa VITE_KIOSK_IDLE_SECONDS (120 por padrão, mínimo 20) e aviso nos últimos 15 segundos. Qualquer interação reinicia a contagem. Ao expirar: fechar chatbot, limpar conversa, pesquisa, seleções, respostas de feedback e retornar ao início preservando o modo.

Não abrir serviços externos no painel público; mostrar QR contextual para continuar no celular. As respostas do chatbot mostram resumo e etapas, com detalhes expansíveis no quiosque. O modo pode ser demonstrado por mouse e teclado.

## Rotas e QR Codes

Centralizar rotas em src/utils/routes.js e URLs em src/utils/guideUrls.js. Reutilizar qrcode.react. Destinos compartilham apenas identificadores estáveis; remover parâmetros, dados livres e modo quiosque, preservando caminho-base. Rejeitar URLs locais de loopback, inválidas e com credenciais. Sem endereço válido, mostrar configuração pendente, nunca QR decorativo.

Exemplos: #chat/fin-02, #ava/atividades-prazos, #fies-prouni/prouni/pre-selecionado, #campus/mapa/biblioteca. VITE_GUIA_URL deve conter endereço publicado ou IP de rede alcançável pelo celular. Teste por software não substitui leitura com smartphone.

## FIES e ProUni

Preservar seletor e permitir troca sem voltar ao início. Cada programa tem inscrição, pré-seleção e manutenção. src/data/programs.js centraliza explicação, etapas, cuidados e fontes. Usar MEC para seleção; não indicar inscrição como solução de aditamento ou manutenção. Canal específico, documentação e prazos dependem da edição, campus e procedimento e continuam pendentes quando não confirmados. Incluir feedback e QR contextual.

## Campus e mapa

src/components/CampusPage.jsx separa CampusMap e a apresentação de serviços; dados ficam em src/data/campus.js. Sem planta validada, mostrar o estado de preparação. Biblioteca e Central são destinos sugeridos, sem coordenadas ou rotas inventadas. Nunca exibir ação de localização para um destino não validado.

O esquema da planta prevê image, alt, validated, destinations; cada destino tem id, name, position percentual x/y, validated e instructions. O componente aceita planta validada, seleção, zoom, rolagem por toque/teclado e arraste por mouse. Rotas diretas preservam o destino. Confirmar qualquer instrução de percurso e nomear a origem como painel. Não usar geolocalização.

Serviços organizados em infraestrutura acadêmica; estudo e biblioteca; convivência e comodidades; serviços ao estudante. Identificar claramente o que ainda depende de validação da unidade.

## Feedback e privacidade

Registro opcional, desligado por padrão, disponível nos controles de testes acadêmicos em `?mode=test`. src/utils/feedback.js guarda apenas id, category, mode, resolved e at em ceuma-feedback-v2 no localStorage. Limite de 500 eventos, somente neste navegador. Não gravar nome, CPF, CPD, e-mail, dados financeiros, documentos, consulta textual ou conversa. Não transmitir métricas. Os registros são anônimos e não constituem um painel centralizado. Disponibilizar exclusão local.

## Verificação e entrega

Executar npm run build e a suíte essencial npm test após mudanças relevantes. Cobrir os quatro atalhos e o assistente compartilhado, base de 35 perguntas, busca, rotas, feedback, QR geral e contextuais e isolamento do quiosque. Após a suíte automatizada, validar a primeira interação com estudantes sem instruções prévias. Evitar repetições sem mudança ou falha. Testes jsdom não comprovam layout ou teclado nativo. Conferir visualmente 320×568, 360×800, 390×844, 768×1024, 1366×768 e 1920×1080 quando houver navegador. Informar honestamente os testes não realizados. Manter somente código, documentação e testes reutilizáveis; remover caches e auxiliares temporários.

## Aba AVA | respostas para o aluno

As instruções abaixo usam capturas reais da visão de estudante enviadas por Lucas em 18/11/2026. Preservar os rótulos da interface em negrito. Um único tutorial atende ambos os dispositivos. Se usar imagens, incluir uma observação curta: “As imagens mostram o AVA no computador. No celular, alguns botões podem aparecer em posições diferentes.”

| Pergunta na interface | Texto para o aluno |
|---|---|
| O que é o AVA? | AVA significa Ambiente Virtual de Aprendizagem. É a Sala de Aula Virtual do CEUMA, onde você encontra suas disciplinas, acompanha atividades e prazos, envia tarefas e consulta as notas disponíveis. |
| Onde encontro a Sala de Aula Virtual? | O endereço mostrado nas telas do CEUMA é ead.ceuma.br. Depois de entrar, procure **Meus cursos** para escolher uma disciplina ou **Painel** para consultar atividades. |
| Onde encontro minhas atividades? | Abra **Painel** e procure a **Linha do tempo**. Selecione o título da tarefa para ler as instruções. Você também pode usar **Buscar por tipo de atividade ou nome** ou **Mostrar mais atividades**. |
| Onde vejo o prazo? | Abra a tarefa e procure **Vencimento** para ver o dia e a hora da entrega. **Aberto** indica quando a atividade ficou disponível. A seção **Status de envio** também mostra o **Tempo restante**. Confira o horário de cada tarefa. |
| Como entrego uma atividade? | Abra a tarefa, leia o que foi pedido e selecione **Adicionar envio**. Siga as instruções da própria atividade para inserir o trabalho. Depois, confira **Status de envio** na página da tarefa. |
| Como sei se a entrega deu certo? | Em **Status de envio**, a mensagem **Enviado para avaliação** confirma que o AVA registrou a entrega. Se aparecer **Nenhum envio foi feito ainda**, ainda não há entrega registrada. O campo **Status da avaliação** pode mostrar **Não há notas** mesmo depois do envio. |
| Onde consulto minhas notas? | Abra o menu com as iniciais do seu nome e selecione **Notas**. A tela **Cursos que estou cursando** lista os cursos e a coluna **Nota**. Outro caminho disponível é **Perfil → Relatórios → Visão geral das notas**. |
| Onde encontro o calendário? | Abra o menu com as iniciais do seu nome e selecione **Calendário**. Para conferir a data e a hora de uma entrega específica, abra a tarefa e consulte **Vencimento**. |
| O que faço se o AVA não abrir? | Confira sua conexão e tente abrir a Sala de Aula Virtual novamente. Se o erro continuar, registre a mensagem e o horário, especialmente se houver uma entrega próxima. Se você ainda conseguir navegar no AVA, o rodapé da página de notas oferece **Contate o suporte do site**. |

**Pendências internas do AVA.** As capturas começam com a sessão já aberta. Ainda falta confirmar como o calouro obtém as credenciais de primeiro acesso, quais controles aparecem após “Adicionar envio” para cada tipo de tarefa e qual contato institucional funciona durante uma queda total. Não deduzir nomes de botões de uma instalação genérica do Moodle. Não interpretar um traço na coluna Nota como zero ou média oficial. A orientação sobre indisponibilidade pode ser complementada assim que a equipe verificar o canal externo. Para a ação “Abrir o AVA”, conferir o acesso público a partir de https://ead.ceuma.br/ antes da demonstração.

**Uso dos prints.** Se estiverem disponíveis na pasta, ava-painel.png mostra a linha do tempo, ava-clicando-em-perfil.png mostra o menu das iniciais e ava-entregado.png mostra o estado da entrega. Os demais prints complementam a página inicial, os cursos, a tarefa, o perfil e as notas. A implementação pode avançar com os textos caso os prints estejam apenas no chat. Para exibir imagens no protótipo, use somente recortes relevantes e sem nome, e-mail, links pessoais, abas do navegador ou outras informações do aluno. Evite colocar os originais pessoais no pacote público.

