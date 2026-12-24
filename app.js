const $=id=>document.getElementById(id);
let map, gpsMarker, startMarker, destMarker, pickupMarker, dropMarker, baseLine, detourLine;
let currentGPS=null, baseRoute=null, routeCoords=[];
const OSRM="https://router.project-osrm.org/route/v1/driving/";
function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2800)}
function status(s){$("routeStatus").textContent=s}
function initMap(){
 if(!window.L){status("Map library did not load. Check internet connection and reload.");return}
 map=L.map("map",{zoomControl:true}).setView([12.9716,77.5946],11);
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
}
function clearRoute(){[startMarker,destMarker,pickupMarker,dropMarker].forEach(x=>x&&map.removeLayer(x));[baseLine,detourLine].forEach(x=>x&&map.removeLayer(x));startMarker=destMarker=pickupMarker=dropMarker=baseLine=detourLine=null}
async function geocode(q){
 const u="https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q="+encodeURIComponent(q);
 const r=await fetch(u,{headers:{"Accept":"application/json"}});if(!r.ok)throw Error("Address search failed ("+r.status+")");
 const d=await r.json();if(!d.length)throw Error('Could not find "'+q+'". Add area and city.');
 return {lat:+d[0].lat,lon:+d[0].lon,label:d[0].display_name};
}
async function route(points){
 const coords=points.map(p=>p.lon+","+p.lat).join(";");
 const r=await fetch(OSRM+coords+"?overview=full&geometries=geojson&steps=true");
 if(!r.ok)throw Error("Road routing service unavailable ("+r.status+")");
 const d=await r.json();if(d.code!=="Ok"||!d.routes?.length)throw Error("No drivable road route found between these locations.");
 const x=d.routes[0];return {km:x.distance/1000,min:x.duration/60,geometry:x.geometry.coordinates.map(c=>[c[1],c[0]]),raw:x};
}
function marker(p,title,color){return L.circleMarker([p.lat,p.lon],{radius:8,color,fillColor:color,fillOpacity:.95,weight:2}).addTo(map).bindPopup(title)}
function drawBase(a,b,r){
 clearRoute();startMarker=marker(a,"Journey start","#31c48d");destMarker=marker(b,"Journey destination","#ef6474");
 baseLine=L.polyline(r.geometry,{color:"#3688ff",weight:6,opacity:.9}).addTo(map);
 routeCoords=r.geometry;map.fitBounds(baseLine.getBounds(),{padding:[35,35]});
}
async function useGPS(){
 $("gpsStatus").textContent="Locating…";
 if(!navigator.geolocation){$("gpsStatus").textContent="GPS unavailable";toast("This browser does not support GPS.");return}
 navigator.geolocation.getCurrentPosition(pos=>{
 currentGPS={lat:pos.coords.latitude,lon:pos.coords.longitude};
 $("start").value=currentGPS.lat.toFixed(6)+", "+currentGPS.lon.toFixed(6);
 $("gpsStatus").textContent="GPS fix ±"+Math.round(pos.coords.accuracy)+" m";
 if(gpsMarker)map.removeLayer(gpsMarker);
 gpsMarker=L.circleMarker([currentGPS.lat,currentGPS.lon],{radius:9,color:"#fff",fillColor:"#25c58b",fillOpacity:1,weight:3}).addTo(map).bindPopup("Your current GPS position");
 map.setView([currentGPS.lat,currentGPS.lon],15);toast("Current GPS position captured.");
 },err=>{$("gpsStatus").textContent="GPS error";toast(err.message+" Enable location permission and use HTTPS.");},{enableHighAccuracy:true,timeout:15000,maximumAge:10000});
}
async function getPoint(input){
 const v=input.trim();if(!v)throw Error("Please enter all required locations.");
 const m=v.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
 if(m){const lat=+m[1],lon=+m[2];if(Math.abs(lat)>90||Math.abs(lon)>180)throw Error("Invalid coordinates.");return {lat,lon,label:v}}
 return geocode(v);
}
async function buildRoute(){
 const btn=$("routeBtn");btn.disabled=true;status("Finding locations and calculating real road route…");
 try{
 const a=await getPoint($("start").value),b=await getPoint($("destination").value);
 const r=await route([a,b]);baseRoute={a,b,r};drawBase(a,b,r);
 status(`Planned route: ${r.km.toFixed(1)} km · about ${Math.round(r.min)} min. Map route loaded.`);
 toast("Journey route ready.");
 }catch(e){status(e.message);toast(e.message)}finally{btn.disabled=false}
}
function haversine(a,b){const R=6371,toRad=x=>x*Math.PI/180,dLat=toRad(b.lat-a.lat),dLon=toRad(b.lon-a.lon),x=Math.sin(dLat/2)**2+Math.cos(toRad(a.lat))*Math.cos(toRad(b.lat))*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
function pointToSegment(p,a,b){
 const latScale=111.32,lonScale=111.32*Math.cos(p.lat*Math.PI/180);
 const x=p.lon*lonScale,y=p.lat*latScale,ax=a[1]*lonScale,ay=a[0]*latScale,bx=b[1]*lonScale,by=b[0]*latScale;
 const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x-(ax+t*dx),y-(ay+t*dy));
}
function distanceToRoute(p,coords){let best=Infinity;for(let i=1;i<coords.length;i++)best=Math.min(best,pointToSegment(p,coords[i-1],coords[i]));return best}
async function analyse(){
 if(!baseRoute){toast("Build your journey route first.");return}
 const btn=$("analyseBtn");btn.disabled=true;$("analysis").className="analysis";$("analysis").textContent="Geocoding pickup and drop, then calculating road routes…";
 try{
 const p=await getPoint($("pickup").value),d=await getPoint($("drop").value),{a,b,r:base}=baseRoute;
 const [leg1,leg2,leg3]=await Promise.all([route([a,p]),route([p,d]),route([d,b])]);
 const fullKm=leg1.km+leg2.km+leg3.km,extra=fullKm-base.km;
 const pickupOffset=distanceToRoute(p,base.geometry),dropOffset=distanceToRoute(d,base.geometry);
 const max=+$("maxDetour").value,earn=+$("earnings").value||0;
 const pickupRoad=leg1.km; // journey start to pickup is the practical access leg
 const dropLeg=leg3.km; // drop to planned destination
 const score=Math.max(0,Math.min(100,Math.round(100-(Math.max(0,extra)/Math.max(max,0.5))*35-(pickupOffset+dropOffset)*2)));
 let verdict,cls;
 if(extra<=max&&pickupRoad<=max*2&&dropLeg<=max*2){verdict="GOOD ROUTE MATCH";cls="good"}
 else if(extra<=max*1.8){verdict="REVIEW THE DETOUR";cls="warn"}
 else{verdict="POOR ROUTE MATCH";cls="bad"}
 if(detourLine)map.removeLayer(detourLine);if(pickupMarker)map.removeLayer(pickupMarker);if(dropMarker)map.removeLayer(dropMarker);
 pickupMarker=marker(p,"Pickup","#f5b942");dropMarker=marker(d,"Delivery drop","#c084fc");
 detourLine=L.polyline([...leg1.geometry,...leg2.geometry.slice(1),...leg3.geometry.slice(1)],{color:"#f5b942",weight:5,dashArray:"9 7"}).addTo(map);
 const money=earn?`<div class="metric"><b>₹${earn}</b><small>Listed earnings</small></div>`:"";
 $("analysis").innerHTML=`<div class="verdict ${cls}">${verdict}</div><div class="metrics"><div class="metric"><b>${score}/100</b><small>Route compatibility score (estimate)</small></div><div class="metric"><b>${Math.max(0,extra).toFixed(1)} km</b><small>Additional road distance</small></div><div class="metric"><b>${pickupRoad.toFixed(1)} km</b><small>Start → pickup road distance</small></div><div class="metric"><b>${dropLeg.toFixed(1)} km</b><small>Drop → destination road distance</small></div>${money}</div><div class="analysis-note">Planned route: ${base.km.toFixed(1)} km · Delivery-inclusive route: ${fullKm.toFixed(1)} km · Pickup distance from route geometry: ${pickupOffset.toFixed(1)} km · Drop distance from route geometry: ${dropOffset.toFixed(1)} km.<br><br>These are route estimates, not live traffic predictions. The compatibility score is a heuristic, not a guarantee of earnings or acceptance suitability. Compare the order's actual pickup-to-drop route and offer time before deciding.</div>`;
 const all=L.featureGroup([baseLine,detourLine,startMarker,destMarker,pickupMarker,dropMarker]);map.fitBounds(all.getBounds(),{padding:[35,35]});
 }catch(e){$("analysis").className="analysis empty";$("analysis").textContent=e.message;toast(e.message)}finally{btn.disabled=false}
}
$("useGps").addEventListener("click",useGPS);$("locateBtn").addEventListener("click",useGPS);$("routeBtn").addEventListener("click",buildRoute);$("analyseBtn").addEventListener("click",analyse);
$("fitBtn").addEventListener("click",()=>{if(baseLine)map.fitBounds(baseLine.getBounds(),{padding:[35,35]});else if(currentGPS)map.setView([currentGPS.lat,currentGPS.lon],15);else toast("Build a route first.")});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
initMap();
