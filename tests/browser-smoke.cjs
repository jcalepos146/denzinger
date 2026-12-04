const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const server=spawn('python3',['-m','http.server','8765','--directory','dist'],{stdio:'ignore'});
const base='http://127.0.0.1:8765/';
const started=Date.now();
const channel=process.env.PW_BROWSER_CHANNEL;
(async()=>{let browser;try{
  let ready=false;
  for(let i=0;i<30;i++){try{if((await fetch(base)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}
  assert.ok(ready,'Local site did not start');
  browser=await chromium.launch({headless:true,timeout:20000,...(channel?{channel}:{})});
  console.log('Browser:',browser.version(),'channel:',channel||'bundled headless shell');
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const began=Date.now();
    const page=await browser.newPage({viewport});page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')console.error('Browser console:',m.text())});
    try {
    await page.goto(base+'dogmatica/');await page.getByRole('heading',{name:'De Gratia — pilot collection'}).waitFor();
    await page.getByRole('link',{name:'Read article →'}).first().click();await page.getByRole('heading',{name:'Grace · De gratia'}).waitFor();
    await page.getByRole('link',{name:'Browse all draft propositions on Grace'}).click();
    await page.waitForURL('**/#ledger?topic=grace');
    await page.getByRole('heading',{name:'Proposition review ledger',exact:true}).waitFor();
    const topic=page.getByRole('combobox',{name:'Topic',exact:true});await topic.waitFor();assert.equal(await topic.inputValue(),'grace');
    assert.equal(await topic.getAttribute('aria-label'),'Topic');
    await page.goto(base+'dogmatica/#ledger?draft=dg-176-01');await page.getByRole('button',{name:'Read source in context'}).click();
    await page.getByRole('heading',{name:'Denzinger 176',exact:true}).waitFor();
    await page.getByRole('button',{name:'Hide source'}).click();assert.equal(await page.getByRole('button',{name:'Read source in context'}).getAttribute('aria-expanded'),'false');
    await page.goto(base+'dogmatica/#ledger?status=checked');await page.getByRole('combobox',{name:'Review / source',exact:true}).waitFor();assert.equal(await page.getByRole('combobox',{name:'Review / source',exact:true}).inputValue(),'checked');await page.getByText('17 draft records',{exact:true}).waitFor();
    await page.goto(base+'progress/');await page.getByRole('heading',{name:'Development & roadmap',exact:true}).waitFor();
    await page.getByRole('link',{name:'Dogmatica',exact:true}).click();await page.getByRole('heading',{name:'Systematic theology',exact:true}).waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+2),'Dogmatica horizontal overflow');
    assert.deepEqual(errors,[]);
    console.log('Passed',viewport.width+'x'+viewport.height,'in',((Date.now()-began)/1000).toFixed(1),'seconds');
    } catch (error) { console.error('Failed viewport:',viewport,'URL:',page.url(),'page errors:',errors);console.error((await page.locator('body').innerText()).slice(0,4000));throw error; }
    finally { await page.close(); }
  }
}finally{if(browser)await browser.close();server.kill();console.log('Browser smoke total:',((Date.now()-started)/1000).toFixed(1),'seconds')}})().catch(e=>{console.error(e);process.exitCode=1});