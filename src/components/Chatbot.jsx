import React, { useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import AiChat from './AiChat.jsx';
import { categories, questions } from '../data/knowledge.js';
import { searchQuestions } from '../utils/searchQuestions.js';
import { ContextualQRCode, GuideContext, OfficialLink, ResolutionFeedback, Sources } from './Shared.jsx';

const iconPaths = {
  fin: 'M3 6h18v12H3z M3 10h18 M7 14h3',
  not: 'M5 3h14v18H5z M8 12l2 2 5-5',
  mat: 'M3 9l9-5 9 5-9 5z M6 11v5l6 4 6-4v-5',
  doc: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  coo: 'M8 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M2 20v-3a6 6 0 0 1 12 0v3 M17 4a3 3 0 0 1 0 6 M22 20v-3a6 6 0 0 0-5-6',
  out: 'M21 11a9 9 0 1 0-9 9h9l-2-4 M9 9a3 3 0 1 1 4 3c-1 1-1 1-1 2 M12 17h.01',
  search: 'M10 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12 M15 15l5 5',
};

function ChatIcon({name}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]}/></svg>;
}

function Answer({item, active, onChoose, onNew}) {
  const {kiosk} = useContext(GuideContext);
  const details = <><p>{item.description}</p>{!!item.documents.length && <><h4>Documentos a conferir</h4><ul>{item.documents.map(t=><li key={t}>{t}</li>)}</ul></>}<h4>Cuidados</h4><ul>{item.cautions.map(t=><li key={t}>{t}</li>)}</ul>{item.sector && <p>Setor: {item.sector}</p>}<Sources ids={item.sourceIds}/></>;
  return <article className="chat-answer assistant-message" aria-label="Resposta do Assistente CEUMA"><ChatSpeaker/><p>{item.summary}</p><h4>Próximos passos</h4><ol>{item.steps.map(t=><li key={t}>{t}</li>)}</ol>
    {kiosk ? <details><summary>Ver detalhes e fontes</summary>{details}</details> : details}
    <OfficialLink id={item.actionLinkId}/><ContextualQRCode path={`chat/${item.id}`}/>
    <div hidden={!active}><ResolutionFeedback id={item.id} category={item.categoryId} fallback={item.fallbackLinkId} onNew={onNew}>
      {!!item.relatedQuestionIds.length && <><h4>Perguntas relacionadas</h4><div className="chat-options">{item.relatedQuestionIds.map(id=>{const related=questions.find(q=>q.id===id);return <button key={id} onClick={()=>onChoose(id)}>{related.question}</button>;})}</div></>}
    </ResolutionFeedback></div>
  </article>;
}
function ChatSpeaker() {
  return <span className="chat-speaker">Assistente CEUMA</span>;
}

function CategoryPrompt({name}) {
  return <div className="chat-message assistant-message">
    <ChatSpeaker/>
    <p>Escolha uma pergunta sobre {name.toLocaleLowerCase('pt-BR')}.</p>
  </div>;
}

const discovery = {kind:'discovery'};

export default function Chatbot({route, navigate, ref}) {
  const [mode, setMode] = useState(route.page === 'chat' ? 'guided' : 'ai');
  const [aiSession, setAiSession] = useState(0);
  const [open, setOpen] = useState(route.page === 'chat');
  const [turns, setTurns] = useState([]);
  const [step, setStep] = useState(discovery);
  const [query, setQuery] = useState('');
  const [viewportSize, setViewportSize] = useState(null);
  const launcher = useRef(null);
  const opener = useRef(null);
  const title = useRef(null);
  const scroll = useRef(null);
  const activeMessage = useRef(null);
  const {kiosk} = useContext(GuideContext);
  const ai = !kiosk && mode === 'ai';

  function showAnswer(id, origin) {
    const previous = origin ?? discovery;
    setTurns(current => current.some(turn => turn.id === id) ? current : [...current, {
      id, origin:previous,
    }]);
    setStep({kind:'answer', id, origin:previous});
  }

  function choose(id) {
    const origin = step.kind === 'answer' ? step.origin : {...step, query};
    showAnswer(id, origin);
    navigate(`chat/${id}`);
  }

  useLayoutEffect(() => {
    if (route.page !== 'chat') return;
    setOpen(true);
    setMode('guided');
    if (!route.section) {
      setStep(discovery);
      return;
    }
    if (step.kind === 'answer' && step.id === route.section) return;
    const turn = turns.find(turn => turn.id === route.section);
    showAnswer(route.section, turn?.origin);
  }, [route.path]);

  function startDiscovery(trigger) {
    if (trigger) {
      opener.current = trigger;
      setOpen(true);
    }
    setQuery('');
    setStep({...discovery});
  }

  useImperativeHandle(ref, () => ({openFromHome:startDiscovery}));

  function close() {
    setOpen(false);
    const target = opener.current?.isConnected ? opener.current : launcher.current;
    target?.focus({preventScroll:true});
  }

  function restart() {
    setAiSession(current => current + 1);
    setTurns([]);
    startDiscovery();
    if (route.page === 'chat') navigate('chat');
  }

  function goBack() {
    const previous = step.kind === 'answer' ? step.origin : discovery;
    setQuery(previous.query ?? '');
    setStep({...previous});
  }

  useEffect(() => {
    if (!open) return;
    if (!scroll.current?.contains(document.activeElement)) title.current?.focus({preventScroll:true});
    const escape = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);

  useLayoutEffect(() => {
    if (ai || !scroll.current || !open) return;
    const container = scroll.current;
    const message = activeMessage.current;
    let offset = 0;
    for (let anchor = message; anchor && anchor !== container; anchor = anchor.offsetParent) {
      offset += anchor.offsetTop;
    }
    container.scrollTop = Math.max(0, offset - 12);
    (message ?? title.current)?.focus({preventScroll:true});
  }, [step, ai]);

  useEffect(()=>{
    const viewport=window.visualViewport;
    if(!viewport) return;
    const resize = () => setViewportSize({height:viewport.height, bottom:Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)});
    resize();viewport.addEventListener('resize',resize);viewport.addEventListener('scroll',resize);window.addEventListener('resize',resize);
    return ()=>{viewport.removeEventListener('resize',resize);viewport.removeEventListener('scroll',resize);window.removeEventListener('resize',resize);};
  },[]);
  const results = step.kind === 'discovery' ? searchQuestions(query) : null;
  const selectedCategory = step.kind === 'category' ? categories.find(category => category.id === step.categoryId) : null;
  const activeAnswer = step.kind === 'answer' ? questions.find(question => question.id === step.id) : null;
  return <>
    <button ref={launcher} className="chat-launcher" aria-label="Abrir Assistente CEUMA" aria-expanded={open} aria-controls="assistant" onClick={event=>{opener.current=event.currentTarget;setOpen(true);}}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 4h16v12H9l-5 4V4Z" fill="none" stroke="currentColor" strokeWidth="2"/></svg><span>Precisa de ajuda?</span></button>
    <section inert={!open} aria-hidden={!open} id="assistant" className="chat-window" role="dialog" aria-labelledby="assistant-title" data-open={open} style={viewportSize?{'--chat-viewport-height':`${viewportSize.height}px`,'--chat-viewport-bottom':`${viewportSize.bottom}px`}:undefined}>
      <header className="chat-header"><div><h2 id="assistant-title" tabIndex={-1} ref={title}>Assistente CEUMA</h2><p>Guia do Aluno · Grupo M16</p></div><div className="chat-controls"><button aria-label="Minimizar assistente" onClick={close}>−</button><button aria-label="Fechar assistente" onClick={close}>×</button></div></header>
      <div className="chat-toolbar">
        {!ai && step.kind !== 'discovery' && <button onClick={goBack}>Voltar à etapa anterior</button>}
        <button onClick={restart}>Reiniciar atendimento</button>
        {!kiosk && <button onClick={() => setMode(ai ? 'guided' : 'ai')}>{ai ? 'Orientações guiadas' : 'Conversar com IA'}</button>}
      </div>
      {!kiosk && <AiChat key={aiSession} visible={open && ai} onGuided={() => setMode('guided')}
        navigate={path => {navigate(path);close();}}/>}
      <div className="chat-scroll" ref={scroll} hidden={ai}>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{activeAnswer?.summary}</p>
        <div className="chat-message assistant-message">
          <ChatSpeaker/>
          <p>Olá! Sou o assistente virtual do Guia do Aluno CEUMA. Posso ajudar você com orientações acadêmicas, financeiras e administrativas. Em qual área você precisa de ajuda?</p>
        </div>
        {step.kind === 'discovery' && <div className={`chat-discovery${kiosk ? ' category-first' : ''}`}>
          <div className="chat-search">
            <label htmlFor="chat-search">Pesquisar orientações</label>
            <div className="chat-search-field">
              <ChatIcon name="search"/>
              <input id="chat-search" value={query} maxLength={120} onChange={event => setQuery(event.target.value)} placeholder="Pesquise sua dúvida..." autoComplete="off"/>
            </div>
            <p className="guide-note">Use palavras-chave. Não informe dados pessoais.</p>
            {query.trim() && <div className="chat-options" aria-label="Resultados da pesquisa">
              <p role="status">{results.questions.length + results.shortcuts.length ? 'Escolha uma das orientações encontradas:' : 'Nenhum resultado encontrado. Tente outras palavras ou escolha uma categoria.'}</p>
              {results.shortcuts.map(shortcut => <button key={shortcut.path} onClick={() => {navigate(shortcut.path);close();}}>{shortcut.title}</button>)}
              {results.questions.map(question => <button key={question.id} onClick={() => choose(question.id)}>{question.question}</button>)}
            </div>}
          </div>
          <div className="chat-categories">
            <h3>Escolha uma área</h3>
            <div className="chat-options">
              {categories.map(category => <button key={category.id} className="chat-category-button" onClick={() => setStep({kind:'category', categoryId:category.id})}>
                <ChatIcon name={category.id}/>{category.name}
              </button>)}
            </div>
          </div>
        </div>}
        <div className="chat-history" hidden={step.kind === 'discovery'}>
        {turns.map(turn => {
          const item = questions.find(question => question.id === turn.id);
          const active = step.kind === 'answer' && step.id === turn.id;
          const category = categories.find(item => item.id === turn.origin.categoryId);
          return <div className="chat-entry" key={turn.id}>
            {category && <><p className="chat-message user-message">{category.name}</p><CategoryPrompt name={category.name}/></>}
            <p className="chat-message user-message" ref={active ? activeMessage : null} tabIndex={active ? -1 : undefined}>{item.question}</p>
            <Answer item={item} active={active} onChoose={choose} onNew={() => startDiscovery()}/>
          </div>;
        })}
        </div>
        {selectedCategory && <div className="chat-entry chat-category-step">
          <p className="chat-message user-message" ref={activeMessage} tabIndex={-1}>{selectedCategory.name}</p>
          <CategoryPrompt name={selectedCategory.name}/>
          <div className="chat-options">
            {questions.filter(question => question.categoryId === selectedCategory.id)
              .map(question => <button key={question.id} onClick={() => choose(question.id)}>{question.question}</button>)}
          </div>
        </div>}
      </div>
    </section>
  </>;
}
