// Capturas locales con datos ficticios; no consume ni modifica el API real.
const fs = require('node:fs');
const path = require('node:path');
const pause = ms => new Promise(r => setTimeout(r, ms));
(async () => {
 const targets = await (await fetch('http://127.0.0.1:9333/json/list')).json();
 const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
 await new Promise(r => ws.onopen = r);
 let seq = 0; const pending = new Map();
 const send = (method, params = {}) => new Promise((resolve, reject) => {const id=++seq; pending.set(id,{resolve,reject}); ws.send(JSON.stringify({id,method,params}));});
 const docs = [
  {id:1,tipoDocumento:'RESOLUCION',nombreDocumento:'Resolución administrativa de ejemplo',fechaRegistro:'2026-11-06T12:00:00',usuarioRegistra:'demo'},
  {id:2,tipoDocumento:'LINEAMIENTO',nombreDocumento:'Lineamientos de valoración de ejemplo',fechaRegistro:'2026-11-06T12:00:00',usuarioRegistra:'demo'}
 ];
 ws.onmessage = async e => { const m=JSON.parse(e.data); if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);return;}
  if(m.method==='Fetch.requestPaused'){
   const {requestId,request}=m.params; console.log('MOCK',request.method,request.url);
   let body, type='application/json';
   if(request.url.includes('/documentos/descargar/')) {body=fs.readFileSync(path.join(__dirname,'ejemplo.pdf')).toString('base64');type='application/pdf';}
   else {let data=request.method==='GET'?{codigo:'0000',data:docs,totalRegistros:2,totalPaginas:1,paginaActual:1,tamanioPagina:5}:{codigo:'0000',data:docs[0]};body=Buffer.from(JSON.stringify(data)).toString('base64');}
   await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:type},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET,POST,PUT,OPTIONS'}],body});
  }
 };
 await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
 await send('Fetch.enable',{patterns:[{urlPattern:'*/meritocracia-api-rest/documentos*'},{urlPattern:'*ipify*'},{urlPattern:'*ipapi*'}]});
 const evaluate=async expression => {const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await send('Page.navigate',{url:'http://127.0.0.1:4200/meritocracia/'});await pause(1500);
 const session = async perfil => {
  await evaluate(`localStorage.clear(); Object.entries(${JSON.stringify({PW_TOKEN:'demo-manual',PWTK_NVL:'PW_TOKEN_OPCIONES_PERFIL',PW_EXP:'86400',PW_REF:'86400',USR_PWS:'Usuario de demostración',USR_PWS_CO:'demo.manual',USR_PWS_PE:'Administrador'})}).forEach(([k,v])=>localStorage.setItem(k,v)); localStorage.setItem('PW_TNT',Date.now().toString());localStorage.setItem('USR_PWS_PI','${perfil}');localStorage.setItem('USR_PWS_PE','${perfil===1?'Administrador':'Usuario Registrador'}');localStorage.setItem('USR_PWS_OP',JSON.stringify([{id:1,url:'/inicio',nombre:'Inicio',icono:'home',activo:'S',idOpcionSuperior:null}]));`);
  await send('Page.navigate',{url:'http://127.0.0.1:4200/meritocracia/inicio'});await pause(2000);
 };
 const shot=async name=>{await pause(400);const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(__dirname,'capturas',name+'.png'),Buffer.from(r.data,'base64'));};
 const click= text=>evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes(${JSON.stringify(text)}))?.click()`);
 await session(1); console.log(await evaluate('document.body.innerText'));
 await shot('01-inicio-administrador');
 await click('Publicar documento');await shot('02-validacion');
 await evaluate(`const input=document.querySelector('input[type=file]');const dt=new DataTransfer();dt.items.add(new File(['%PDF-1.4 ejemplo'],'resolucion-ejemplo.pdf',{type:'application/pdf'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));`);
 await shot('03-publicar');await click('Publicar documento');await pause(500);await shot('04-publicacion-exitosa');
 await click('Reemplazar');await shot('05-reemplazar');await click('Cancelar');
 await evaluate(`document.querySelector('.user-info').click()`);await shot('06-menu-usuario');await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));`);
 await session(2);await shot('07-inicio-registrador');
 await evaluate(`document.querySelector('.doc-btn-preview').click()`);await pause(1500);await shot('08-vista-previa');
 await evaluate(`document.querySelector('[aria-label="Cerrar vista previa"]').click()`);
 await evaluate(`document.querySelector('.mat-mdc-paginator .mat-mdc-select-trigger').click()`);await pause(700);await shot('09-paginacion');
 await send('Browser.close');console.log('Capturas generadas.');
})().catch(e=>{console.error(e);process.exit(1)});
