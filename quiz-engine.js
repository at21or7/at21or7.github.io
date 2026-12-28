(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QuizEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES={
 recommended:{label:'間違いやすい問題',count:50,pool:100,pass:47,minutes:0,groupCount:0},
 motorcycle:{label:'二輪車問題',count:50,pool:50,pass:47,minutes:0,groupCount:0},
 signs_markings:{label:'標識・標示問題',count:50,pool:150,pass:47,minutes:0,groupCount:0},
 hazard_prediction:{label:'危険予測イラスト問題',count:75,pool:25,pass:null,minutes:0,groupCount:25},
 karimen:{label:'仮免模擬試験',count:50,pool:300,pass:45,minutes:30,groupCount:0},
 honmen:{label:'本免模擬試験',count:105,pool:700,pass:90,minutes:50,groupCount:5}
};
function shuffle(a,rng=Math.random){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.min(i,Math.floor(rng()*(i+1)));[b[i],b[j]]=[b[j],b[i]]}return b}
function pool(d,t){
 if(t==='karimen')return d.karimen;
 if(t==='hazard_prediction')return d.hazard;
 if(t==='recommended')return d.honmen.slice(0,100);
 if(t==='motorcycle')return d.honmen.slice(100,150);
 if(t==='signs_markings')return Array.isArray(d.signsPool)?d.signsPool:d.honmen.slice(150,200).concat(d.signsAdded||[]);
 if(t==='honmen')return d.honmen;
 throw Error('不明な出題モード');
}
function sampleWithAvoid(items,n,pairs,rng=Math.random,seenIds=null){
 if(items.length<n)throw Error('利用できる問題数が足りません。');
 const neighbor=new Map();for(const [a,b] of pairs){if(!neighbor.has(a))neighbor.set(a,new Set());if(!neighbor.has(b))neighbor.set(b,new Set());neighbor.get(a).add(b);neighbor.get(b).add(a);}
 for(let tries=0;tries<50;tries++){
  const out=[],banned=new Set(),shuffled=shuffle(items,rng);
  // 学習済みかどうかを問わず同一回の類似問題を避け、未回答を先に選ぶ。
  const prioritize=seenIds&&shuffled.some(q=>!seenIds.has(q.id));
  const ordered=prioritize?shuffled.filter(q=>!seenIds.has(q.id)).concat(shuffled.filter(q=>seenIds.has(q.id))):shuffled;
  for(const q of ordered){if(banned.has(q.id))continue;out.push(q);for(const x of neighbor.get(q.id)||[])banned.add(x);if(out.length===n)return prioritize?shuffle(out,rng):out;}
 }
 throw Error('類似問題の重複回避条件で抽選できませんでした。再度お試しください。');
}
function flatten(scenes){return scenes.flatMap((s,i)=>s.items.map((q,j)=>({...q,kind:'hazard',image:s.image,sceneId:s.id,sceneTitle:s.title,scenePrompt:s.prompt,sceneNumber:i+1,itemNumber:j+1})));}
function standard(q){return {...q,kind:'text'};}
function round(data,t,rng=Math.random,seenIds=null){
 const type=TYPES[t];if(!type)throw Error('不明な出題モード');
 if(t==='hazard_prediction')return flatten(shuffle(data.hazard,rng));
 let available=pool(data,t).filter(q=>q.enabled===true);
 if(t==='honmen'){
  const picked=sampleWithAvoid(available,90,data.avoidPairs,rng,seenIds).map(standard);
  return picked.concat(flatten(shuffle(data.hazard,rng).slice(0,5)));
 }
 if(available.length<50)throw Error('利用できる問題が50問未満です。画像・校内確認の状況をご確認ください。');
 // A complete category practice includes all its existing questions; avoid constraints apply to full mock and optional 100-question pool.
 let chosen;
 if(t==='signs_markings'){
  // 同じ画像を用いる別問題は同一回に出題しない。
  const groups=new Map(),pairs=[...data.avoidPairs];
  for(const q of available){
   if(!q.image)continue;
   if(!groups.has(q.image))groups.set(q.image,[]);
   const siblings=groups.get(q.image);
   for(const id of siblings)pairs.push([id,q.id]);
   siblings.push(q.id);
  }
  chosen=sampleWithAvoid(available,50,pairs,rng);
 }else{
  chosen=t==='karimen'?sampleWithAvoid(available,50,[],rng,seenIds):t==='recommended'?sampleWithAvoid(available,50,data.avoidPairs,rng):shuffle(available,rng).slice(0,50);
 }
 return chosen.map(standard);
}
function evaluate(items,answers){
 const read=id=>answers instanceof Map?answers.get(id):answers[id];
 let textPoints=0,textCount=0,answered=0,correctItems=0;const sceneGroups=new Map(),wrong=[],wrongText=[],wrongScenes=[];
 for(const q of items){
  const v=read(q.id),ok=v===q.a;if(typeof v==='boolean')answered++;if(ok)correctItems++;else wrong.push(q);
  if(q.kind==='hazard'){if(!sceneGroups.has(q.sceneId))sceneGroups.set(q.sceneId,[]);sceneGroups.get(q.sceneId).push({q,ok});}
  else{textCount++;if(ok)textPoints++;else wrongText.push(q);}
 }
 let scenePoints=0,sceneCorrect=0;
 for(const [id,entries] of sceneGroups){
  // Partial scenes are not allowed to earn points.
  if(entries.length===3&&entries.every(x=>x.ok)){scenePoints+=2;sceneCorrect++;}else wrongScenes.push(id);
 }
 return {score:textPoints+scenePoints,max:textCount+sceneGroups.size*2,textPoints,textCount,scenePoints,sceneCount:sceneGroups.size,sceneCorrect,answered,correctItems,wrong,wrongText,wrongScenes};
}
function retryItems(items,grade,rng=Math.random){
 const text=shuffle(items.filter(q=>q.kind!=='hazard'&&grade.wrongText.some(w=>w.id===q.id)),rng);
 const sceneIds=shuffle(grade.wrongScenes,rng);
 // Keep all three subquestions contiguous and complete.
 const h=sceneIds.flatMap((id,i)=>items.filter(q=>q.sceneId===id).sort((a,b)=>a.itemNumber-b.itemNumber).map(q=>({...q,sceneNumber:i+1})));
 return text.concat(h);
}
function validateData(d){
 const ids=new Set();const assert=(v,m)=>{if(!v)throw Error(m)};
 assert(d.honmen.length===700,'本免問題数が700問ではありません');assert(d.karimen.length===300,'仮免問題数が300問ではありません');assert(d.hazard.length===25,'危険予測が25場面ではありません');
 const signs=d.signsAdded||[];assert(Array.isArray(signs),'標識・標示の追加データが不正です');
 const all=d.honmen.concat(d.karimen,d.hazard.flatMap(s=>s.items),signs);for(const q of all){assert(typeof q.id==='string'&&!ids.has(q.id),'問題番号に重複があります');ids.add(q.id);assert(typeof q.a==='boolean'&&q.q&&q.e,'問題データに不備があります')}
 for(const s of d.hazard)assert(s.items.length===3&&s.image&&s.prompt,'危険予測のデータに不備があります');
 assert(d.honmen.every(q=>!(q.assetId&&!q.image&&q.enabled)), '画像未登録の問題が有効になっています');
 assert(signs.every(q=>q.enabled===false||(q.enabled===true&&typeof q.image==='string'&&q.image.length>0)), '標識・標示の追加問題に画像がありません');
 if(d.signsPool!==undefined){
  assert(Array.isArray(d.signsPool),'専用標識問題データが不正です');
  const signIds=new Set();
  for(const q of d.signsPool){assert(typeof q.id==='string'&&!signIds.has(q.id),'標識問題番号に重複があります');signIds.add(q.id);assert(typeof q.a==='boolean'&&typeof q.q==='string'&&q.q.trim()&&typeof q.e==='string'&&q.e.trim()&&typeof q.enabled==='boolean','標識問題データに不備があります');assert(!q.enabled||(typeof q.image==='string'&&q.image.length>0),'出題する標識問題に画像がありません')}
 }
 return true;
}
return {TYPES,shuffle,pool,round,evaluate,retryItems,validateData,sampleWithAvoid};
});
