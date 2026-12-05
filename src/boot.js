// Antes era servido por dois scripts registados no Webflow (cmdbookinit, cmdlinks) que bloqueavam a renderização.
document.querySelectorAll('[data-book-form] [data-step]:not([data-step="1"]),[data-book-error]').forEach(e=>{e.hidden=true});
document.querySelectorAll('[data-href-base]').forEach(a=>{const s=a.getAttribute('data-slug');if(s)a.setAttribute('href',a.getAttribute('data-href-base')+s)});
// Vários módulos pedem ScrollTrigger.refresh() durante o carregamento (fontes, secções preguiçosas, Lenis, ordenação).
// Cada refresh mede a página inteira; juntamos os pedidos próximos num só.
if(window.ScrollTrigger&&!ScrollTrigger._cmdDebounced){const r=ScrollTrigger.refresh.bind(ScrollTrigger);let t=0,safe=false;ScrollTrigger.refresh=s=>{safe=safe||!!s;clearTimeout(t);t=setTimeout(()=>{const v=safe;safe=false;r(v)},150)};ScrollTrigger._cmdDebounced=true;ScrollTrigger._cmdRefreshNow=r}
