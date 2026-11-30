const CACHE="daltons-audit-v109";
const ownCache=key=>/^daltons-(?:talent-planner-|refresh-security-|audit-)/.test(key);
const ASSETS=["/","/quest-marker.png","/styles.css?v=addon-einrichtung-20261129a","/app.js?v=addon-einrichtung-20261129a","/talent-planner.js","/talent-text-quality.js","/talent-personal-state.js","/hunter-pets.js","/reputation-data.js","/icon.svg","/android-icon.svg","/android-icon-maskable.svg","/apple-touch-icon.png?v=ios-20261124c","/bridge-tray.svg","/bridge-branding.svg","/dalton-crest.svg","/level-sheriff.svg?v=level-sheriff-20261120b","/skyborne-horizon.svg?v=mainstreet-20261120c","/skyborne-mainstreet-mobile.svg?v=mainstreet-20261120c","/scene-cole.svg?v=wow-colors-20261121a","/scene-dolly.svg?v=wow-colors-20261121a","/scene-chucky.svg?v=wow-colors-20261121a","/scene-viola.svg?v=wow-colors-20261121a"];
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  // Clients may make requests immediately after claim. Finish migrating the
  // cache first so a controlled page always sees the completed activation.
  event.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>ownCache(key)&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);
  // Only own static assets need a service worker. Remote Blizzard portraits,
  // live API replies and changing character snapshots must bypass it.
  if(event.request.method!=="GET"||url.origin!==self.location.origin||
    url.pathname.startsWith("/data/")||url.pathname.startsWith("/api/"))return;
  // A committed shell is a single version. Serving its precached files
  // directly also avoids WebKit's offline network failure/abort race.
  // Never treat unversioned unknown resources or an API as part of the shell.
  const key=url.pathname==="/"||url.pathname==="/index.html"?"/":url.pathname+url.search;
  if(!ASSETS.includes(key))return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
    const installed=await cache.match(key);
    return installed||fetch(event.request);
  }));
});
