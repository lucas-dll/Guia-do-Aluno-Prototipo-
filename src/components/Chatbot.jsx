import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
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

function Answer({item, onChoose, onNew}) {
  const {kiosk} = useContext(GuideContext);
  const details = <><p>{item.description}</p>{!!item.documents.length && <><h4>Documentos a conferir</h4><ul>{item.documents.map(t=><li key={t}>{t}</li>)}</ul></>}<h4>Cuidados</h4><ul>{item.cautions.map(t=><li key={t}>{t}</li>)}</ul>{item.sector && <p>Setor: {item.sector}</p>}<Sources ids={item.sourceIds}/></>;
  return <article className="chat-answer"><h3 tabIndex={-1}>{item.title}</h3><p>{item.summary}</p><h4>Próximos passos</h4><ol>{item.steps.map(t=><li key={t}>{t}</li>)}</ol>
    {kiosk ? <details><summary>Ver detalhes e fontes</summary>{details}</details> : details}
    <OfficialLink id={item.actionLinkId}/><ContextualQRCode path={`chat/${item.id}`}/>
    <ResolutionFeedback id={item.id} category={item.categoryId} fallback={item.fallbackLinkId} onNew={onNew}>
      {!!item.relatedQuestionIds.length && <><h4>Perguntas relacionadas</h4><div className="chat-options">{item.relatedQuestionIds.map(id=>{const related=questions.find(q=>q.id===id);return <button key={id} onClick={()=>onChoose(id)}>{related.question}</button>;})}</div></>}
    </ResolutionFeedback>
  </article>;
}
export default function Chatbot({route, navigate}) {
  const [open,setOpen] = useState(route.page==='chat');
  const [history,setHistory] = useState([]);
  const [category,setCategory] = useState('');
  const [query,setQuery] = useState('');
  const [notice,setNotice] = useState('');
  const [viewportSize,setViewportSize] = useState(null);
  const [reading,setReading] = useState(null);
  const launcher = useRef(null), title=useRef(null), search=useRef(null);
  const scroll = useRef(null), discoveryTitle = useRef(null), previousStep = useRef(null);
  const {kiosk} = useContext(GuideContext);
  const choose = id => {
    previousStep.current = {category, query};
    if (route.section === id && route.page === 'chat') {
      setCategory('');
      setQuery('');
      setReading({index:history.lastIndexOf(id)});
      return;
    }
    navigate(`chat/${id}`);
  };
  useEffect(()=>{
    if(route.page==='chat') {
      setOpen(true);
      if(route.section) {
        const index = history.lastIndexOf(route.section);
        if(index<0) setHistory([...history,route.section]);
        setReading({index:index<0?history.length:index});
        setNotice(questions.find(q=>q.id===route.section).summary);
        setCategory('');setQuery('');
      }
    }
  },[route.path]);
  const close = () => {setOpen(false); launcher.current?.focus({preventScroll:true});};
  const restart = () => {previousStep.current=null;setHistory([]);setCategory('');setQuery('');setReading({top:true});setNotice('Atendimento reiniciado. Escolha uma categoria.'); if(route.page==='chat')navigate('chat');};
  const another = () => {setCategory('');setQuery('');setReading({discovery:true});setNotice('Escolha uma categoria ou pesquise outra dúvida.');};
  const goBack = () => {
    setCategory(previousStep.current?.category || '');
    setQuery(previousStep.current?.query || '');
    setReading({discovery:true});
  };
  useEffect(()=>{
    if(!open)return;
    if(!scroll.current?.contains(document.activeElement)) title.current?.focus({preventScroll:true});
    const escape = e=>{if(e.key==='Escape'){e.preventDefault();close();}};
    document.addEventListener('keydown',escape);
    return ()=>document.removeEventListener('keydown',escape);
  },[open]);
  useLayoutEffect(()=>{
    const container = scroll.current;
    if (!open || !reading || !container) return;
    if (reading.top) {
      container.scrollTop = 0;
      title.current?.focus({preventScroll:true});
    } else {
      const heading = reading.discovery
        ? (query ? search.current : discoveryTitle.current)
        : container.querySelectorAll('.chat-answer h3')[reading.index];
      if (heading) {
        heading.focus({preventScroll:true});
        container.scrollTop += heading.getBoundingClientRect().top - container.getBoundingClientRect().top - 12;
      }
    }
    setReading(null);
  },[reading,open,query]);
  useEffect(()=>{
    const viewport=window.visualViewport;
    if(!viewport) return;
    const resize = () => setViewportSize({height:viewport.height, bottom:Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)});
    resize();viewport.addEventListener('resize',resize);viewport.addEventListener('scroll',resize);window.addEventListener('resize',resize);
    return ()=>{viewport.removeEventListener('resize',resize);viewport.removeEventListener('scroll',resize);window.removeEventListener('resize',resize);};
  },[]);
  const results=searchQuestions(query);
  const visible=category?questions.filter(q=>q.categoryId===category):[];
  return <>
    <button ref={launcher} className="chat-launcher" aria-label="Abrir Assistente CEUMA" aria-expanded={open} aria-controls="assistant" onClick={()=>setOpen(true)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 4h16v12H9l-5 4V4Z" fill="none" stroke="currentColor" strokeWidth="2"/></svg><span>Precisa de ajuda?</span></button>
    <section inert={!open} aria-hidden={!open} id="assistant" className="chat-window" role="dialog" aria-labelledby="assistant-title" data-open={open} style={viewportSize?{'--chat-viewport-height':`${viewportSize.height}px`,'--chat-viewport-bottom':`${viewportSize.bottom}px`}:undefined}>
      <header className="chat-header"><div><h2 id="assistant-title" tabIndex={-1} ref={title}>Assistente CEUMA</h2><p>Guia do Aluno · Grupo M16</p></div><div className="chat-controls"><button aria-label="Minimizar assistente" onClick={close}>−</button><button aria-label="Fechar assistente" onClick={close}>×</button></div></header>
      <div className="chat-toolbar">{history.length>0 && <button onClick={goBack}>Voltar à etapa anterior</button>}<button onClick={restart}>Reiniciar atendimento</button></div>
      <div className="chat-scroll" ref={scroll}>
        <p className="chat-message">Olá! Sou o assistente virtual do Guia do Aluno CEUMA. Posso ajudar você com orientações acadêmicas, financeiras e administrativas. Em qual área você precisa de ajuda?</p>
        {history.map((id,index)=>{const item=questions.find(q=>q.id===id);return <div className="chat-entry" key={`${index}-${id}`}><p className="chat-message user-message">{item.question}</p><Answer item={item} onChoose={choose} onNew={another}/></div>;})}
        <p className="sr-only" aria-live="polite" aria-atomic="true">{notice}</p>
        <div className={`chat-discovery${kiosk?' category-first':''}`}>
          <div className="chat-search"><label htmlFor="chat-search">Pesquisar orientações</label><div className="chat-search-field"><ChatIcon name="search"/><input id="chat-search" ref={search} value={query} maxLength={120} onChange={e=>setQuery(e.target.value)} placeholder="Pesquise sua dúvida..." autoComplete="off"/></div><p className="guide-note">Use palavras-chave. Não informe dados pessoais.</p>
            {query.trim() && <div className="chat-options" aria-label="Resultados da pesquisa"><p role="status">{results.questions.length+results.shortcuts.length ? 'Escolha uma das orientações encontradas:' : 'Nenhum resultado encontrado. Tente outras palavras ou escolha uma categoria.'}</p>{results.shortcuts.map(s=><button key={s.path} onClick={()=>{navigate(s.path);close();}}>{s.title}</button>)}{results.questions.map(q=><button key={q.id} onClick={()=>choose(q.id)}>{q.question}</button>)}</div>}
          </div>
          <div className="chat-categories"><h3 tabIndex={-1} ref={discoveryTitle}>{category?categories.find(c=>c.id===category).name:'Escolha uma área'}</h3><div className="chat-options" key={category}>
            {category ? <><button onClick={()=>{setCategory('');setReading({discovery:true});}}>Voltar às categorias</button>{visible.map(q=><button key={q.id} onClick={()=>choose(q.id)}>{q.question}</button>)}</> : categories.map(c=><button key={c.id} className="chat-category-button" onClick={()=>{setCategory(c.id);setQuery('');setReading({discovery:true});}}><ChatIcon name={c.id}/>{c.name}</button>)}
          </div></div>
        </div>
      </div>
    </section>
  </>;
}
