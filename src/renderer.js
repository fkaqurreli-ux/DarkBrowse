const $ = id => document.getElementById(id);
const addressForm = $("addressForm"), address = $("address"), tabsEl = $("tabs");
let tabs = [], currentUrl = "", saved = [], historyItems = [], downloads = [];
let libraryMode = "saved";
function error(message) { const el=$("error"); el.textContent=message; el.style.display="block"; clearTimeout(error.timer); error.timer=setTimeout(()=>el.style.display="none",7000); }
function setTor(connected) {
  $("statusDot").className = "dot " + (connected ? "online" : "offline");
  $("statusText").textContent = connected ? "Tor është lidhur" : "Tor nuk është lidhur";
  $("torDetail").textContent = connected ? "Lidhja Tor është aktive" : "Lidhja nuk është gati";
}
function renderTabs() {
  tabsEl.innerHTML="";
  for (const tab of tabs) {
    const el=document.createElement("button"); el.className="tab"+(tab.active?" active":"");
    const fav=document.createElement("span"); fav.className="tab-favicon"; fav.textContent="◉";
    const title=document.createElement("span"); title.className="tab-title"; title.textContent=tab.title||"Skedë e re";
    const close=document.createElement("span"); close.className="tab-close"; close.textContent="×";
    close.addEventListener("click",e=>{e.stopPropagation();window.darkBrowse.closeTab(tab.id);});
    el.append(fav,title,close); el.addEventListener("click",()=>window.darkBrowse.switchTab(tab.id)); tabsEl.append(el);
  }
}
function updateBookmark() { $("bookmark").classList.toggle("saved",saved.some(b=>b.url===currentUrl)); $("bookmark").textContent=saved.some(b=>b.url===currentUrl)?"★":"☆"; }
function renderLibrary() {
  const root=$("libraryItems"); root.innerHTML="";
  const items=libraryMode==="saved"?saved:libraryMode==="history"?historyItems:downloads;
  if (!items.length) { const empty=document.createElement("p"); empty.textContent="Nuk ka ende elemente."; empty.style.cssText="color:#7f8aa0;font-size:11px;padding:12px"; root.append(empty); }
  for (const item of items) {
    const b=document.createElement("button"); b.className="library-item";
    const title=document.createElement("b"); title.textContent=item.title||item.filename||item.url;
    const sub=document.createElement("small"); sub.textContent=item.url||item.state||"";
    b.append(title,sub);
    if(item.url) b.addEventListener("click",()=>{ $("library").classList.add("hidden"); address.value=item.url; addressForm.requestSubmit(); });
    root.append(b);
  }
}
async function navigate(value) {
  try { const result=await window.darkBrowse.navigate(value); address.value=result.url; currentUrl=result.url; $("welcome").style.display="none"; updateBookmark(); }
  catch(e){error(e.message||"Nuk mund të hapet faqja.");}
}
addressForm.addEventListener("submit",e=>{e.preventDefault();navigate(address.value);});
$("homeGo").addEventListener("click",()=>navigate($("homeSearch").value));
$("homeSearch").addEventListener("keydown",e=>{if(e.key==="Enter")navigate(e.target.value);});
document.querySelectorAll("[data-url]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.url)));
$("back").addEventListener("click",()=>window.darkBrowse.action("back"));
$("forward").addEventListener("click",()=>window.darkBrowse.action("forward"));
$("reload").addEventListener("click",()=>window.darkBrowse.action("reload"));
$("home").addEventListener("click",()=>{ $("welcome").style.display="flex"; address.value=""; currentUrl=""; updateBookmark(); });
$("newTab").addEventListener("click",()=>window.darkBrowse.newTab());
$("bookmark").addEventListener("click",async()=>{if(!currentUrl)return;const result=await window.darkBrowse.toggleBookmark({url:currentUrl,title:document.title});saved=(await window.darkBrowse.getLibrary()).bookmarks;updateBookmark();});
$("libraryBtn").addEventListener("click",async()=>{const data=await window.darkBrowse.getLibrary();saved=data.bookmarks;historyItems=data.history;$("library").classList.toggle("hidden");$("settings").classList.add("hidden");renderLibrary();});
$("closeLibrary").addEventListener("click",()=>$("library").classList.add("hidden"));
$("settingsBtn").addEventListener("click",()=>$("settings").classList.toggle("hidden"));
$("closeSettings").addEventListener("click",()=>$("settings").classList.add("hidden"));
document.querySelectorAll("[data-panel]").forEach(b=>b.addEventListener("click",()=>{libraryMode=b.dataset.panel;document.querySelectorAll("[data-panel]").forEach(x=>x.classList.toggle("selected",x===b));renderLibrary();}));
$("clearHistory").addEventListener("click",async()=>{await window.darkBrowse.clearHistory();historyItems=[];renderLibrary();});
window.darkBrowse.on("tor-status",({connected})=>setTor(connected));
window.darkBrowse.on("startup-error",error);
window.darkBrowse.on("tabs-changed",value=>{tabs=value;renderTabs();const active=tabs.find(t=>t.active);if(active){currentUrl=active.url||"";address.value=currentUrl; if(currentUrl)$("welcome").style.display="none"; updateBookmark();}});
window.darkBrowse.on("page-state",state=>{if(state.id===tabs.find(t=>t.active)?.id){currentUrl=state.url||"";address.value=currentUrl;updateBookmark();if(currentUrl)$("welcome").style.display="none";}});
window.darkBrowse.on("browser-error",error);
window.darkBrowse.on("bookmarks-changed",value=>{saved=value;updateBookmark();renderLibrary();});
window.darkBrowse.on("download",item=>{downloads.unshift(item);$("downloadToast").textContent="Shkarkimi: "+item.filename+" · "+item.state;setTimeout(()=>$("downloadToast").textContent="",5000);renderLibrary();});
window.darkBrowse.getState().then(state=>{setTor(state.connected);tabs=state.tabs;saved=state.bookmarks;historyItems=state.history;renderTabs();});
