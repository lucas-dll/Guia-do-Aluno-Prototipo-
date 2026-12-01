import React, { useContext, useEffect, useRef } from 'react';
import { GuideContext, ContextualQRCode, OfficialLink, ResolutionFeedback, Sources } from './components/Shared.jsx';
import { programs, programSituations } from './data/programs.js';
import './guide-pages.css';

function GuideDisclosure({title, expanded, onToggle, children}) {
  const summary = useRef(null);
  useEffect(() => {
    if (expanded) summary.current?.scrollIntoView?.({block:'nearest', behavior:'instant'});
  }, [expanded]);
  return (
    <details className="guide-question" open={expanded} onTransitionEnd={event=>{
      // Closing a question higher in the list can move the newly opened summary above the viewport.
      if (expanded && event.target === event.currentTarget && event.propertyName === 'grid-template-rows' &&
          document.activeElement === summary.current && summary.current.getBoundingClientRect().top < 0) {
        summary.current.scrollIntoView({block:'nearest', behavior:'instant'});
      }
    }}>
      <summary ref={summary} onClick={event=>{event.preventDefault();onToggle();}}>
        <span>{title}</span><span className="guide-chevron" aria-hidden="true"/>
      </summary>
      <div className="guide-reveal" inert={!expanded}>
        <div className="guide-answer">{children}</div>
      </div>
    </details>
  );
}

// Mantém os rótulos e o conteúdo do AVA baseados nas capturas do grupo.
function Question({id, title, children}) {
  const {route, navigate} = useContext(GuideContext);
  const path = `ava/${id}`;
  const expanded = route.page === 'ava' && route.section === id;
  return <GuideDisclosure title={title} expanded={expanded} onToggle={()=>navigate(expanded?'ava':path)}>
    {children}<ContextualQRCode path={path}/>
  </GuideDisclosure>;
}

function Topic({ title, children }) {
  return <section className="guide-topic"><h2>{title}</h2><div className="guide-list">{children}</div></section>;
}

export function AvaPage() {
  return (
    <div className="guide-content">
      <p className="guide-intro">O AVA é a Sala de Aula Virtual do CEUMA, onde você encontra disciplinas, acompanha atividades e prazos, envia tarefas e consulta as notas disponíveis. Selecione um assunto para começar.</p>

      <Topic title="Acesso e disciplinas">
        <Question id="acesso" title="Onde acesso o AVA do CEUMA?">
          <p>Acesse a Sala de Aula Virtual pelo endereço <strong>ead.ceuma.br</strong>.</p>
          <OfficialLink id="ava"/>
          <p className="guide-note">No painel público, continue no seu celular pelo QR Code desta orientação antes de entrar na sua conta.</p>
        </Question>
        <Question id="disciplinas" title="Onde encontro minhas disciplinas?">
          <p>Depois de entrar no AVA, procure <strong>Meus cursos</strong> e escolha uma disciplina. Para consultar atividades, abra <strong>Painel</strong>.</p>
        </Question>
      </Topic>

      <Topic title="Atividades e entregas">
        <Question id="atividades-prazos" title="Onde vejo as atividades e os prazos?">
          <ol>
            <li>Abra <strong>Painel</strong> e procure a <strong>Linha do tempo</strong>.</li>
            <li>Selecione o título da tarefa para ler as instruções. Você também pode usar <strong>Buscar por tipo de atividade ou nome</strong> ou <strong>Mostrar mais atividades</strong>.</li>
            <li>Na tarefa, procure <strong>Vencimento</strong> para conferir o dia e a hora da entrega.</li>
          </ol>
          <p><strong>Aberto</strong> indica quando a atividade ficou disponível. A seção <strong>Status de envio</strong> também mostra o <strong>Tempo restante</strong>. Confira o horário de cada tarefa.</p>
        </Question>
        <Question id="entregar" title="Como entrego uma atividade?">
          <ol>
            <li>Abra a tarefa e leia o que foi pedido.</li>
            <li>Selecione <strong>Adicionar envio</strong> e siga as instruções da própria atividade para inserir o trabalho.</li>
            <li>Depois, confira <strong>Status de envio</strong> na página da tarefa.</li>
          </ol>
        </Question>
        <Question id="confirmacao" title="Como sei se minha entrega deu certo?">
          <p>Em <strong>Status de envio</strong>, a mensagem <strong>Enviado para avaliação</strong> confirma que o AVA registrou sua entrega, mesmo que o campo <strong>Status da avaliação</strong> ainda mostre <strong>Não há notas</strong>.</p>
          <p>Se aparecer <strong>Nenhum envio foi feito ainda</strong>, ainda não há entrega registrada.</p>
        </Question>
      </Topic>

      <Topic title="Notas e suporte">
        <Question id="notas" title="Onde consulto minhas notas?">
          <p>Abra o menu com as iniciais do seu nome e selecione <strong>Notas</strong>. A tela <strong>Cursos que estou cursando</strong> lista os cursos e a coluna <strong>Nota</strong>.</p>
          <p>Outro caminho disponível é <strong>Perfil → Relatórios → Visão geral das notas</strong>.</p>
        </Question>
        <Question id="suporte" title="O que faço se o AVA não abrir?">
          <p>Confira sua conexão e tente abrir a Sala de Aula Virtual novamente. Se o erro continuar, registre a mensagem e o horário, especialmente se houver uma entrega próxima.</p>
          <p>Se você ainda conseguir navegar no AVA, o rodapé da página de notas oferece <strong>Contate o suporte do site</strong>.</p>
        </Question>
      </Topic>
    </div>
  );
}

export function ProgramsPage() {
  const {route,navigate} = useContext(GuideContext);
  const selected=route.section || '';
  const program=programs[selected];
  return <div className="guide-content">
    <fieldset className="program-selector"><legend>Sobre qual programa você tem dúvida?</legend><div className="program-options">
      {Object.entries(programs).map(([id,item])=><label key={id} className={selected===id?'program-option selected':'program-option'}><input type="radio" name="program" value={id} checked={selected===id} onChange={()=>navigate(`fies-prouni/${id}`)}/><span><strong>{item.name}</strong> — {item.description}</span></label>)}
    </div></fieldset>
    {program && <div key={selected}><p className="program-current" role="status">Programa selecionado: <strong>{program.name}</strong>. Você pode trocar a opção acima.</p>
      <Topic title={`Orientações sobre ${program.name}`}>
        {programSituations(selected).map(item=>{
          const expanded=route.detail===item.id;
          const path=`fies-prouni/${selected}/${item.id}`;
          return <GuideDisclosure key={item.id} title={item.title} expanded={expanded} onToggle={()=>navigate(expanded?`fies-prouni/${selected}`:path)}>
            <p>{item.summary}</p><h3>Próximas etapas</h3><ol>{item.steps.map(step=><li key={step}>{step}</li>)}</ol><p>{item.caution}</p>
            <OfficialLink id={item.action}/><Sources ids={item.sourceIds}/><ContextualQRCode path={path}/>
            <ResolutionFeedback id={`${selected}-${item.id}`} category={selected} onNew={()=>navigate(`fies-prouni/${selected}`)}/>
          </GuideDisclosure>;
        })}
      </Topic>
    </div>}
  </div>;
}
