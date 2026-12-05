// Antes era servido por dois scripts registados no Webflow (cmdbookinit, cmdlinks) que bloqueavam a renderização.
document.querySelectorAll('[data-book-form] [data-step]:not([data-step="1"]),[data-book-error]').forEach(e=>{e.hidden=true});
document.querySelectorAll('[data-href-base]').forEach(a=>{const s=a.getAttribute('data-slug');if(s)a.setAttribute('href',a.getAttribute('data-href-base')+s)});
