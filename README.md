# Guia do Aluno CEUMA · V3.0.RE · Grupo M16

Protótipo acadêmico público de orientação, desenvolvido com React 19, JavaScript, Vite e CSS. Não constitui um canal oficial de atendimento da Universidade CEUMA.

O Guia facilita o autoatendimento de calouros diante de dúvidas recorrentes sobre notas, calendário, documentos e serviços. A redução de encaminhamentos à Central é um objetivo do projeto, ainda sem medição. A integração futura ao site institucional ou Portal do Aluno depende de validação e homologação pela Universidade CEUMA.

A V3.0.RE abre diretamente no Assistente CEUMA. As quatro sugestões enviam perguntas reais pelo mesmo fluxo do campo de texto. Após o primeiro envio, o histórico toma o centro da página e o campo de mensagem permanece acessível na parte inferior. **Nova conversa** limpa as mensagens e o estado temporário.

O menu reúne **Abrir AVA** (ambientes por modalidade), **Portal do Aluno** (tela institucional de autenticação), **Conhecer o campus** e **Orientações guiadas**. As orientações antigas, incluindo FIES e ProUni, continuam disponíveis por suas rotas diretas. A interface pessoal oculta o QR no celular e mantém compartilhamento pelo menu quando há um destino válido. O quiosque permanece disponível em `?mode=kiosk`.

## Executar no notebook (desenvolvimento local)

No terminal do VS Code, entre na pasta do projeto. Na máquina de Lucas:

```bash
cd "/home/mindinawee/Documentos/CEUMA/Desafios ciclo 2 - CEUMA/Desafio - Central de Atendimento/Prototipo"
npm install
npm run dev -- --host 0.0.0.0
```

Use Node.js 20.19+ ou 22.12+. Abra o endereço **Local** mostrado pelo Vite. Deixe o terminal aberto e use `Ctrl+C` para encerrar. Os comandos npm precisam ser executados nesta pasta.

## Como funciona o Assistente CEUMA

O modo pessoal abre a conversa com IA. **Orientações guiadas** dá acesso ao fluxo com seis categorias e 35 perguntas. Esse fluxo também continua disponível no quiosque e nos links contextuais. Se houver erro ou limite no serviço, o assistente oferece nova tentativa e acesso ao modo guiado. A função em `api/chat.js` usa a Groq no servidor. A integração está habilitada para Preview e Production quando a credencial do ambiente está configurada.

O frontend envia a pergunta e até três pares recentes de mensagens para `POST /api/chat`. O servidor separa as dúvidas relacionadas, resolve localmente datas, cálculos e orientações com regras documentadas e faz no máximo uma chamada à Groq para o restante. A seleção usa até três registros por pedido, com limite de seis registros e 5.600 bytes no JSON de contexto. A primeira evidência de cada dúvida tem prioridade.

### Continuidade e evidências

O estado da conversa fica em memória no navegador, é assinado pelo servidor e expira em 30 minutos. O assistente guarda o ano confirmado separadamente de um ano sugerido. Assim, após confirmar um ano, é possível escolher os dois semestres ou apenas um. Perguntas com cálculo e calendário podem manter os dois esclarecimentos pendentes. O servidor pode recuperar o assunto pelas palavras recentes do estudante, mas não trata respostas antigas da IA como fonte.

A busca distingue procedimentos próximos, como aproveitamento convencional, disciplina isolada, extraordinário aproveitamento e regras ligadas ao FIES. O cálculo usa as duas médias bimestrais completas e compara a frequência declarada com a regra documentada quando aplicável. A progressão continua condicionada aos demais requisitos.

O servidor verifica se os IDs citados pela Groq pertencem às evidências recuperadas, avalia alegações específicas e exibe apenas referências dos trechos aproveitados. Números declarados pelo estudante não são regras institucionais. A contingência usa linguagem voltada ao estudante, com indicação de insuficiência de informação ou indisponibilidade quando aplicável. O código registra identificadores de registros e motivos técnicos, sem registrar perguntas ou respostas.

### Atualizar a base de conhecimento

`server/knowledge/ceuma.json` contém a curadoria candidata, com 83 registros gerais e 105 eventos de 2026 e 2027. O arquivo fica no servidor. Ao atualizar, preserve os identificadores estáveis, os estados de verificação, as ressalvas, os localizadores de origem e a correspondência com as 35 orientações guiadas. A validação executada ao carregar a base e em `npm test` verifica referências, estados, datas e correspondências. Os testes de contagem documentam a edição atual e precisam acompanhar uma futura expansão.

`retrieval.js` normaliza a pergunta, pondera títulos, palavras-chave e conteúdo, aceita sinônimos e erros simples e aplica o escopo dos registros. `calendar.js` resolve referências a partir da data em America/Fortaleza, consulta apenas os períodos pedidos e monta a resposta a partir das datas registradas. O backend escolhe links e localizadores de páginas e artigos. A curadoria e as versões exatas dos PDFs de calendário ainda aguardam confirmação institucional.

### Testar a função localmente

Instale as dependências do projeto, vincule a CLI do Vercel ao projeto existente e rode:

```bash
npm install
npx vercel link
npx vercel env pull .env.local --environment=preview --git-branch=feature/v3.0-ai
npx vercel dev
```

Se já houver um `.env.local`, preserve seus ajustes locais antes de baixar valores. A CLI pode exigir acesso ao projeto. Variáveis sensíveis podem ser ocultadas no download. Se a chave já estiver configurada como sensível, teste no deployment **Preview** ou use localmente uma credencial de teste autorizada, guardada somente em `.env.local`. Use o nome `GROQ_API_KEY`, sem prefixo `VITE_`. Nunca copie a chave para o GitHub, console ou chat. O comando `npm run dev` sozinho não executa a função.

No Preview da branch `feature/v3.0-ai`, abra o assistente, pergunte **“Onde encontro a segunda via do boleto?”** e faça **“Quais dados devo conferir antes de pagar?”** como complemento. Confira a identificação **Assistente CEUMA · IA**, a fonte e o modo guiado. Pergunte também **“Quando é a substitutiva de 2026.2?”** e depois **“E a de 2027.2?”** para conferir a separação dos calendários. Veja a [documentação do Vercel Dev](https://vercel.com/docs/cli/dev) e a [documentação do Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b).

### Configurar e manter a integração

| Variável | Onde usar | Finalidade |
| --- | --- | --- |
| `GROQ_API_KEY` | Servidor Vercel ou `.env.local` para `vercel dev` | Credencial por ambiente. |
| `GROQ_MODEL` | Servidor, opcional | Define outro modelo compatível. O padrão é `qwen/qwen3.8-27b`. |
| `VITE_GUIA_URL` | Compilação Vite e ambiente do Vercel | URL de compartilhamento. Use o domínio público em Production. |
| `VITE_KIOSK_IDLE_SECONDS` | Compilação Vite, opcional | Intervalo de inatividade do quiosque. |

A chave cadastrada tem validade informada de 30 dias. Renove antes do vencimento, cadastre a sucessora no ambiente correspondente, gere novo deploy e valide antes de revogar a anterior. A base não aprende com conversas. Toda atualização exige curadoria, revisão das fontes e nova compilação.

### Diagnosticar a Groq

Nos logs da função, filtre por `[ceuma-chat]` e agrupe pelo campo `trace`. A etapa `config` indica se a chave está disponível e se o identificador do modelo tem formato válido. Os logs registram status, modelo, latência, tokens, tamanho do texto, motivo de término e contadores de cota disponíveis. Credenciais, perguntas, respostas, raciocínio e corpos brutos ficam fora dos logs.

A função usa `max_completion_tokens: 1024`, `temperature: 0.3` e `stream: false`. Para o Qwen 3.8 27B, usa `reasoning_effort: "none"`. `GROQ_MODEL` é opcional. Ao substituir o padrão, escolha um modelo de chat listado no [plano gratuito](https://console.groq.com/docs/rate-limits). Cada consulta faz uma única chamada. Em caso de HTTP 429, a função devolve o `Retry-After` da Groq quando disponível e respeita a espera naquela instância. O modo guiado continua acessível.

Para validar estabilidade, teste no Preview autenticado cinco perguntas seguidas cobertas pela base, incluindo uma pergunta complementar. Confirme que cada uma tem resposta completa e pertinente, fontes institucionais e evento `upstream_answer`.

### Privacidade e limites da demonstração

A aplicação guarda a conversa apenas em memória e não registra mensagens completas em logs. Quando precisa gerar uma resposta, o servidor envia à Groq a pergunta, os trechos selecionados da base e o histórico recente pertinente. Consultas resolvidas pelo servidor, como datas de calendário, ficam fora dessa chamada. Evite enviar CPF, matrícula, senhas, dados bancários e outros dados pessoais. A função bloqueia alguns formatos de dados pessoais evidentes, mas não consegue detectar todos. O responsável habilitou **Zero Data Retention (ZDR)** globalmente e para as APIs de inferência da Groq. Essa configuração do provedor tem escopo próprio e não comprova ausência de retenção em toda a infraestrutura nem conformidade integral com a LGPD. Consulte a [política de dados da Groq](https://console.groq.com/docs/your-data).

O endpoint aceita JSON de mesma origem, até 32 KiB por requisição e 900 caracteres na pergunta. O backend tem até 45 segundos para a consulta. O navegador aguarda até 55 segundos e a função do Vercel tem limite de 60 segundos. O limite em memória é de 6 requisições por origem de rede identificada por minuto, em até 60 requisições totais por minuto e 4 simultâneas **por instância**. Clientes sem identificação compartilham uma cota. Em ambiente serverless, novas instâncias e reinícios têm contadores próprios. Esses limites não constituem um controle global de abuso ou consumo de cotas. Monitore os limites do provedor antes de ampliar a divulgação. O plano e as regras de firewall do projeto devem ser verificados antes de ativar qualquer limite adicional no Vercel. O serviço gratuito pode ficar indisponível ou limitar consultas. Nesses casos, use o modo guiado.

## QR Code e acesso pelo celular

### Guia publicado no Vercel

Abra o [Guia do Aluno CEUMA](https://guia-do-aluno-omega.vercel.app/) no navegador ou escaneie o QR exibido no desktop. O celular pode usar outra rede Wi-Fi ou dados móveis (4G/5G). Basta ter Internet para acessar o endereço público. O notebook e o servidor Vite podem ficar desligados.

O QR geral, o link alternativo e o compartilhamento abrem a entrada do mesmo deployment. O Guia usa `VITE_GUIA_URL` quando o endereço HTTPS pertence ao ambiente atual. Se a variável estiver vazia, inválida ou indicar outra publicação, usa o endereço HTTPS aberto no navegador, desde que seja um alias conhecido do projeto ou anunciado pelo Vercel na compilação. A URL do QR descarta parâmetros de consulta e fragmentos.

No Preview da branch feature/v3.0-ai, não é necessário configurar VITE_GUIA_URL para o QR funcionar no alias da branch. Uma configuração de produção no Preview é ignorada e o aviso informa que o Vercel ainda pode exigir autenticação no celular. A UI mantém o QR oculto no celular, e o modo quiosque continua usando seus QRs contextuais. Em Production, configure `VITE_GUIA_URL=https://guia-do-aluno-omega.vercel.app/`. [Variáveis de sistema do Vercel](https://vercel.com/docs/environment-variables/system-environment-variables)

### Teste local antes de publicar

A mesma rede só é necessária quando o QR aponta para o servidor de desenvolvimento no notebook.

1. Conecte notebook e celular a uma rede que permita comunicação entre os aparelhos.
2. Rode `npm run dev -- --host 0.0.0.0` e abra no celular o endereço **Network** exibido pelo Vite.
3. Se quiser abrir o guia no notebook por `localhost` e gerar o QR para o celular, copie `.env.example` para `.env.local` e configure `VITE_GUIA_URL` com o endereço **Network** e a porta reais. Exemplo ilustrativo:

   ```env
   VITE_GUIA_URL=http://192.168.1.10:5173/
   ```

4. Reinicie o Vite depois de editar a variável e mantenha o servidor aberto durante o teste. Se abrir o guia no notebook pelo endereço **Network** com a variável vazia, o próprio endereço será usado para o QR.

O gerador rejeita `localhost`, `127.0.0.1`, `0.0.0.0` e IPv6 de loopback como destino do QR. Se publicar em um subdiretório, preserve esse caminho em `VITE_GUIA_URL` e na base da compilação, por exemplo `npm run build -- --base=/guia/`.

No celular pessoal, o QR geral dá lugar à opção **Compartilhar guia**, que usa o compartilhamento nativo quando disponível e oferece a alternativa de copiar o link.

## Modo quiosque

Abra o [quiosque publicado](https://guia-do-aluno-omega.vercel.app/?mode=kiosk). Use `?mode=kiosk` antes do fragmento para combinar o modo com uma orientação, por exemplo `/?mode=kiosk#chat/fin-02`. Para testar o mesmo modo só no notebook, use `http://localhost:5173/?mode=kiosk`.

Desktop normal não vira quiosque automaticamente. O painel tem controles maiores, categorias antes da pesquisa e QR em cada orientação. Links externos são substituídos por orientação para continuar no celular, inclusive links de fontes. O telefone abre o mesmo conteúdo em modo pessoal.

Após 120 segundos sem interação, a sessão é limpa. Nos últimos 15 segundos, aparece um aviso com a opção de continuar. Qualquer interação reinicia o contador. O tempo pode ser alterado por `VITE_KIOSK_IDLE_SECONDS` (mínimo 20 segundos). O reinício limpa chatbot, pesquisa, seleção e feedback em memória, fecha a conversa e retorna ao início. Preserva o modo quiosque e os registros anônimos que tenham sido autorizados.

Para demonstrar **uma compilação local**, use a URL de rede com a porta 5173, pare o servidor anterior e execute:

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 5173 --strictPort
```

Mantenha notebook ligado, sem suspensão, terminal aberto e aparelhos na mesma rede. Use F11 para simular um painel. Trocar a URL exige nova compilação. O preview é para demonstração local; não é uma hospedagem permanente.

## Conteúdo e organização

- `src/main.jsx`: navegação, sessão, preferências e aviso de inatividade.
- `src/components/AssistantHome.jsx`, `AiChat.jsx` e `assistant-home.css`: entrada da conversa, mensagens, acessos rápidos, QR e compartilhamento no modo pessoal.
- `server/chat.js` e `server/knowledge/`: integração Groq, recuperação RAG, planejamento de múltiplas intenções, estado assinado e validação de evidências.
- `src/components/HomePage.jsx` e `home-page.css`: entrada legada utilizada pelo quiosque.
- `src/GuidePages.jsx`: conteúdo confirmado do AVA e fluxo FIES/ProUni, reaproveitando as listas expansíveis.
- `src/components/Chatbot.jsx`: categorias, pesquisa, histórico em memória e respostas.
- `src/components/Shared.jsx`: QR contextual, links oficiais, fontes, compartilhamento e feedback.
- `src/components/CampusPage.jsx`: mapa preparado para integração e serviços.
- `src/data/knowledge.js`: as 35 perguntas, respostas, próximos passos e sinônimos.
- `src/data/officialLinks.js`: destinos permitidos, situação da conferência e data.
- `src/data/programs.js` e `campus.js`: orientações e informações específicas dessas páginas.
- `src/utils/`: busca, rotas, URLs compartilháveis e armazenamento anônimo.
- `src/hooks/useKioskMode.js`: temporizador de inatividade.
- `src/styles.css`, `guide-pages.css` e `v2.css`: identidade anterior e extensões responsivas.
- `tests/`: testes reutilizáveis de lógica, DOM e leitura do QR, sem browser externo.

### Adicionar uma pergunta

Em `src/data/knowledge.js`, adicione um registro por meio do construtor `q`, usando ID único, categoria existente, título, palavras-chave separadas por `|`, resumo, passos, cuidados e IDs das fontes. O construtor expande os demais campos (status editorial, data, canal de destino, fallback e relacionadas). Atualize `lastReviewed` para a data da revisão real, não apenas da edição do código. Se ultrapassar as 35 situações do escopo inicial, ajuste conscientemente a contagem esperada no teste.

A busca utiliza a mesma base nos dois modos. Não acrescente uma categoria AVA/FIES/ProUni/campus: essas consultas devem continuar encaminhando às abas próprias. Não escreva respostas em componentes JSX do chatbot.

### Atualizar fontes

Confira a página oficial antes de atualizar `src/data/officialLinks.js`. Registre `lastChecked`, `status` e `note`. Confirme também se a fonte realmente atende ao procedimento. Uma página de inscrição não atende automaticamente a renovação ou manutenção de bolsa.

A conferência de 30/11/2026 identificou os acessos rápidos e telas de login do Portal e AVA. Algumas páginas responderam sem texto extraível; o calendário excedeu o tempo de resposta. PDFs de 2022 e 2023 foram localizados, mas não houve confirmação integral do conteúdo ou da vigência atual. Por isso, notas, aproveitamento, documentos e outros procedimentos mantêm ressalvas e encaminhamento geral quando não há canal específico verificado. Não publicar prazos de semestres anteriores como atuais.

### Inserir a futura planta

A planta do Campus Renascença ainda não foi fornecida ou validada. Não há mapa fictício nem rotas físicas disponíveis.

Após a validação, coloque uma imagem ou SVG seguro em `public/` e atualize `campusMap` em `src/data/campus.js`: `image` (respeitando a base de publicação), `alt`, `validated: true` e destinos com `position: { x, y }` em percentuais. Cada destino só aparece se também tiver `validated: true`. Registre instruções apenas quando verificadas, partindo do painel. Os IDs iniciais aceitos pelas rotas são `biblioteca` e `central`; novos IDs exigem atualização em `src/utils/routes.js`.

O componente já prevê seleção, ampliação/redução, rolagem nativa por toque e teclado e arraste por mouse. Um serviço com `destinationId` ganha “Localizar no mapa” somente quando planta e destino estiverem validados. O QR não detecta a posição atual do aluno. A interação sobre uma planta real ainda precisa ser validada quando ela existir.

## Feedback e privacidade

O registro fica desligado por padrão. Para testes acadêmicos, abra o guia com `?mode=test` e ative a opção em **Feedback dos testes acadêmicos**, ao final da página. São salvos somente ID, categoria, modo, resposta sim/não e horário, limitados aos 500 últimos eventos deste navegador. A opção volta a desligada ao reiniciar a sessão. Use **Apagar registros locais** para remover os eventos.

O feedback fica neste navegador. Na conversa com IA, a função transmite a pergunta, o histórico pertinente e os trechos recuperados à Groq quando precisa gerar uma resposta. O histórico da sessão fica em memória e se perde ao recarregar a página. Fechar ou minimizar preserva o atendimento durante a sessão. **Reiniciar atendimento** limpa a conversa.

Esses dados não são métricas centralizadas, não agregam todos os dispositivos e não comprovam redução de filas. “Esclareceu” não significa pagamento, requerimento ou procedimento concluído.

## Testes e limitações

```bash
npm test
```

Esse comando compila e executa a suíte essencial com Node e jsdom. Dependências de teste (`jsdom`, `jsqr`, `@resvg/resvg-js`) ficam em `devDependencies`; não integram o código entregue ao navegador.

A suíte cobre as rotas legadas, o modo quiosque, as 35 orientações guiadas, os QRs, o histórico, as fontes, o Markdown e o tratamento de erros. A regressão também cobre composição de intenções, notas e frequência em frases naturais, seleção de fontes por escopo, contingência e decodificação do QR com destino compatível.

Os testes de layout no Chrome usam respostas simuladas. A validação real pode ser feita no endereço público ou no Preview autenticado. Leitura física de QR por smartphone, uso em dispositivos reais e leitor de tela são verificações separadas.

Permanecem pendentes: planta e trajetos reais; horários e regras dos serviços da unidade; canais específicos de alguns procedimentos; vigência e abrangência das normas antigas. O guia não realiza login, pagamento, consulta a dados acadêmicos reais, abertura de requerimentos ou envio de documentos.

## Roteiro de demonstração

1. **Conversa:** selecione **Como tiro a segunda via do boleto?** no endereço publicado e confira a resposta e as fontes.
2. **Cálculo e calendário:** pergunte a nota necessária para passar, informe as duas médias bimestrais e confirme o semestre ao perguntar sobre a data da substitutiva.
3. **AVA:** pergunte onde ver atividades, informe sua modalidade e depois pergunte como recuperar a senha.
4. **Contingência:** abra **Menu → Orientações guiadas**, escolha Financeiro e confira uma orientação mesmo sem a IA.
5. **Campus e QR:** confira o estado do mapa. No desktop, verifique o destino exibido antes de compartilhar.

## Referências de rollback

A tag `backup/v2.3.1-pre-re` identifica a versão estável anterior. A tag `backup/v3.0-rc.2-pre-re` identifica a candidata pré-release. Em caso de falha crítica em produção, restaure o deploy estável pelo Vercel e sincronize a branch com um commit de reversão.

## Colaboração pelo GitHub

Repositório do grupo: https://github.com/lucas-dll/Guia-do-Aluno-Prototipo-

```bash
git clone https://github.com/lucas-dll/Guia-do-Aluno-Prototipo-.git
cd Guia-do-Aluno-Prototipo-
npm install
npm run dev
```

Cada integrante deve usar uma branch e um pull request para suas alterações. Não versionar `.env.local`, credenciais, `node_modules`, caches ou `dist`. A cópia local de Lucas é independente: mudanças no GitHub não são baixadas automaticamente.
