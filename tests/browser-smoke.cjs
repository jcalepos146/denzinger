const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const server=spawn('python3',['-m','http.server','8765','--directory','dist'],{stdio:'ignore'});
const base='http://127.0.0.1:8765/';
(async()=>{let browser;try{
  for(let i=0;i<30;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
  browser=await chromium.launch({headless:true});
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'dogmatica/');await page.getByRole('heading',{name:'De Gratia — pilot collection'}).waitFor();
    await page.getByRole('link',{name:'Read article →'}).first().click();await page.getByRole('heading',{name:'Grace · De gratia'}).waitFor();
    await page.getByRole('link',{name:'Browse all draft propositions on Grace'}).click();
    await page.getByLabel('Topic',{exact:true}).waitFor();assert.equal(await page.getByLabel('Topic',{exact:true}).inputValue(),'grace');
    await page.goto(base+'dogmatica/#ledger?draft=dg-176-01');await page.getByRole('button',{name:'Read source in context'}).click();
    await page.getByRole('heading',{name:'Denzinger 176',exact:true}).waitFor();
    await page.getByRole('button',{name:'Hide source'}).click();assert.equal(await page.getByRole('button',{name:'Read source in context'}).getAttribute('aria-expanded'),'false');
    await page.goto(base+'dogmatica/#ledger?status=checked');await page.getByText('17 draft records',{exact:true}).waitFor();
    await page.goto(base+'progress/');await page.getByRole('heading',{name:'Development & roadmap',exact:true}).waitFor();
    await page.getByRole('link',{name:'Dogmatica',exact:true}).click();await page.getByRole('heading',{name:'Systematic theology',exact:true}).waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+2),'Dogmatica horizontal overflow');
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{if(browser)await browser.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});