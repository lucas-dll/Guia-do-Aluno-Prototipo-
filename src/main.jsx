import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './v2.css';
import { AvaPage, ProgramsPage } from './GuidePages.jsx';
import CampusPage from './components/CampusPage.jsx';
import Chatbot from './components/Chatbot.jsx';
import { GuideContext, ContextualQRCode, ShareGuide } from './components/Shared.jsx';
import { pages, parseRoute } from './utils/routes.js';
import { useKioskMode } from './hooks/useKioskMode.js';

function readLocation() {
  const route = parseRoute(window.location.hash);
  const background = route.page === 'chat' ? window.history.state?.guideBackground : null;
  return { route, pageRoute: route.page === 'chat' ? parseRoute(background ?? '') : route };
}

function Session({kiosk}) {
  const [{route, pageRoute}, setLocation] = useState(readLocation);
  const [metrics,setMetrics]=useState(false);
  const testMode = new URLSearchParams(window.location.search).get('mode') === 'test';
  const heading=useRef(null);
  const page=pages.find(p=>p.id===pageRoute.page);
  const navigate = path => {
    if (parseRoute(path).page !== 'chat') {
      window.location.hash = path;
      return;
    }
    if (route.path === path) return;
    // Keep the contextual URL without triggering native fragment scrolling.
    window.history.pushState({guideBackground: pageRoute.path}, '', `#${path}`);
    setLocation(readLocation());
  };
  useEffect(()=>{
    const changed=()=>setLocation(readLocation());
    window.addEventListener('hashchange',changed);
    window.addEventListener('popstate',changed);
    return ()=>{
      window.removeEventListener('hashchange',changed);
      window.removeEventListener('popstate',changed);
    };
  },[]);
  useEffect(()=>{
    if(route.redirect){window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}#${route.path}`);setLocation(readLocation());}
  },[route.path,route.redirect]);
  useEffect(()=>{
    document.title=page?`${page.title} | Guia CEUMA`:'Guia do Aluno CEUMA';
    if(parseRoute(window.location.hash).page !== 'chat') heading.current?.focus({preventScroll:true});
  },[pageRoute.path,pageRoute.page,page]);
  return <GuideContext.Provider value={{kiosk,metrics,route:pageRoute,navigate}}><div className={`app${kiosk?' kiosk':''}`}>
    <a className="skip-link" href="#conteudo" onClick={e=>{e.preventDefault();heading.current?.focus();}}>Pular para o conteúdo</a>
    <header className="topbar"><nav aria-label="Navegação principal">{pages.map(p=><a key={p.id} href={`#${p.id}`} aria-current={pageRoute.page===p.id?'page':undefined}>{p.title}</a>)}</nav></header>
    {kiosk && <div className="kiosk-label">Painel público · continue serviços pessoais no seu celular</div>}
    {page ? <main id="conteudo" className="inner-page guide-page"><h1 ref={heading} tabIndex={-1}>{page.title}</h1>
      {pageRoute.page==='ava' && <AvaPage/>}{pageRoute.page==='fies-prouni' && <ProgramsPage/>}{pageRoute.page==='campus' && <CampusPage route={pageRoute} navigate={navigate}/>}
      <a className="back-link" href="#">Voltar ao início</a>
    </main> : route.page==='invalid' ? <main className="inner-page" id="conteudo"><h1 ref={heading} tabIndex={-1}>Orientação não encontrada</h1><p>Esse endereço não corresponde a um conteúdo do guia. Escolha uma aba ou volte ao início.</p><a className="back-link" href="#">Voltar ao início</a></main> :
    <main id="conteudo" className="home"><div className="identity"><img src={`${import.meta.env.BASE_URL}Logo-Ceuma.png`} alt="Universidade CEUMA" width={140}/><h1 ref={heading} tabIndex={-1}>Guia do Aluno</h1></div>
      <section className="home-pocket pocket" aria-labelledby="pocket-title"><h2 id="pocket-title">Guia no seu bolso!</h2><ContextualQRCode always/></section>
      {!kiosk && <section className="mobile-welcome"><h2>Bem-vindo!</h2><p>Bem-vindo ao Guia do Aluno CEUMA. Encontre orientações acadêmicas, conheça o campus e esclareça suas dúvidas em um só lugar.</p><div className="home-shortcuts">{pages.map(p=><a key={p.id} href={`#${p.id}`}>{p.title}</a>)}</div><ShareGuide/></section>}
      <p className="home-help">Use as abas ou abra o Assistente CEUMA para buscar uma orientação.</p>
    </main>}
    <footer><span>Guia do Aluno CEUMA · Grupo M16</span><span>Protótipo acadêmico desenvolvido pelo Grupo M16. Não constitui um canal oficial de atendimento da Universidade CEUMA.</span></footer>
    {testMode && <details className="metrics-settings"><summary>Feedback dos testes acadêmicos</summary><label><input type="checkbox" checked={metrics} onChange={e=>setMetrics(e.target.checked)}/> Registrar feedback anônimo somente neste dispositivo</label><p>Opcional. Registra apenas pergunta, categoria, modo, resposta sim/não e horário. Não guarda pesquisa ou conversa e não envia dados a servidores.</p><p>Os registros não comprovam conclusão de procedimentos nem redução de filas.</p><button onClick={()=>{try{localStorage.removeItem('ceuma-feedback-v2');setMetrics(false);}catch{setMetrics(false);}}}>Apagar registros locais</button></details>}
    <Chatbot route={route} navigate={navigate}/>
  </div></GuideContext.Provider>;
}
function App() {
  const [session,setSession]=useState(0);
  const {kiosk,remaining,continueSession}=useKioskMode(()=>{
    window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}`);
    setSession(n=>n+1);window.scrollTo(0,0);
  });
  const warningButton=useRef(null);
  const previousFocus=useRef(null);
  const warning=remaining!==null;
  useEffect(()=>{
    if(warning){previousFocus.current=document.activeElement;warningButton.current?.focus();}
    else if(previousFocus.current?.isConnected){previousFocus.current.focus();previousFocus.current=null;}
  },[warning]);
  return <><div inert={warning?true:undefined}><Session key={session} kiosk={kiosk}/></div>{warning && <div className="idle-overlay"><section role="alertdialog" aria-modal="true" aria-labelledby="idle-title"><h2 id="idle-title">Ainda está por aqui?</h2><p>Este atendimento será limpo em {remaining} segundos por inatividade.</p><button ref={warningButton} onClick={continueSession}>Continuar atendimento</button></section></div>}</>;
}
createRoot(document.getElementById('root')).render(<App/>);
