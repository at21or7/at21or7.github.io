const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../study-history.js');
const sample={id:'test-1',date:1,type:'karimen',mode:'test',score:1,max:1,total:1,answered:1,correct:1,timedOut:false,imageError:false,passLine:1,wrong:[]};
function memory(){
 const m=new Map();
 return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};
}
test('probe checks writes, removes only its temporary key, and keeps history',()=>{
 const s=memory(),store=H.createStore(s);
 assert.equal(store.save(sample).ok,true);
 s.setItem('other','keep');const before=[...s.m];
 assert.equal(H.checkStorage(()=>s).ok,true);
 assert.deepEqual([...s.m],before);
 assert.deepEqual(store.read().records,[sample]);
});
test('blocked storage getter fails without throwing',()=>{
 assert.equal(H.checkStorage(()=>{throw new DOMException('denied','SecurityError')}).code,'blocked');
});
test('quota errors are detected even if reads work',()=>{
 const s=memory();s.setItem(H.KEY,'existing');s.setItem=()=>{throw new DOMException('full','QuotaExceededError')};
 assert.equal(H.checkStorage(()=>s).code,'quota');
 assert.equal(s.getItem(H.KEY),'existing');
});
test('silent write failure is detected both at startup and actual save',()=>{
 const s=memory();s.setItem=()=>{};
 assert.equal(H.checkStorage(()=>s).code,'verify');
 assert.equal(H.createStore(s).save(sample).code,'verify');
});
test('malformed history is not overwritten',()=>{
 const s=memory(),store=H.createStore(s);s.setItem(H.KEY,'broken');
 assert.equal(H.checkStorage(()=>s).ok,true);
 assert.equal(store.read().ok,false);
 assert.equal(store.save(sample).ok,false);
 assert.equal(s.getItem(H.KEY),'broken');
});
test('storage failure after initial check preserves existing history',()=>{
 const s=memory(),store=H.createStore(s);store.save(sample);
 assert.equal(H.checkStorage(()=>s).ok,true);
 const old=s.getItem(H.KEY);s.setItem=()=>{throw new DOMException('full','QuotaExceededError')};
 assert.equal(store.save({...sample,id:'test-2'}).code,'quota');
 assert.equal(s.getItem(H.KEY),old);
});
