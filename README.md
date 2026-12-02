# Guia do Aluno CEUMA · V3.0 Alpha · Grupo M16

Protótipo acadêmico público de orientação, desenvolvido com React 19, JavaScript, Vite e CSS. Não constitui um canal oficial de atendimento da Universidade CEUMA.

Na avaliação exploratória da V2.1 com dois usuários, ambos avaliaram positivamente a proposta. Na primeira interação, um participante perguntou “E agora?”. A V2.2 reorganiza a entrada para deixar claro como começar. O teste com novos estudantes ainda está pendente.

A página inicial apresenta a identidade do Guia, a pergunta “Como podemos ajudar você?” e quatro atalhos:

- **Acessar e utilizar o AVA** abre a aba AVA.
- **FIES e ProUni** abre a seleção de programas.
- **Conhecer o campus** abre os espaços e serviços disponíveis.
- **Esclarecer outras dúvidas** abre o Assistente CEUMA, com busca e seis categorias. O botão flutuante abre a mesma conversa.

O celular pessoal usa uma coluna e dá prioridade aos atalhos e ao compartilhamento. No desktop e no quiosque, a grade usa duas colunas quando há espaço e o QR geral fica abaixo das ações, ao lado da instrução de continuidade.

A V2.3 refina os cartões, o indicador das abas e as transições das perguntas expansíveis.

## Executar no notebook (desenvolvimento local)

No terminal do VS Code, entre na pasta do projeto. Na máquina de Lucas:

```bash
cd "/home/mindinawee/Documentos/CEUMA/Desafios ciclo 2 - CEUMA/Desafio - Central de Atendimento/Prototipo"
npm install
npm run dev -- --host 0.0.0.0
```

Use Node.js 20.19+ ou 22.12+. Abra o endereço **Local** mostrado pelo Vite. Deixe o terminal aberto e use `Ctrl+C` para encerrar. Os comandos npm precisam ser executados nesta pasta.

## Assistente com IA no Preview

O modo pessoal abre a conversa com IA. **Orientações guiadas** dá acesso ao fluxo com seis categorias e 35 perguntas. Esse fluxo também continua disponível no quiosque e nos links contextuais. Se houver erro ou limite no serviço, o assistente oferece nova tentativa e acesso ao modo guiado. A chave fica exclusivamente na Vercel Function e a IA é desabilitada no ambiente Production nesta Beta.

O frontend envia a pergunta e até três pares recentes de mensagens para `POST /api/chat`. Para consultas de calendário, o servidor responde com as datas estruturadas. Para as demais, a Groq recebe até três trechos relevantes e apenas o histórico pertinente, com limite de 5600 bytes no JSON de contexto. Quando faltam dados, o guia pede esclarecimento ou encaminha aos acessos institucionais.

### Conversa na Beta 2

O assistente resolve localmente esclarecimentos sobre calendário, acesso ao AVA e cálculo de nota. Após uma pergunta de esclarecimento, a conversa guarda a etapa no estado em memória do navegador. O servidor assina esse estado, que expira em 30 minutos e não vai para a Groq. Respostas curtas como “presencial”, “2027.1” e “sim” são interpretadas no assunto ativo. A memória da sessão é apagada com o reinício do atendimento.

A substitutiva é calculada a partir das duas médias bimestrais completas, quando confirmada a regra geral das disciplinas presenciais teóricas ou teórico-práticas. A referência é a Resolução CEPE 182/2023. Disciplinas com regras específicas são encaminhadas para confirmação com docente ou coordenação. As respostas aceitam Markdown simples. Os links clicáveis aparecem nas fontes escolhidas pelo servidor.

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

### Diagnosticar a Groq no Preview

Nos logs da função, filtre por `[ceuma-chat]` e agrupe pelo campo `trace`. A etapa `config` indica se a chave está disponível e se o identificador do modelo tem formato válido. Os logs registram status, modelo, latência, tokens, tamanho do texto, motivo de término e contadores de cota disponíveis. Credenciais, perguntas, respostas, raciocínio e corpos brutos ficam fora dos logs.

A função usa `max_completion_tokens: 1024`, `temperature: 0.3` e `stream: false`. Para o Qwen 3.8 27B, usa `reasoning_effort: "none"`. `GROQ_MODEL` é opcional. Ao substituir o padrão, escolha um modelo de chat listado no [plano gratuito](https://console.groq.com/docs/rate-limits). Cada consulta faz uma única chamada. Em caso de HTTP 429, a função devolve o `Retry-After` da Groq quando disponível e respeita a espera naquela instância. O modo guiado continua acessível.

Para validar estabilidade, teste no Preview autenticado cinco perguntas seguidas cobertas pela base, incluindo uma pergunta complementar. Confirme que cada uma tem resposta completa e pertinente, fontes institucionais e evento `upstream_answer`.

### Privacidade e limites da demonstração

A aplicação guarda a conversa apenas em memória e não registra mensagens completas em logs. Quando precisa gerar uma resposta, o servidor envia à Groq a pergunta, os trechos selecionados da base e o histórico recente pertinente. Consultas resolvidas pelo servidor, como datas de calendário, ficam fora dessa chamada. Evite enviar CPF, matrícula, senhas e outros dados pessoais. A função bloqueia alguns formatos de dados pessoais evidentes, mas não consegue detectar todos. O administrador da organização deve habilitar **Zero Data Retention (ZDR)** em **Data Controls** no console da Groq e conferir se a configuração se aplica às chamadas de chat. A aplicação não configura nem verifica o ZDR. Consulte a [política de dados da Groq](https://console.groq.com/docs/your-data).

O endpoint aceita JSON de mesma origem, até 32 KiB por requisição e 900 caracteres na pergunta. O backend tem até 45 segundos para a consulta. O navegador aguarda até 55 segundos e a função do Vercel tem limite de 60 segundos. O limite em memória é de 6 requisições por origem de rede identificada por minuto, em até 60 requisições totais por minuto e 4 simultâneas **por instância**. Clientes sem identificação compartilham uma cota. Em ambiente serverless, novas instâncias e reinícios têm contadores próprios. Essa proteção de demonstração não substitui controle distribuído ou a proteção de acesso ao Preview. O serviço gratuito pode ficar indisponível ou limitar consultas. Nesses casos, use o modo guiado.

## QR Code e acesso pelo celular

### Guia publicado no Vercel

Abra o [Guia do Aluno CEUMA](https://guia-do-aluno-omega.vercel.app/) no navegador ou escaneie o QR exibido no desktop. O celular pode usar outra rede Wi-Fi ou dados móveis (4G/5G). Basta ter Internet para acessar o endereço público. O notebook e o servidor Vite podem ficar desligados.

O QR geral abre a página inicial. Um QR contextual abre a orientação exibida no quiosque em modo pessoal, sem o parâmetro `mode=kiosk`. O código é gerado no navegador com base no endereço da página. Se quiser fixar o domínio, configure `VITE_GUIA_URL=https://guia-do-aluno-omega.vercel.app/` no ambiente **Production** do Vercel. Caso a variável já esteja configurada com IP local ou domínio antigo, corrija ou remova o valor e gere uma nova compilação. Em **Preview**, deixar a variável vazia permite que o QR aponte para o próprio endereço da prévia. O celular precisa ter acesso a esse endereço se houver proteção no preview. Consulte a [documentação dos ambientes do Vercel](https://vercel.com/docs/deployments/environments).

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
- `src/components/HomePage.jsx` e `home-page.css`: identidade, cartões, QR geral e compartilhamento responsivo.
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

A suíte inclui regressão para a transição de abas da V2.3 e a preferência por movimento reduzido. Também cobre: os quatro atalhos, abertura do mesmo assistente pelo cartão e pelo botão flutuante, histórico preservado, retorno de foco e decodificação do QR geral. A suíte também verifica compilação; três abas; retorno e histórico; rota antiga do mapa e inválidas; 35 registros e seis categorias; exibição das respostas; busca com normalização/sinônimos; atalhos e nenhum resultado; abertura, fechamento, Escape, foco de retorno, minimização e reinício do assistente; feedback positivo/negativo e armazenamento opcional; aviso, cancelamento e expiração do quiosque; bloqueio de links externos no painel; QR renderizado e decodificado para quatro tipos de contexto, abrindo em modo pessoal; URLs e caminho-base.

**Não executado:** inspeção visual real nas resoluções 320×568, 360×800, 390×844, 768×1024, 1366×768 e 1920×1080, toque real, teclado virtual, leitor de tela, navegação nativa por Tab/Enter/Espaço e leitura física do QR por smartphone. O acesso ao navegador do ambiente estava indisponível. jsdom não faz layout; os estilos responsivos não substituem essas verificações. O teste de Escape foi realizado no DOM simulado.

Permanecem pendentes: planta e trajetos reais; horários e regras dos serviços da unidade; canais específicos de alguns procedimentos; vigência e abrangência das normas antigas. O guia não realiza login, pagamento, consulta a dados acadêmicos reais, abertura de requerimentos ou envio de documentos.

## Roteiro de demonstração

1. **Financeiro:** Assistente → Financeiro → pagamento ainda em aberto → Não, ainda preciso de ajuda → acessos oficiais.
2. **Acadêmico:** Notas e frequência → nota diferente da prova → comparar retificação/revisão → fonte histórica e ressalva de vigência.
3. **Pesquisa:** digitar “checkpoint” → escolher uma pergunta sugerida.
4. **Programas:** ProUni → inscrição ou pré-seleção → orientação → feedback e encaminhamento.
5. **Celular:** abrir a versão publicada com `?mode=kiosk#chat/fin-02` → escanear usando Wi-Fi ou dados móveis → confirmar a mesma orientação em modo pessoal.
6. **Campus:** consultar os serviços e o estado de preparação do mapa, sem localizações inventadas.
7. **Inatividade:** deixar o painel parado → observar o aviso → continuar ou aguardar a limpeza.

## Colaboração pelo GitHub

Repositório do grupo: https://github.com/lucas-dll/Guia-do-Aluno-Prototipo-

```bash
git clone https://github.com/lucas-dll/Guia-do-Aluno-Prototipo-.git
cd Guia-do-Aluno-Prototipo-
npm install
npm run dev
```

Cada integrante deve usar uma branch e um pull request para suas alterações. Não versionar `.env.local`, credenciais, `node_modules`, caches ou `dist`. A cópia local de Lucas é independente: mudanças no GitHub não são baixadas automaticamente.
