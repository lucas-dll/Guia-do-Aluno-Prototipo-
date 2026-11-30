import { useEffect, useRef, useState } from 'react';
export const kioskConfig = {
  idleSeconds: Math.max(20, Number(import.meta.env.VITE_KIOSK_IDLE_SECONDS) || 120),
  warningSeconds: 15,
};
export function useKioskMode(onReset) {
  const kiosk = new URLSearchParams(window.location.search).get('mode') === 'kiosk';
  const [remaining, setRemaining] = useState(null);
  const last = useRef(Date.now());
  const reset = useRef(onReset); reset.current = onReset;
  const continueSession = () => { last.current = Date.now(); setRemaining(null); };
  useEffect(() => {
    if (!kiosk) return;
    let pointerHeld = false;
    const activity = () => { last.current = Date.now(); setRemaining(null); };
    const down = () => { pointerHeld = true; activity(); };
    const up = () => { pointerHeld = false; activity(); };
    const events = ['keydown','input','pointermove','wheel','scroll'];
    events.forEach(e => window.addEventListener(e,activity,{capture:true,passive:true}));
    window.addEventListener('pointerdown',down); window.addEventListener('pointerup',up); window.addEventListener('pointercancel',up);
    const interval = window.setInterval(() => {
      if (pointerHeld) { last.current = Date.now(); return; }
      const seconds = Math.ceil(kioskConfig.idleSeconds - (Date.now()-last.current)/1000);
      if (seconds <= 0) { last.current = Date.now(); setRemaining(null); reset.current(); }
      else setRemaining(seconds <= kioskConfig.warningSeconds ? seconds : null);
    }, 500);
    return () => { window.clearInterval(interval); events.forEach(e=>window.removeEventListener(e,activity,true)); window.removeEventListener('pointerdown',down); window.removeEventListener('pointerup',up); window.removeEventListener('pointercancel',up); };
  },[kiosk]);
  return {kiosk, remaining, continueSession};
}
