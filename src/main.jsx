import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './v2.css';
import { AvaPage, ProgramsPage } from './GuidePages.jsx';
import CampusPage from './components/CampusPage.jsx';
import Chatbot from './components/Chatbot.jsx';
import HomePage from './components/HomePage.jsx';
import { GuideContext } from './components/Shared.jsx';
import { pages, parseRoute } from './utils/routes.js';
import { useKioskMode } from './hooks/useKioskMode.js';

function readLocation() {
  const hash = window.location.hash;
  const route = parseRoute(hash);
  const background = route.page === 'chat' ? window.history.state?.guideBackground : null;
  return { hash, route, pageRoute: route.page === 'chat' ? parseRoute(background ?? '') : route };
}

function Session({kiosk}) {
  const [{route, pageRoute}, setLocation] = useState(readLocation);
  const [metrics,setMetrics]=useState(false);
  const testMode = new URLSearchParams(window.location.search).get('mode') === 'test';
  const heading=useRef(null);
  const tabContent = useRef(null);
  const tabAnimation = useRef(null);
  const previousPage = useRef(null);
  const assistant = useRef(null);
  const page=pages.find(p=>p.id===pageRoute.page);
  const navigate = path => {
    const hash = path ? `#${path}` : '';
    if (window.location.hash === hash) return;
    const state = parseRoute(hash).page === 'chat' ? {guideBackground: pageRoute.path} : null;
    const {pathname, search} = window.location;
    window.history.pushState(state, '', `${pathname}${search}${hash}`);
    setLocation(readLocation());
  };
  const followGuideLink = event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(event.currentTarget.hash.slice(1));
  };
  useEffect(()=>{
    const changed = () => {
      const next = readLocation();
      setLocation(current => current.hash === next.hash && current.pageRoute.path === next.pageRoute.path ? current : next);
    };
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    window.addEventListener('hashchange',changed);
    window.addEventListener('popstate',changed);
    return ()=>{
      window.history.scrollRestoration = restoration;
      window.removeEventListener('hashchange',changed);
      window.removeEventListener('popstate',changed);
    };
  },[]);
  useEffect(()=>{
    if(route.redirect){window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}#${route.path}`);setLocation(readLocation());}
  },[route.path,route.redirect]);
  useLayoutEffect(()=>{
    document.title=page?`${page.title} | Guia CEUMA`:'Guia do Aluno CEUMA';
    if (previousPage.current !== null && previousPage.current !== pageRoute.page) {
      window.scrollTo({top:0, left:0, behavior:'instant'});
      if (route.page !== 'chat') heading.current?.focus({preventScroll:true});
      tabAnimation.current?.cancel();
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        tabAnimation.current = tabContent.current?.animate?.(
          [{opacity:0.72, transform:'translateY(8px)'}, {opacity:1, transform:'translateY(0)'}],
          {duration:220, easing:'cubic-bezier(.2,.7,.25,1)'},
        );
      }
    }
    previousPage.current = pageRoute.page;
  },[pageRoute.page,page,route.page]);
  return <GuideContext.Provider value={{kiosk,metrics,route:pageRoute,navigate}}><div className={`app${kiosk?' kiosk':''}${pageRoute.page==='home'?' app-home':''}`}>
    <a className="skip-link" href="#conteudo" onClick={e=>{e.preventDefault();heading.current?.focus();}}>Pular para o conteúdo</a>
    <header className="topbar"><nav aria-label="Navegação principal">{pages.map(p=><a key={p.id} href={`#${p.id}`} onClick={followGuideLink} aria-current={pageRoute.page===p.id?'page':undefined}>{p.title}</a>)}</nav></header>
    {kiosk && <div className="kiosk-label">Painel público · continue serviços pessoais no seu celular</div>}
    {page ? <main id="conteudo" className="inner-page guide-page" ref={tabContent}><h1 ref={heading} tabIndex={-1}>{page.title}</h1>
      {pageRoute.page==='ava' && <AvaPage/>}{pageRoute.page==='fies-prouni' && <ProgramsPage/>}{pageRoute.page==='campus' && <CampusPage route={pageRoute} navigate={navigate}/>}
      <a className="back-link" href="#" onClick={followGuideLink}>Voltar ao início</a>
    </main> : pageRoute.page==='invalid' ? <main className="inner-page" id="conteudo"><h1 ref={heading} tabIndex={-1}>Orientação não encontrada</h1><p>Esse endereço não corresponde a um conteúdo do guia. Escolha uma aba ou volte ao início.</p><a className="back-link" href="#" onClick={followGuideLink}>Voltar ao início</a></main> :
    <HomePage heading={heading} kiosk={kiosk} onNavigate={followGuideLink} onOpenAssistant={trigger=>assistant.current.openFromHome(trigger)}/>}
    <footer><span>Guia do Aluno CEUMA · Grupo M16</span><span>Protótipo acadêmico desenvolvido pelo Grupo M16. Não constitui um canal oficial de atendimento da Universidade CEUMA.</span></footer>
    {testMode && <details className="metrics-settings"><summary>Feedback dos testes acadêmicos</summary><label><input type="checkbox" checked={metrics} onChange={e=>setMetrics(e.target.checked)}/> Registrar feedback anônimo somente neste dispositivo</label><p>Opcional. Registra apenas pergunta, categoria, modo, resposta sim/não e horário. Não guarda pesquisa ou conversa e não envia dados a servidores.</p><p>Os registros não comprovam conclusão de procedimentos nem redução de filas.</p><button onClick={()=>{try{localStorage.removeItem('ceuma-feedback-v2');setMetrics(false);}catch{setMetrics(false);}}}>Apagar registros locais</button></details>}
    <Chatbot ref={assistant} route={route} navigate={navigate}/>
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
