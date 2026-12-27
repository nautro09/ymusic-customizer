// Synthetic cache records only. No media or external I/O.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const test=require('node:test');
const src=fs.readFileSync('plugins/fckcensor/player.js','utf8');
const code=src.slice(src.indexOf('const maxFileBytes'),src.indexOf('function reason('));
function fixture(prepare) {
  const files=new Map(),revoked=[];
  const settings={enabled:true};
  const context={prepare,files,settings,host:{media:()=>({currentSrc:'blob:0#t=1'})},
    URL:{revokeObjectURL:url=>revoked.push(url)},database:{replacements:{}},reason:()=>!settings.enabled};
  vm.runInNewContext(code,context);
  return {...context,revoked};
}
test('evict by bytes and retain playing media and the next item',()=>{
  const {files,settings,trimFiles,revoked}=fixture();
  const add=(id,mib)=>{
    const record={bytes:mib*1024*1024};
    files.set('blob:'+id,record);
    trimFiles(record);
  };
  add(0,64);add(1,63);add(2,64);
  assert.deepEqual(revoked,['blob:1']);
  assert.deepEqual([...files.keys()],['blob:0','blob:2']);
  for(let i=3;i<30;i++)add(i,1);
  assert.equal(files.size,8);
  assert(files.has('blob:0') && files.has('blob:29'));
  settings.enabled=false;
  trimFiles();
  assert.deepEqual([...files.keys()],['blob:0']);
  assert.equal(new Set(revoked).size,29);
});
test('requests use at most two slots and release a slot on error',async()=>{
  let active=0,peak=0;
  const {database,prepareLimited}=fixture(async id=>{
    active++;
    peak=Math.max(peak,active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    if(id===1)throw Error('test failure');
  });
  const results=await Promise.allSettled(Array.from({length:20},(_,i)=>
    prepareLimited(i,database.replacements[i]={})));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,19);
  assert.equal(peak,2);
  assert.equal(active,0);
});
