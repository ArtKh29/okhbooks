(function(root){
  'use strict';
  function target(value){
    const u=new URL(value),q=u.searchParams,h=new URLSearchParams(u.hash.slice(1));
    const callback=['code','error_description','token_hash'].some(k=>q.has(k))||['access_token','refresh_token','error_description'].some(k=>h.has(k));
    if(callback){const old=new URL('legacy.html',u);old.search=u.search;old.hash=u.hash;return old.href}
    if(/^#\d+$/.test(u.hash)){const preview=new URL('preview-ui.html',u);preview.hash=u.hash;return preview.href}
    if(/^#\/(home|catalog|chapter|marks|friends|settings|admin|author|demo)(\/|$)/.test(u.hash)||/^#\/profile\//.test(u.hash)){
      const old=new URL('legacy.html',u);old.hash=u.hash;return old.href;
    }
    return null;
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={target};return}
  function redirect(){const next=target(root.location.href);if(next&&!root.lectoriaRedirecting){root.lectoriaRedirecting=true;root.location.replace(next)}}
  root.addEventListener('hashchange',redirect);
  redirect();
})(globalThis);
