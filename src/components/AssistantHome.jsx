import React, {useEffect, useRef, useState} from 'react';
import {officialLinks} from '../data/officialLinks.js';
import {rcShareDestination} from '../utils/guideUrls.js';
import {ContextualQRCode, ShareGuide} from './Shared.jsx';
import './assistant-home.css';

const icons = {
  menu:'M4 6h16M4 12h16M4 18h16',
  new:'M12 5v14M5 12h14',
  chat:'M4 5h16v12H9l-5 4z M8 9h8M8 13h5',
  ava:'M3 4h18v12H3z M12 16v4 M8 20h8',
  boleto:'M4 6h16v12H4zM8 9v6m3-6v6m3-6v6m3-6v6',
  doc:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  enrollment:'M7 4v4m10-4v4M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z M9 14l2 2 4-4',
  campus:'M4 21V9h7v12 M11 21V3h9v18 M2 21h20 M7 12v2 M7 17v1 M15 7h2 M15 11h2 M15 15h2',
  portal:'M4 5h16v14H4z M4 9h16 M9 14h6m-2-2 2 2-2 2',
  guide:'M4 4h6l2 2 2-2h6v15h-6l-2 2-2-2H4zM12 6v15',
  arrow:'M8 5l7 7-7 7',
  external:'M14 4h6v6m0-6-8 8M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
};

function Icon({name,size=20}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]}/></svg>;
}

const shortcuts = [
  {title:'Abrir AVA',id:'ava',url:officialLinks.avaEnvironments.url},
  {title:'Portal do Aluno',id:'portal',url:officialLinks.portal.url},
  {title:'Conhecer o campus',id:'campus',path:'campus'},
];
const suggestions = [
  {text:'Onde encontro as atividades no AVA?',icon:'ava'},
  {text:'Como tiro a segunda via do boleto?',icon:'boleto'},
  {text:'Como peço uma declaração de matrícula?',icon:'doc'},
  {text:'Como faço minha rematrícula?',icon:'enrollment'},
];

function QuickLinks({onNavigate,onSelect}) {
  return shortcuts.map(({title,id,path,url})=><a key={id} className="rc-quick-link" href={url ?? '#'+path}
    target={url ? '_blank' : undefined} rel={url ? 'noopener noreferrer' : undefined}
    onClick={event=>{if (path) onNavigate(event);onSelect?.();}}>
    <Icon name={id}/><span>{title}{url && <span className="sr-only"> (abre em outra aba)</span>}</span><Icon name={url?'external':'arrow'} size={14}/>
  </a>);
}

function shareDestination() {
  const deployment = import.meta.env.CEUMA_DEPLOYMENT;
  return rcShareDestination(import.meta.env.VITE_GUIA_URL,window.location.href,
    deployment.environment === 'preview',deployment,import.meta.env.BASE_URL);
}

export function AssistantHeader({onNavigate,onNew}) {
  const [menu,setMenu] = useState(false);
  const trigger = useRef(null);
  const region = useRef(null);
  useEffect(()=>{
    if (!menu) return;
    function outside(event) {
      if (!region.current?.contains(event.target)) setMenu(false);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenu(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape,true);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('keydown',escape,true);
    };
  },[menu]);
  const close = () => setMenu(false);
  const {url} = shareDestination();

  return <header className="rc-header">
    <div className="rc-header-inner">
      <div className="rc-brand"><span className="rc-brand-mark"><Icon name="chat" size={19}/></span><span className="rc-brand-desktop">Guia do Aluno</span><span className="rc-brand-mobile">Assistente CEUMA</span></div>
      <div className="rc-menu-wrap" ref={region}>
        <button ref={trigger} type="button" className="rc-header-button rc-menu-button" aria-label="Menu" aria-expanded={menu}
          aria-controls="rc-menu" onClick={()=>setMenu(open=>!open)}><Icon name="menu"/><span>Menu</span></button>
        <nav id="rc-menu" className="rc-menu" aria-label="Navegação complementar" hidden={!menu}>
          <QuickLinks onNavigate={onNavigate} onSelect={close}/>
          <a className="rc-quick-link" href="#chat" onClick={event=>{onNavigate(event);close();}}><Icon name="guide"/><span>Orientações guiadas</span><Icon name="arrow" size={14}/></a>
          {url && <div className="rc-menu-share"><ShareGuide destination={url}/></div>}
        </nav>
      </div>
      <button type="button" className="rc-header-button rc-new-button" aria-label="Nova conversa" onClick={()=>{close();onNew();}}>
        <Icon name="new"/><span>Nova conversa</span>
      </button>
    </div>
  </header>;
}

export function AssistantWelcome() {
  return <section className="rc-welcome" aria-labelledby="rc-welcome-title">
    <img src={import.meta.env.BASE_URL + 'Logo-Ceuma.png'} alt="Universidade CEUMA" width="150" height="148"/>
    <p className="rc-welcome-label">Assistente CEUMA</p>
    <h1 id="rc-welcome-title">Como posso ajudar você hoje?</h1>
    <p className="rc-welcome-subtitle">Sua vida acadêmica, mais simples.</p>
  </section>;
}

export function GuideFooter({className}) {
  return <footer className={className}><span>Guia do Aluno CEUMA · Grupo M16</span>
    <span>Protótipo acadêmico do Grupo M16. Não constitui um canal oficial de atendimento da Universidade CEUMA.</span></footer>;
}

export function AssistantStart({send,onNavigate}) {
  const {url,notice} = shareDestination();
  return <div className="rc-start-actions">
    <ul className="rc-suggestions" aria-label="Perguntas sugeridas">
      {suggestions.map(({text,icon})=><li key={text}><button type="button" onClick={()=>send(text)}>
        <span className="rc-suggestion-icon"><Icon name={icon}/></span><span>{text}</span><Icon name="arrow" size={15}/>
      </button></li>)}
    </ul>
    <section className="rc-quick" aria-labelledby="rc-quick-title">
      <h2 id="rc-quick-title">Acessos rápidos</h2>
      <div className="rc-quick-grid"><QuickLinks onNavigate={onNavigate}/></div>
    </section>
    <section className="rc-pocket" aria-labelledby="rc-pocket-title">
      {url && <ContextualQRCode always destination={url} className="rc-pocket-code"/>}
      <div className="rc-pocket-text">
        <h2 id="rc-pocket-title">Guia no seu bolso!</h2>
        <p>Continue utilizando pelo celular.</p>
        {notice && <p className="rc-qr-note">{notice}</p>}
        {url ? <div className="rc-pocket-links">
          <ShareGuide destination={url}/>
          <a href={url}>Abrir link do Guia</a>
        </div> : !notice && <p className="rc-qr-note">Configure um endereço acessível pelo celular para gerar o QR.</p>}
      </div>
    </section>
    <GuideFooter className="rc-mobile-footer"/>
  </div>;
}
