const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const files=['data.js','sign-questions.js','quiz-engine.js','study-history.js','weak-review.js','honmen-progress.js','app.js'];
const root=path.resolve(__dirname,'..');
const source=files.map(f=>fs.readFileSync(path.join(root,f),'utf8'));
const key='murakami-ds:study-history:v1';
// Lightweight DOM double: exercises the real application event handlers and result rendering without a browser binary.
function run(mode){
 const all=[];
 class Node{
  constructor(tag,text=''){this.tag=tag;this.children=[];this.textContent=String(text);this.dataset={};this.style={};this.attrs={};this.className='';this.classList={toggle(){},add(){}};this.handlers={};this.isConnected=true;all.push(this);}
  append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;}}
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.textContent='';this.append(...nodes)}
  remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,v){this.handlers[k]=v}
  click(){if(!this.disabled)this.handlers.click?.()}
  set src(v){this._src=v;this.onload?.()}
  get src(){return this._src}
  get text(){return this.textContent+this.children.map(c=>c.text).join(' ')}
  find(f){if(f(this))return this;for(const child of this.children){const r=child.find(f);if(r)return r}}
  list(f){return [...(f(this)?[this]:[]),...this.children.flatMap(x=>x.list(f))]}
 }
 const body=new Node('body'),app=new Node('main'),head=new Node('head'),home=new Node('button');body.append(app,home);
 const doc={body,head,createElement:t=>new Node(t),createTextNode:t=>new Node('#text',t),getElementById:k=>k==='app'?app:k==='home-link'?home:null,querySelector:s=>body.find(x=>x.className===s.slice(1))};
 const memory=new Map();let later=false;
 if(mode==='corrupt')memory.set(key,'broken');
 const storage={getItem:k=>memory.has(k)?memory.get(k):null,setItem(k,v){if(mode==='silent')return;if(mode==='quota'||later)throw new DOMException('full','QuotaExceededError');memory.set(k,String(v));},removeItem:k=>memory.delete(k)};
 const sandbox={document:doc,DOMException,crypto:require('node:crypto').webcrypto,console,scrollTo(){},setInterval(){return 1},clearInterval(){},confirm:()=>true,alert:m=>{throw Error(m)}};
 Object.defineProperty(sandbox,'localStorage',{get(){if(mode==='blocked')throw new DOMException('blocked','SecurityError');return storage}});
 sandbox.window=sandbox;
 const ctx=vm.createContext(sandbox);for(const code of source)vm.runInContext(code,ctx);
 return {app,body,memory,fail:()=>later=true,home,clickType:t=>app.find(n=>n.dataset.quizType===t).click(),clickAction:a=>app.find(n=>n.dataset.action===a).click(),answer:()=>body.find(n=>n.dataset.answer==='true').click()};
}
for(const mode of ['normal','quota','blocked','silent','corrupt','late'])test('application home, 50 questions, scoring: '+mode,()=>{
 const e=run(mode);
 assert.ok(e.app.find(n=>n.dataset.action==='history'),e.app.text);
 assert.equal(!!e.app.find(n=>n.className==='storage-warning'),['quota','blocked','silent','corrupt'].includes(mode));
 e.clickType('motorcycle');e.clickAction('start-exam');
 if(mode==='late')e.fail();
 for(let i=0;i<50;i++)e.answer();
 e.clickAction('finish');
 assert.match(e.app.text,/採点結果/);
 assert.equal(e.app.text.includes('学習記録を保存しました'),mode==='normal');
 if(mode==='normal'){assert.equal(JSON.parse(e.memory.get(key)).records.length,1);e.home.click();assert.match(e.app.text,/学習 1回/);assert.equal([...e.memory.keys()].some(k=>k.includes('storage-probe:')),false);}
 if(mode==='corrupt')assert.equal(e.memory.get(key),'broken');
});
test('quota: karimen remains usable with random selection',()=>{
 const e=run('quota');e.clickType('karimen');
 assert.equal(e.app.find(n=>n.value==='priority').disabled,true);
 assert.equal(e.app.find(n=>n.value==='random').checked,true);
 e.clickAction('start-exam');e.answer();
 assert.match(e.app.text,/回答済み/);
});
