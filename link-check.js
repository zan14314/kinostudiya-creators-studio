/* Isolated test integration. Never used on the public panel. */
function decorateProfileLinks() {
  const root = app;
  if (!root) return;
  const urlPattern = /(?<![\p{L}\p{N}_@.])(?:(?:https?:\/\/|www\.)[^\s<>"']+|(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?:[/?#][^\s<>"']*)?|(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}]{2,63}(?:[/?#][^\s<>"']*)?)/giu;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts=[]; while(walker.nextNode()) {
    const n=walker.currentNode, parent=n.parentElement;
    if(parent && !parent.closest('a,button,textarea,input,script,style,.link-indicator,.portfolio-file')) texts.push(n);
  }
  for(const node of texts){
    const fragment=document.createDocumentFragment(); let last=0, match;
    urlPattern.lastIndex=0;
    while((match=urlPattern.exec(node.nodeValue))){
      let raw=match[0],tail='';
      while(/[.,!?;:»\)\]}]$/.test(raw)){tail=raw.slice(-1)+tail;raw=raw.slice(0,-1)}
      fragment.append(document.createTextNode(node.nodeValue.slice(last,match.index)));
      const a=document.createElement('a');a.textContent=raw;a.href=/^https?:\/\//i.test(raw)?raw:'https://'+raw;a.target='_blank';a.rel='noopener noreferrer';
      fragment.append(a,document.createTextNode(tail));last=match.index+match[0].length;
    }
    fragment.append(document.createTextNode(node.nodeValue.slice(last))); node.replaceWith(fragment);
  }
  const anchors=[...root.querySelectorAll('a[href]')].filter(a=>/^https?:/i.test(a.href));
  const items=anchors.map(a=>{
    const url=a.href, marker=document.createElement('span'); marker.className='link-indicator unknown';
    marker.setAttribute('tabindex','0'); marker.textContent='?'; marker.setAttribute('data-tooltip','Проверяется');
    a.removeAttribute('href'); a.after(marker);return {a,url,marker};
  });
  const valid=items.filter(item=>{if(item.url.length<=2048)return true;applyLinkVerdict(item,null);return false});
  for(let i=0;i<valid.length;i+=20){
    const batch=valid.slice(i,i+20);
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
    studioFetch(API+'/link-check',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({urls:batch.map(x=>x.url)})})
      .then(r=>{if(!r.ok)throw Error('check failed');return r.json()})
      .then(body=>batch.forEach((item,j)=>applyLinkVerdict(item,body.results?.[j])))
      .catch(()=>batch.forEach(item=>applyLinkVerdict(item,null))).finally(()=>clearTimeout(timer));
  }
}
function applyLinkVerdict(item,result){
  if(!item.marker.isConnected)return;
  const status=['ok','suspicious','danger','unknown'].includes(result?.status)?result.status:'unknown';
  const labels={ok:'Угрозы не найдены',suspicious:'Подозрительно',danger:'Опасно',unknown:'Не проверена'};
  const symbols={ok:'✓',suspicious:'!',danger:'!',unknown:'?'};
  item.marker.className='link-indicator '+status;item.marker.textContent=symbols[status];
  item.marker.setAttribute('data-tooltip',labels[status]+(result?.reason?': '+result.reason:''));
  item.marker.setAttribute('aria-label',labels[status]+(result?.reason?': '+result.reason:''));
  if(status==='danger'){item.a.classList.add('link-danger');item.a.removeAttribute('href')}
  else {item.a.href=item.url;item.a.target='_blank';item.a.rel='noopener noreferrer'}
}
