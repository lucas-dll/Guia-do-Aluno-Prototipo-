import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {OfficialLink} from './Shared.jsx';
import {ChatMarkdown} from './ChatMarkdown.jsx';
import {AssistantStart, AssistantWelcome} from './AssistantHome.jsx';
import './ai-chat.css';

const MAX_MESSAGE = 900;
const HISTORY_LIMIT = 6;
const HISTORY_ANSWER_LIMIT = 2200;
const errors = {
  rate_limit:'O serviço atingiu o limite de consultas. Aguarde um pouco e tente novamente ou use as orientações guiadas.',
  personal_data:'Remova dados pessoais da mensagem e tente enviar novamente.',
  invalid_request:'Confira a pergunta e tente enviá-la novamente.',
  timeout:'A resposta demorou mais do que o esperado. Você pode tentar novamente.',
  unavailable:'O serviço de IA está indisponível no momento. Você pode tentar novamente ou usar as orientações guiadas.',
};

function Answer({reply, navigate}) {
  return <article className="chat-message assistant-message">
    <span className="chat-speaker">Assistente CEUMA · {reply.kind === 'ai' ? 'IA' : 'Orientação do guia'}</span>
    <ChatMarkdown text={reply.answer}/>
    {!!(reply.sourceRefs?.length || reply.sourceIds?.length) && <div className="ai-sources">
      <strong>Fontes do guia</strong>
      {reply.sourceRefs?.length
        ? reply.sourceRefs.map(source => <OfficialLink key={source.id+'-'+source.url} source={source}/>)
        : reply.sourceIds.map(id => <OfficialLink key={id} id={id}/>)}
    </div>}
    {!!reply.shortcuts?.length && <div className="chat-options">
      {reply.shortcuts.map(shortcut => <button key={shortcut.path} type="button" onClick={() => navigate(shortcut.path)}>{shortcut.title}</button>)}
    </div>}
  </article>;
}

export default function AiChat({visible, onGuided, navigate, onNavigate}) {
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState([]);
  const [pending, setPending] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const request = useRef(null);
  const scroll = useRef(null);
  const newest = useRef(null);
  const draftInput = useRef(null);
  const requestedFocus = useRef(false);
  const active = Boolean(turns.length || pending);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  useLayoutEffect(() => {
    if (visible && active && requestedFocus.current) {
      requestedFocus.current = false;
      scroll.current?.focus({preventScroll:true});
    }
    if (!visible || !newest.current || !scroll.current) return;
    const relativeTop = newest.current.getBoundingClientRect().top - scroll.current.getBoundingClientRect().top;
    scroll.current.scrollTop += relativeTop - 12;
  }, [turns, pending, error, visible, active]);

  async function send(message) {
    if (!message || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setPending(message);
    setError(null);
    const history = turns.slice(-HISTORY_LIMIT / 2).flatMap(turn => [
      {role:'user', content:turn.message},
      {role:'assistant', content:turn.reply.answer.slice(0,HISTORY_ANSWER_LIMIT)},
    ]);
    const timeout = window.setTimeout(() => controller.abort(), 55_000);

    try {
      const response = await fetch('/api/chat',{
        method:'POST',
        headers:{'content-type':'application/json'},
        signal:controller.signal,
        body:JSON.stringify({message,history,continuation:turns.at(-1)?.reply.continuation}),
      });
      const reply = await response.json().catch(() => null);
      if (request.current !== controller) return;
      if (!response.ok || !reply?.answer) {
        const fallback = response.status === 429 ? 'rate_limit' : response.status === 504 ? 'timeout' : 'unavailable';
        setError(reply?.error && Object.hasOwn(errors,reply.error) ? reply.error : fallback);
        return;
      }
      setTurns(current => [...current,{message,reply}]);
      setPending('');
    } catch {
      if (request.current === controller) setError(controller.signal.aborted ? 'timeout' : 'unavailable');
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function submit(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || request.current) return;
    setDraft('');
    void send(message);
  }

  return <div className="ai-chat rc-ai" data-active={active} hidden={!visible}>
    {!active && <AssistantWelcome/>}
    <div className="chat-scroll rc-transcript" ref={scroll} aria-label="Conversa com IA" role="region" tabIndex={0} hidden={!active}>
      {turns.map((turn,index) => <div className="chat-entry" key={index} ref={!pending && index === turns.length-1 ? newest : null}>
        <p className="chat-message user-message ai-user-text">{turn.message}</p>
        <Answer reply={turn.reply} navigate={navigate}/>
      </div>)}
      {pending && <div className="chat-entry" ref={newest}>
        <p className="chat-message user-message ai-user-text">{pending}</p>
        {busy && <p className="chat-message assistant-message ai-processing" aria-hidden="true">
          Preparando a resposta<span>…</span>
        </p>}
        {error && <div className="chat-message assistant-message">
          <p>{errors[error]}</p>
          <div className="button-row">
            {error === 'personal_data' || error === 'invalid_request'
              ? <button type="button" onClick={() => {setDraft(pending);draftInput.current?.focus();}}>Editar pergunta</button>
              : <button type="button" onClick={() => void send(pending)}>Tentar novamente</button>}
            <button type="button" onClick={onGuided}>Ver orientações guiadas</button>
          </div>
        </div>}
      </div>}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {busy ? 'Preparando a resposta.' : error ? errors[error] : turns.at(-1)?.reply.answer}
      </p>
    </div>
    <form className="ai-composer" onSubmit={submit}>
      <div className="ai-composer-row">
        <textarea ref={draftInput} aria-label="Sua dúvida" aria-describedby="ai-chat-privacy" rows={2} value={draft} maxLength={MAX_MESSAGE}
          placeholder="Digite sua dúvida sobre o CEUMA..." onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form.requestSubmit();
            }
          }}/>
        <button type="submit" aria-label="Enviar pergunta" disabled={busy || !draft.trim()}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 2 8.5 15.5M22 2l-6 20-4-9-10-3z"/>
          </svg>
        </button>
      </div>
      <p id="ai-chat-privacy">Assistente acadêmico com IA. Sua pergunta e o contexto pertinente podem ser enviados ao provedor de IA. Evite dados pessoais.</p>
    </form>
    {!active && <AssistantStart onNavigate={onNavigate} send={message=>{
      if (request.current) return;
      requestedFocus.current = true;
      setDraft('');
      void send(message);
    }}/>}
  </div>;
}
