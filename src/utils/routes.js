import { questions } from '../data/knowledge.js';
export const pages = [
  {id:'ava', title:'AVA (Ambiente Virtual de Aprendizagem)'},
  {id:'fies-prouni', title:'FIES e ProUni'},
  {id:'campus', title:'O que tem no campus?'},
];
export const avaIds = ['acesso','disciplinas','atividades-prazos','entregar','confirmacao','notas','suporte'];
export const situations = ['inscricao','pre-selecionado','manutencao'];
export function parseRoute(hash = '') {
  const path = hash.replace(/^#\/?/, '').replace(/\/$/, '');
  if (!path) return {page:'home', path:''};
  if (path === 'mapa') return {page:'campus', path:'campus/mapa', redirect:true};
  const [page, section, detail, ...extra] = path.split('/');
  let valid = !extra.length;
  if (page === 'ava') valid &&= !detail && (!section || avaIds.includes(section));
  else if (page === 'chat') valid &&= !detail && (!section || questions.some(q => q.id === section));
  else if (page === 'fies-prouni') valid &&= (!section && !detail) || (['fies','prouni'].includes(section) && (!detail || situations.includes(detail)));
  else if (page === 'campus') valid &&= (!section && !detail) || (section === 'mapa' && (!detail || ['biblioteca','central'].includes(detail)));
  else valid = false;
  return valid ? {page, section, detail, path} : {page:'invalid', path:''};
}
