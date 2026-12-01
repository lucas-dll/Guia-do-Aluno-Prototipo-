import React from 'react';
import { ContextualQRCode, ShareGuide } from './Shared.jsx';
import './home-page.css';

const shortcuts = [
  {
    id: 'ava',
    title: 'Acessar e utilizar o AVA',
    description: 'Encontre atividades, consulte prazos, envie trabalhos e acompanhe suas notas.',
    icon: 'M3 4h18v12H3z M12 16v4 M8 20h8',
  },
  {
    id: 'fies-prouni',
    title: 'FIES e ProUni',
    description: 'Consulte orientações sobre inscrições, bolsas e financiamentos estudantis.',
    icon: 'm2 9 10-5 10 5-10 5z M6 11v5c3 3 9 3 12 0v-5 M22 9v6',
  },
  {
    id: 'campus',
    title: 'Conhecer o campus',
    description: 'Conheça os espaços e serviços disponíveis na universidade.',
    icon: 'M4 21V9h7v12 M11 21V3h9v18 M2 21h20 M7 12v2 M7 17v1 M15 7h2 M15 11h2 M15 15h2',
  },
  {
    id: 'assistant',
    title: 'Esclarecer outras dúvidas',
    description: 'Encontre orientações sobre financeiro, matrícula, notas, documentos e outros assuntos.',
    icon: 'M3 4h16v11H9l-6 4z M8 8h6 M8 11h8 M21 8v14l-5-4h-4',
  },
];

function ShortcutContent({shortcut}) {
  return <>
    <span className="home-card-icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={shortcut.icon}/>
      </svg>
    </span>
    <span className="home-card-copy">
      <strong>{shortcut.title}</strong>
      <span>{shortcut.description}</span>
    </span>
    <svg className="home-card-arrow" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="m6 3 5 5-5 5"/>
    </svg>
  </>;
}

export default function HomePage({heading, kiosk, onNavigate, onOpenAssistant}) {
  return <main id="conteudo" className="home">
    <div className="home-identity">
      <img src={`${import.meta.env.BASE_URL}Logo-Ceuma.png`} alt="Universidade CEUMA" width="150" height="148"/>
      <span>Guia do Aluno</span>
    </div>

    <section className="home-intro" aria-labelledby="home-title">
      <h1 id="home-title" ref={heading} tabIndex={-1}>Como podemos ajudar você?</h1>
      <p>Escolha uma das opções abaixo para encontrar orientações sobre sua vida acadêmica.</p>
      <ul className="home-cards">
        {shortcuts.map(shortcut => (
          <li key={shortcut.id}>
            {shortcut.id === 'assistant'
              ? <button type="button" className="home-card home-card-assistant" aria-haspopup="dialog" aria-controls="assistant" onClick={event => onOpenAssistant(event.currentTarget)}>
                  <ShortcutContent shortcut={shortcut}/>
                </button>
              : <a className="home-card" href={`#${shortcut.id}`} onClick={onNavigate}><ShortcutContent shortcut={shortcut}/></a>}
          </li>
        ))}
      </ul>
    </section>

    <section className="home-pocket" aria-labelledby="pocket-title">
      <ContextualQRCode always className="home-pocket-qr" fallback="O QR Code está indisponível no momento."/>
      <div className="home-pocket-copy">
        <h2 id="pocket-title">Guia no seu bolso!</h2>
        <p className="home-pocket-instruction">Escaneie o QR Code e continue utilizando o guia no seu celular.</p>
        {!kiosk && <div className="home-share"><ShareGuide/></div>}
      </div>
    </section>
  </main>;
}
