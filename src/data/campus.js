export const campusMap = { validated:false, image:null, alt:'Planta validada do Campus Renascença', destinations:[
  {id:'biblioteca',name:'Biblioteca',position:null,instructions:[],validated:false},
  {id:'central',name:'Central de Atendimento',position:null,instructions:[],validated:false},
] };
export const campusServices = [
  {title:'Infraestrutura acadêmica',items:[{name:'Salas e espaços acadêmicos',description:'A relação de espaços e as condições de uso do Campus Renascença ainda serão validadas pelo grupo.',pending:true}]},
  {title:'Espaços de estudo e biblioteca',items:[{name:'Biblioteca',description:'A página de acessos rápidos do CEUMA oferece acesso à biblioteca. Consulte as orientações institucionais; horários, empréstimos e espaços da unidade ainda precisam de confirmação.',linkId:'library',destinationId:'biblioteca'}]},
  {title:'Convivência e comodidades',items:[{name:'Espaços de convivência',description:'Os espaços e serviços disponíveis nesta unidade ainda serão confirmados. Não há horários ou localizações validados.',pending:true}]},
  {title:'Serviços ao estudante',items:[{name:'Atendimento ao estudante',description:'Os acessos rápidos oferecem Área do Aluno, Boleto, Rematrícula e Agendamento. Consulte a disponibilidade de cada serviço no canal oficial.',linkId:'quick',destinationId:'central'}]},
];
