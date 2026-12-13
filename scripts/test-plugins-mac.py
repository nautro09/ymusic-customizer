"""Exercise the installed preload + IPC in a separate, offline, invisible Electron test client."""
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
dist = root / 'dist/plugins-local'
app = 'YMusic Customizer.app'
with tempfile.TemporaryDirectory(dir=dist) as temp:
    tmp = Path(temp)
    installer = tmp / app
    shutil.copytree(dist / 'mac' / app, installer)
    assets = installer / 'Contents/Resources'
    catalog = tmp / 'catalog'
    catalog.mkdir()
    shutil.copyfile(dist / 'catalog/fckcensor.ymcp', catalog / 'fckcensor.ymcp')
    (catalog / 'list_v2.json').write_text(json.dumps({'sources':[{'tracksStorages':[{
        'tracks':{'10':'https://test.invalid/song'}}]}]}))
    updater = assets / 'update.cjs'
    updater.write_text(updater.read_text().replace(str(dist / 'catalog'), str(catalog)))
    bootstrap = assets / 'bootstrap.cjs'
    bootstrap.write_text(bootstrap.read_text().replace("require('./index.js');", r"""
const {protocol, BrowserWindow} = require('electron');
app.dock.hide();
protocol.registerSchemesAsPrivileged([{scheme:'music-application',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
app.whenReady().then(async()=>{
  session.defaultSession.webRequest.onBeforeRequest({urls:['https://*/*','http://*/*']},(_,cb)=>cb({cancel:true}));
  protocol.handle('music-application',()=>new Response('<!doctype html><html><head></head><body></body></html>',{headers:{'content-type':'text/html'}}));
  const win=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false}});
  const wc=win.webContents;
  wc.on('preload-error',(_e,_path,error)=>console.error(error));
  wc.on('console-message',(_e,details)=>{if(details.level==='error')console.error(details.message)});
  await wc.loadURL('music-application://desktop/');
  const result=await wc.executeJavaScript('('+ (async function(){
    const wait=async fn=>{
      for(let i=0;i<100;i++){if(fn())return; await new Promise(r=>setTimeout(r,50));}
      throw Error(String(fn));
    };
    await wait(()=>window.YMusicCustomizer);
    YMusicCustomizer.open();
    const ui=document.querySelector('#ymusic-customizer-root').shadowRoot;
    const action=name=>ui.querySelector('[data-plugin-action="'+name+'"]');
    ui.querySelector('[data-tab="plugins"]').click();
    await wait(()=>!ui.querySelector('#ymc-plugin-fckcensor').inert);
    action('install').click();
    await wait(()=>!action('settings').hidden && ui.querySelector('[data-status]').textContent.includes('База обновлена'));
    action('settings').click();
    for(const id of ['search','wave']){
      const toggle=ui.querySelector('#fckcensor-'+id);
      if(!toggle?.checked)throw Error(id);
      toggle.click();
      if(toggle.checked)throw Error('toggle '+id);
      toggle.click();
    }
    const input=ui.querySelector('#fckcensor-enabled');
    if(!input.checked)throw Error('disabled by default');
    input.click();
    if(input.checked)throw Error('toggle');
    input.click();
    action('remove').click();
    await wait(()=>!action('install').hidden);
    return 'OK';
  }).toString()+')()');
  console.log('Native macOS Electron:',result);
  app.exit(result==='OK'?0:1);
}).catch(error=>{console.error(error);app.exit(1);});
setTimeout(()=>app.exit(2),20000);
"""))
    subprocess.run(['codesign', '--force', '--sign', '-', '--timestamp=none', installer],check=True)
    target = tmp / 'client'
    target.mkdir()
    subprocess.run([installer / 'Contents/MacOS/YMusicCustomizer','--install',
                    '/Applications/Яндекс Музыка.app', target],check=True)
    binary = next(target.glob('*.app/Contents/MacOS/Яндекс Музыка'))
    subprocess.run([binary,'--user-data-dir='+str(tmp/'profile'),'--disable-background-networking'],
                   check=True,timeout=35)
