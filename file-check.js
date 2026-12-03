/* Portfolio status is authoritative on the API, including on download. */
(()=>{
 const baseRenderDetail=renderDetail;
 let timer=0, generation=0;
 const states={
  pending:['#87919b','Проверяется','⏳'], scanning:['#87919b','Проверяется','⏳'],
  clean:['#17935b','Угрозы не найдены','✓'],
  suspicious:['#d18a10','Подозрительное содержимое','!'],
  dangerous:['#df3737','Обнаружена угроза','!'],
  error:['#8b929a','Не удалось проверить','?'],
  legacy:['#8b929a','Загружен до проверки','?']
 };
 function badge(){const el=document.createElement('span');el.className='file-check-icon';el.tabIndex=0;el.setAttribute('role','img');el.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;font-size:12px;font-weight:800;line-height:1;flex:none;margin-left:7px';return el}
 function draw(node, verdict, fileId){
  const v=states[verdict.status]||states.error;let icon=node.querySelector('.file-check-icon');if(!icon){icon=badge();node.querySelector('.file-info strong')?.after(icon)}
  const label=typeof verdict.reason==='string'&&verdict.reason?verdict.reason:v[1];
  icon.style.backgroundColor=v[0];icon.style.color='white';icon.textContent=v[2];icon.title=label;icon.setAttribute('aria-label',label);
  const button=node.querySelector(':scope > button');const allowed=verdict.status==='clean'||verdict.status==='legacy';
  if(button){button.disabled=!allowed;button.title=allowed?'':v[1];button.style.opacity=allowed?'':'0.5'}
  const title=node.querySelector('.file-info strong');if(title){title.style.color=verdict.status==='dangerous'?'#df3737':'';title.style.textDecoration=verdict.status==='dangerous'?'line-through':''}
  let retry=node.querySelector('.file-check-retry');
  if(verdict.status==='error'&&fileId&&!retry){
   retry=document.createElement('button');retry.className='file-check-retry';retry.type='button';retry.textContent='↻';retry.title='Повторить проверку';retry.setAttribute('aria-label','Повторить проверку файла');
   retry.addEventListener('click',async()=>{retry.disabled=true;try{const r=await studioFetch(API+'/file-check/retry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:fileId})});if(!r.ok)throw Error();await check()}catch(e){notify('Не удалось повторить проверку')}finally{retry.disabled=false}});
   icon.after(retry);
  }else if(verdict.status!=='error'&&retry)retry.remove();
 }
 async function check(){
  const ticket=++generation, profileId=selected, person=data.find(x=>x.id===profileId), files=person?.portfolioFiles||[], nodes=[...document.querySelectorAll('.portfolio-file')];
  const ids=files.filter(f=>f.id!=='demo-portfolio-pdf').map(f=>f.id).filter(id=>typeof id==='string');
  files.forEach((f,i)=>{if(nodes[i])draw(nodes[i],{status:f.id==='demo-portfolio-pdf'?'legacy':'pending'})});
  if(!ids.length)return;
  try{
   const chunks=[];for(let i=0;i<ids.length;i+=100)chunks.push(ids.slice(i,i+100));
   const replies=await Promise.all(chunks.map(async batch=>{const r=await studioFetch(API+'/file-check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:batch})});if(!r.ok)throw Error();return r.json()}));
   const j={results:Object.assign({},...replies.map(x=>x.results||{}))};
   if(ticket!==generation||selected!==profileId)return;
   files.forEach((f,i)=>{if(nodes[i]&&f.id!=='demo-portfolio-pdf')draw(nodes[i],j.results?.[f.id]||{status:'error'},f.id)});
   if(ids.some(id=>['pending','scanning'].includes(j.results?.[id]?.status)))timer=setTimeout(check,3000);
  }catch(e){if(ticket===generation&&selected===profileId)files.forEach((f,i)=>{if(nodes[i]&&f.id!=='demo-portfolio-pdf')draw(nodes[i],{status:'error'})})}
 }
 renderDetail=function(){clearTimeout(timer);generation++;baseRenderDetail();check()};
})();
