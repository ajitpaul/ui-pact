import {test, expect} from '@playwright/test';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readBoundedJson,MAX_JSON_BYTES} from '../src/limits';
import {parseProviderConfig,validateContractTargets,providerURL,portableBrowser} from '../src/portable-browser';
import {parsePortable,verifyPortable} from '../src/portable';
import {readFileSync} from 'node:fs';
import {createServer, type RequestListener} from 'node:http';
import {once} from 'node:events';
const select: unknown = JSON.parse(readFileSync(new URL('../contracts/select.v2.json',import.meta.url),'utf8'));
const provider: unknown = JSON.parse(readFileSync(new URL('../examples/provider.json',import.meta.url),'utf8'));

test('strict provider mapping rejects unknown keys, arrays, blank or oversized ids',()=>{
 for(const bad of [{Select:{controls:{control:'trigger'},events:{change:'log'},unknown:true}},{Select:{controls:[],events:{change:'log'}}},{Select:{controls:{control:' '},events:{change:'log'}}},{Select:{controls:{control:'x'.repeat(129)},events:{change:'log'}}},{}]) expect(()=>parseProviderConfig(bad)).toThrow();
 expect(parseProviderConfig(provider)).toEqual(provider);
});
test('target and input preflight catches unsupported mappings and oversized query',()=>{
 const contract=parsePortable(select);
 expect(()=>validateContractTargets(contract,parseProviderConfig(provider))).not.toThrow();
 const missing=structuredClone(contract);missing.scenarios[0].steps[0].target='unknown';
 expect(()=>validateContractTargets(missing,parseProviderConfig(provider))).toThrow('Unknown control');
 const large=structuredClone(contract);large.scenarios[0].inputs={value:'x'.repeat(17000)};
 expect(()=>validateContractTargets(large)).toThrow('encoded URL budget');
});
test('bounded JSON reader rejects oversized file and invalid JSON',async()=>{
 const root=await mkdtemp(join(tmpdir(),'ui-pact-limits-'));
 try{
  const path=join(root,'oversize.json');
  await writeFile(path,' '.repeat(MAX_JSON_BYTES+1));
  await expect(readBoundedJson(path)).rejects.toThrow('oversized');
  await writeFile(path,'invalid');
  await expect(readBoundedJson(path)).rejects.toThrow();
  await writeFile(path,'{"ok":true}');
  await expect(readBoundedJson(path)).resolves.toEqual({ok:true});
 }finally{await rm(root,{recursive:true,force:true});}
});
test('trusted provider origin is normalized, credentials and path rejected',()=>{
 expect(providerURL('http://127.0.0.1:4173')).toBe('http://127.0.0.1:4173/');
 for(const value of ['file:///tmp/test','https://user:secret@example.invalid/','https://example.invalid/path','https://example.invalid/#hash']) expect(()=>providerURL(value)).toThrow();
});

async function serve(handler: RequestListener) {
 const server=createServer(handler);
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const address=server.address();
 if(!address||typeof address==='string') throw new Error('Test server missing address');
 return {url:'http://127.0.0.1:'+address.port, close:()=>new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve()))};
}
test('browser fixture HTTP failure is an execution error',async({browser})=>{
 const server=await serve((_req,res)=>{res.writeHead(404);res.end('not found');});
 try{
  const result=await verifyPortable(parsePortable(select),portableBrowser(browser,server.url,'baseline'));
  expect(result[0]).toMatchObject({status:'error',code:'execution_error',detail:expect.stringContaining('HTTP 404')});
 }finally{await server.close();}
});
test('browser adapter blocks direct cross-origin HTTP requests',async({browser})=>{
 let requests=0;
 const external=await serve((_req,res)=>{requests++;res.setHeader('Access-Control-Allow-Origin','*');res.end('external');});
 const providerServer=await serve((_req,res)=>{
  res.setHeader('Content-Type','text/html');
  res.end('<output data-testid="events">[]</output><script>fetch('+JSON.stringify(external.url)+').then(()=>{document.querySelector("output").textContent=JSON.stringify(["allowed"])}).catch(()=>{document.querySelector("output").textContent=JSON.stringify(["blocked"])})</script>');
 });
 try{
  const c=parsePortable(select);
  c.scenarios[0].steps=[{assert:'events',target:'change',equals:['blocked'],timing:{mode:'eventually',timeoutMs:1000}}];
  expect((await verifyPortable(c,portableBrowser(browser,providerServer.url,'baseline')))[0].status).toBe('pass');
  expect(requests).toBe(0);
 }finally{await providerServer.close();await external.close();}
});
