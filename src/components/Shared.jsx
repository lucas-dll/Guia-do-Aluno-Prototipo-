import React, { createContext, useContext, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { guideUrl } from '../utils/guideUrls.js';
import { officialLinks } from '../data/officialLinks.js';
import { saveFeedback } from '../utils/feedback.js';
export const GuideContext = createContext({kiosk:false, metrics:false});
export function ContextualQRCode({path='', always=false, className='', fallback, destination}) {
  const {kiosk} = useContext(GuideContext);
  const url = destination ?? guideUrl(path, import.meta.env.VITE_GUIA_URL, window.location.href);
  if (!always && !kiosk) return null;
  return <div className={`context-qr ${className}`}>{url ? <><QRCodeSVG value={url} size={184} level="M" marginSize={4} title="Continuar esta orientação no celular"/>{!always && <p>Escaneie para continuar {path ? 'esta orientação' : 'o guia'} no seu celular.</p>}{!kiosk && <a href={url}>Abrir link do guia</a>}</> : <p role="status">{fallback || 'QR Code pendente: configure o endereço público ou de rede do guia em VITE_GUIA_URL.'}</p>}</div>;
}
export function OfficialLink({id, source, children, primary=false}) {
  const {kiosk} = useContext(GuideContext);
  const link = source ?? officialLinks[id];
  if (!link) return null;
  if (!link.url) return <p className="guide-note">{children || link.label}</p>;
  if (kiosk) return <p className="guide-note">{children || link.label}: continue pelo QR Code desta orientação para acessar o serviço no seu dispositivo.</p>;
  return <a className={`guide-action${primary?' primary-action':''}`} href={link.url} target="_blank" rel="noopener noreferrer">{children || link.label} <span className="sr-only">(abre em outra aba)</span></a>;
}
export function Sources({ids}) {
  return <details className="source-notes"><summary>Fontes e limites desta orientação</summary>{ids.map(id=>{const s=officialLinks[id];return <div key={id}><OfficialLink id={id}/><p>{s.note} Conferência: 30/11/2026.</p></div>;})}</details>;
}
export function ResolutionFeedback({id, category, fallback='quick', children, onNew}) {
  const [answer,setAnswer] = useState(null);
  const [saved,setSaved] = useState(false);
  const {kiosk,metrics} = useContext(GuideContext);
  const reply = value => {
    setAnswer(value);
    try { setSaved(saveFeedback(window.localStorage,{id,category,mode:kiosk?'kiosk':'pessoal',resolved:value},metrics)); } catch { setSaved(false); }
  };
  return <section className="resolution" aria-label="Avaliação da orientação">
    {answer===null ? <><p><strong>Essa orientação conseguiu esclarecer sua dúvida?</strong></p><div className="button-row"><button onClick={()=>reply(true)}>Sim, esclareceu.</button><button onClick={()=>reply(false)}>Não, ainda preciso de ajuda.</button></div></> : <div role="status"><p>{answer ? 'Obrigado pelo retorno! Esclarecer a dúvida não significa que o procedimento foi concluído.' : 'Vamos buscar o próximo passo. O guia apenas orienta; a análise individual acontece no serviço oficial.'}</p>{metrics && <p className="guide-note">{saved ? 'Feedback anônimo registrado somente neste dispositivo.' : 'Não foi possível salvar o feedback neste dispositivo.'}</p>}</div>}
    {answer!==null && <div className="resolution-actions">
      {answer===false && <OfficialLink id={fallback} primary>Consultar atendimento nos acessos oficiais</OfficialLink>}
      {onNew && <button onClick={onNew}>Iniciar outra consulta</button>}
    </div>}
    {answer===false && children}
  </section>;
}
export function ShareGuide({destination} = {}) {
  const [status,setStatus] = useState('');
  const [manual,setManual] = useState(false);
  const url = destination ?? guideUrl('',import.meta.env.VITE_GUIA_URL,window.location.href);
  async function share() {
    if (!url) {setStatus('Configure uma URL pública ou de rede para compartilhar.');return;}
    try {
      if (navigator.share) {await navigator.share({title:'Guia do Aluno CEUMA',url});setStatus('Compartilhamento concluído.');}
      else if (navigator.clipboard?.writeText) {await navigator.clipboard.writeText(url);setStatus('Link copiado.');}
      else {setManual(true);setStatus('Selecione e copie o link abaixo.');}
    } catch(error) {if(error.name!=='AbortError'){setManual(true);setStatus('Selecione e copie o link abaixo.');}}
  }
  return <div><button onClick={share}>Compartilhar guia</button><p role="status">{status}</p>{manual && <label>Link do guia<input readOnly value={url || ''} onFocus={e=>e.target.select()}/></label>}</div>;
}
