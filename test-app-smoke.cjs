// DOMの最小スタブによるアプリ操作と保存連携のスモークテスト（実ブラウザではない）
const assert=require('node:assert/strict');
class N{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.className='';this.handlers={};this.classList={add:(...a)=>this.className+=' '+a.join(' '),toggle:()=>{}};this.isConnected=true;}
 set textContent(t){this._text=String(t);this.children=[];}get textContent(){return (this._text||'')+this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
 append(...xs){this.children.push(...xs);for(const x of xs)if(x instanceof N)x.parent=this;}replaceChildren(...xs){this.children=[];this._text='';this.append(...xs);}
 remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(){} addEventListener(k,fn){this.handlers[k]=fn;}click(){assert(!this.disabled);this.handlers.click?.();}
 set src(v){this._src=v;this.onload?.();}get src(){return this._src;}
}
const app=new N('main'),body=new N('body'),head=new N('head'),home=new N('button');app.id='app';home.id='home-link';body.append(app,home);
function find(n,f){if(f(n))return n;for(const c of n.children||[]){if(typeof c!=='string'){const v=find(c,f);if(v)return v;}}}
global.window=global;global.document={body,head,createElement:t=>new N(t),createTextNode:t=>String(t),getElementById:id=>find(body,n=>n.id===id),querySelector:s=>find(body,n=>n.className?.split(' ').includes(s.slice(1)))};
global.scrollTo=()=>{};global.confirm=()=>true;global.alert=m=>{throw Error(m)};const storage=new Map();global.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
global.QuizEngine=require('./quiz-engine.js');global.StudyHistory=require('./study-history.js');global.WeakReview=require('./weak-review.js');require('./data.js');require('./sign-questions.js');
const H=StudyHistory,q=QUIZ_DATA.karimen.find(q=>q.id==='K040');localStorage.setItem(H.KEY,JSON.stringify({version:1,records:[{id:'old-test',date:1,type:'karimen',mode:'test',score:0,max:1,total:1,answered:1,correct:0,timedOut:false,imageError:false,passLine:1,wrong:[[q.id,true,H.questionHash(q)]]}]}));
require('./app.js');
const action=v=>find(body,n=>n.dataset?.action===v);const button=t=>find(body,n=>n.tag==='button'&&n.textContent===t);
assert.match(action('weak-review').textContent,/未克服の問題 1問/);
for(let i=0;i<3;i++){action('weak-review').click();button('苦手問題を復習する（最大30問）').click();find(body,n=>n.dataset?.answer==='false').click();assert.match(app.textContent,/正解！/);action('finish').click();assert.match(app.textContent,i===2?/克服 1問/:/未克服 1問/);action('menu').click();}
assert.match(action('weak-review').textContent,/すべての苦手問題を克服/);assert.equal(H.read().records.length,1);
console.log('app DOM-stub integration passed');
