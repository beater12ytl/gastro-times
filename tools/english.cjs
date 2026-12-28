'use strict';
// Use the same translation overlays as js/i18n.js. Never mutate the Russian source.
const assert=require('node:assert/strict');
function englishGuide(guide,places,editorial,photos,dict){
  const overlay=(values,table,key)=>values.map(v=>{
    assert(table[v[key]],'Missing translation for '+v[key]);
    return {...v,...table[v[key]]};
  });
  const kinds={'Блюдо':'Dish','Интерьер':'Interior','Фасад':'Exterior','Заведение':'Venue'};
  return {
    guide:{...guide,cities:overlay(guide.cities,dict.cities,'key'),categories:dict.categories,
      occasions:dict.occasions,categoryIntro:dict.categoryIntro,selections:overlay(guide.selections,dict.selections,'id')},
    places:overlay(places,dict.places,'id'),
    editorial:{...editorial,routes:overlay(editorial.routes,dict.routes,'id')},
    photos:Object.fromEntries(Object.entries(photos).map(([k,arr])=>[k,arr.map(p=>({...p,kind:kinds[p.kind]||'Venue'}))]))
  };
}
module.exports={englishGuide};
