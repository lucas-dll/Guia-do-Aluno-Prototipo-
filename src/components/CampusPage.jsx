import React, { useRef, useState } from 'react';
import { campusMap, campusServices } from '../data/campus.js';
import { ContextualQRCode, OfficialLink } from './Shared.jsx';
// As posições são percentuais (x/y de 0 a 100), sempre sobre uma planta validada.
export function CampusMap({destination, navigate, map=campusMap}) {
  const [zoom,setZoom]=useState(1);
  const scroller=useRef(null), drag=useRef(null);
  const destinations=map.destinations.filter(d=>d.validated && d.position);
  const selected=destinations.find(d=>d.id===destination);
  return <section className="guide-topic" id="campus-mapa"><h2>Mapa do campus</h2>
    {!map.validated || !map.image ? <><p>Estamos preparando o mapa interativo do campus. Em breve, você poderá localizar os principais espaços da universidade.</p>{destination && <p>A localização de {campusMap.destinations.find(d=>d.id===destination)?.name || 'este destino'} ainda não foi validada.</p>}</> : <>
      <label>Destino<select value={selected?.id || ''} onChange={e=>navigate(`campus/mapa${e.target.value?'/'+e.target.value:''}`)}><option value="">Selecione</option>{destinations.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <div className="button-row"><button onClick={()=>setZoom(z=>Math.max(1,z-.25))} disabled={zoom<=1}>Reduzir mapa</button><button onClick={()=>setZoom(z=>Math.min(3,z+.25))} disabled={zoom>=3}>Ampliar mapa</button></div>
      <div className="campus-map-scroll" tabIndex={0} aria-label="Mapa; use as setas para movimentar ou arraste com o mouse" ref={scroller}
        onPointerDown={e=>{if(e.pointerType!=='mouse')return;drag.current={x:e.clientX,y:e.clientY,left:scroller.current.scrollLeft,top:scroller.current.scrollTop};e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{if(drag.current){scroller.current.scrollLeft=drag.current.left+drag.current.x-e.clientX;scroller.current.scrollTop=drag.current.top+drag.current.y-e.clientY;}}}
        onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
        <div className="campus-map-image" style={{width:`${zoom*100}%`}}><img src={map.image} alt={map.alt} draggable="false"/>{destinations.map(d=><button className={d.id===selected?.id?'map-point selected':'map-point'} style={{left:`${d.position.x}%`,top:`${d.position.y}%`}} key={d.id} onClick={()=>navigate(`campus/mapa/${d.id}`)}>{d.name}</button>)}</div>
      </div>
      {selected && <><h3>{selected.name}</h3>{selected.instructions.length>0 && <><p>A partir do painel:</p><ol>{selected.instructions.map(t=><li key={t}>{t}</li>)}</ol></>}</>}
    </>}
    <ContextualQRCode path={`campus/mapa${destination?'/'+destination:''}`}/>
  </section>;
}
export default function CampusPage({route,navigate}) {
  return <div className="guide-content"><CampusMap destination={route.detail} navigate={navigate}/><h2 className="campus-services-title">Conheça os serviços do campus</h2>{campusServices.map(group=><section className="guide-topic" key={group.title}><h3>{group.title}</h3>{group.items.map(item=><div className="campus-service" key={item.name}><h4>{item.name}</h4><p>{item.description}</p>{item.pending && <span className="guide-note">Informação da unidade pendente de validação.</span>}{item.linkId && <OfficialLink id={item.linkId}/>} {campusMap.validated && campusMap.image && campusMap.destinations.some(d=>d.id===item.destinationId && d.validated && d.position) && <button onClick={()=>navigate(`campus/mapa/${item.destinationId}`)}>Localizar no mapa</button>}</div>)}</section>)}<ContextualQRCode path="campus"/></div>;
}
