/** 2027 연간 연수 일정 조정판 — 데이터 서버 (링크 있으면 누구나 편집) */
const SHEET_ID_KEY='SHEET_ID';
// 화면은 GitHub Pages(meeting-board/plan2027/), 여기는 JSON API만.
const FNS={apiLoad:apiLoad,apiVer:apiVer,apiMove:apiMove,apiMethod:apiMethod,apiLog:apiLog};
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function doGet(e){const fn=(e&&e.parameter&&e.parameter.fn)||'apiVer';try{return out_({ok:true,r:FNS[fn]()})}catch(err){return out_({ok:false,e:String(err)})}}
function doPost(e){try{const b=JSON.parse(e.postData.contents);const f=FNS[b.fn];if(!f)throw new Error('없는 기능 '+b.fn);return out_({ok:true,r:f.apply(null,b.args||[])})}catch(err){return out_({ok:false,e:String(err)})}}
function ss_(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty(SHEET_ID_KEY));}
/** 처음 한 번: 시트 만들고 엑셀 기준 데이터 넣기. folderId = 저장할 드라이브 폴더 */
function setup(){
  const folderId=FOLDER_ID; // Seed.gs
  let id=PropertiesService.getScriptProperties().getProperty(SHEET_ID_KEY);
  if(id){Logger.log('이미 있음 '+id);return id;}
  const parent=DriveApp.getFolderById(folderId);
  const it=parent.getFoldersByName('연간일정조정판');const folder=it.hasNext()?it.next():parent.createFolder('연간일정조정판');
  const ss=SpreadsheetApp.create('2027 연간 연수 일정 조정판 데이터');
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  try{DriveApp.getFileById(ScriptApp.getScriptId()).moveTo(folder);}catch(e){Logger.log('스크립트 이동 실패 '+e)}
  const seed=JSON.parse(SEED);
  const c=ss.getSheets()[0].setName('과정');
  c.getRange(1,1,1,14).setValues([['순서','연번','주관','구분','구분2','과정명','기수','시간(h)','계획인원','교육방법','연수장소','담당자','비고','장기']]);
  c.getRange(2,1,seed.length,14).setValues(seed.map((x,i)=>[i+1,x.no,x.site,x.cat,x.cat2,x.name,x.gi,x.hours,x.people,x.method,x.place,x.owner,x.note,x.long?'Y':'']));
  const g=ss.insertSheet('기수');
  g.getRange(1,1,1,5).setValues([['연번','기수','날짜(JSON)','엑셀 원래 날짜(JSON)','방법 지정']]);
  const rows=[];seed.forEach(x=>x.cohorts.forEach(k=>rows.push([x.no,k.k,JSON.stringify(k.segs),JSON.stringify(k.segs),''])));
  g.getRange(2,1,rows.length,5).setValues(rows);
  const l=ss.insertSheet('기록');
  l.getRange(1,1,1,7).setValues([['때','누가','연번','기수','무엇','이전(JSON)','이후(JSON)']]);
  [c,g,l].forEach(s=>s.setFrozenRows(1));
  PropertiesService.getScriptProperties().setProperty(SHEET_ID_KEY,ss.getId());
  PropertiesService.getScriptProperties().setProperty('VER','1');
  Logger.log(ss.getUrl());return ss.getId();
}
function ver_(){return +(PropertiesService.getScriptProperties().getProperty('VER')||1)}
function bump_(){const v=ver_()+1;PropertiesService.getScriptProperties().setProperty('VER',String(v));return v}
function apiVer(){return ver_()}
function apiLoad(){
  const ss=ss_();
  const cv=ss.getSheetByName('과정').getDataRange().getValues().slice(1);
  const gv=ss.getSheetByName('기수').getDataRange().getValues().slice(1);
  const by={};
  gv.forEach(r=>{(by[r[0]]=by[r[0]]||[]).push({k:+r[1],segs:JSON.parse(r[2]),orig:JSON.parse(r[3]),m:r[4]||''})});
  const courses=cv.sort((a,b)=>a[0]-b[0]).map(r=>{
    const ks=(by[r[1]]||[]).sort((a,b)=>a.k-b.k);const mOver={};ks.forEach(k=>{if(k.m)mOver[k.k]=k.m});
    return {no:r[1],site:r[2],cat:r[3],cat2:r[4],name:r[5],gi:r[6],hours:String(r[7]),people:+r[8]||0,method:r[9],place:r[10],owner:r[11],note:r[12],long:r[13]=='Y',
      mOver:mOver,cohorts:ks.map(k=>({k:k.k,segs:k.segs,orig:k.orig}))};
  });
  return {courses:courses,ver:ver_()};
}
function findRow_(sh,no,k){const v=sh.getRange(2,1,sh.getLastRow()-1,2).getValues();for(let i=0;i<v.length;i++)if(v[i][0]==no&&v[i][1]==k)return i+2;throw new Error('기수 없음 '+no+'-'+k)}
function fmt_(segs){return JSON.parse(segs).map(g=>{const a=g[0].slice(5).replace('-','.'),b=g[1].slice(5).replace('-','.');return a==b?a:a+'~'+b}).join(' · ')}
function apiMove(no,k,segs,oldSegs,who,why,baseVer){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const ss=ss_(),g=ss.getSheetByName('기수'),r=findRow_(g,no,k);
    const cur=g.getRange(r,3).getValue();
    const conflict=cur!==oldSegs;
    g.getRange(r,3).setValue(segs);
    ss.getSheetByName('기록').appendRow([Utilities.formatDate(new Date(),'Asia/Seoul','MM.dd HH:mm'),who,no,k,(why?why+': ':'')+fmt_(cur)+' → '+fmt_(segs),cur,segs]);
    return {ver:bump_(),conflict:conflict};
  }finally{lock.releaseLock()}
}
function apiMethod(no,k,m,who){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const ss=ss_(),g=ss.getSheetByName('기수'),r=findRow_(g,no,k);g.getRange(r,5).setValue(m);
    ss.getSheetByName('기록').appendRow([Utilities.formatDate(new Date(),'Asia/Seoul','MM.dd HH:mm'),who,no,k,'방법을 '+m+'(으)로','','']);
    return {ver:bump_()};}finally{lock.releaseLock()}
}
function apiLog(){
  const v=ss_().getSheetByName('기록').getDataRange().getDisplayValues().slice(1).reverse().slice(0,200);
  return v.map(r=>({at:r[0],who:r[1],no:+r[2],k:+r[3],what:r[4],old:r[5]||''}));
}
