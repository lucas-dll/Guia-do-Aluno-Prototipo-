import { questions, categories } from '../data/knowledge.js';
export const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const shortcuts = [
  {title:'Orientações do AVA',path:'ava',terms:['ava','ambiente virtual','sala virtual']},
  {title:'Orientações do FIES',path:'fies-prouni/fies',terms:['fies']},
  {title:'Orientações do ProUni',path:'fies-prouni/prouni',terms:['prouni','pro uni']},
  {title:'Campus e mapa',path:'campus/mapa',terms:['mapa','campus','biblioteca','infraestrutura']},
];
export function searchQuestions(value) {
  const query = normalize(value);
  if (!query) return {questions:[],shortcuts:[]};
  const tokens = query.split(' ').filter(t=>t.length>2 && !['minha','meu','como','uma','para','que','nao','com','por','onde','esta'].includes(t));
  const ranked = questions.map(item => {
    const title = normalize(item.question);
    const keys = item.keywords.map(normalize);
    const category = normalize(categories.find(c=>c.id===item.categoryId).name);
    let score = keys.includes(query) ? 100 : 0;
    if (title.includes(query)) score += 35;
    if (category.includes(query)) score += 15;
    const matches = tokens.filter(t => `${title} ${keys.join(' ')} ${category}`.split(' ').some(w=>w.startsWith(t)));
    if (tokens.length && matches.length === tokens.length) score += 20 + matches.length * 3;
    else if (tokens.length > 1 && matches.length/tokens.length >= .6) score += matches.length;
    return {item,score};
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score || a.item.id.localeCompare(b.item.id));
  return {questions:ranked.slice(0,8).map(r=>r.item),shortcuts:shortcuts.filter(s=>s.terms.some(t=>query.includes(t)))};
}
