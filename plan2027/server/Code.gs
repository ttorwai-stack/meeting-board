/** 2027 연간 연수 일정 조정판 — 데이터 서버 (링크 있으면 누구나 편집) */
const SHEET_ID_KEY='SHEET_ID';
// 화면은 GitHub Pages(meeting-board/plan2027/), 여기는 JSON API만.
const FNS={apiLoad:apiLoad,apiVer:apiVer,apiMove:apiMove,apiMethod:apiMethod,apiLog:apiLog,apiAssign:apiAssign,apiRoster:apiRoster};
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
/** 12.9 사용자 엑셀 반영(8번 ① 1.28~29, 44번 → 44-1 홀수기·44-2 짝수기) + 2027 담당팀·담당자 칸·명단 탭. 한 번만 실행됨 */
function ensure_(ss){
  const P=PropertiesService.getScriptProperties();
  if(+(P.getProperty('MIG')||0)>=2) return;
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(+(P.getProperty('MIG')||0)>=2) return;
    const c=ss.getSheetByName('과정'),g=ss.getSheetByName('기수');
    c.getRange(1,15,1,2).setValues([['2027 담당팀','2027 담당자']]);
    if(!ss.getSheetByName('명단')){const m=ss.insertSheet('명단');m.getRange(1,1,1,2).setValues([['팀','이름']]);m.setFrozenRows(1);}
    c.getRange('B:B').setNumberFormat('@');g.getRange('A:A').setNumberFormat('@');
    const gv=g.getDataRange().getValues();
    const o8=JSON.stringify([['2027-01-26','2027-01-27']]),n8=JSON.stringify([['2027-01-28','2027-01-29']]);
    for(let i=1;i<gv.length;i++){
      if(String(gv[i][0])=='8'&&+gv[i][1]==1){ if(gv[i][2]==o8) g.getRange(i+1,3).setValue(n8); g.getRange(i+1,4).setValue(n8); }
      if(String(gv[i][0])=='44') g.getRange(i+1,1).setValue(+gv[i][1]%2?'44-1':'44-2');
    }
    const cv=c.getDataRange().getValues();
    for(let i=1;i<cv.length;i++) if(String(cv[i][1])=='44'){
      const row=cv[i].slice(0,16);while(row.length<16)row.push('');
      row[1]='44-1';row[6]=5;row[8]=500;c.getRange(i+1,1,1,16).setValues([row]);
      const r2=row.slice();r2[0]=+row[0]+0.5;r2[1]='44-2';c.appendRow(r2);c.getRange(c.getLastRow(),2).setValue('44-2');
      break;
    }
    ss.getSheetByName('기록').appendRow([Utilities.formatDate(new Date(),'Asia/Seoul','MM.dd HH:mm'),'엑셀 반영','8',1,'사용자 엑셀(12.9 15:46) 반영: 8번 ① 1.28~29, 44번을 44-1(홀수기)·44-2(짝수기)로 나눔','','']);
    P.setProperty('MIG','2');bump_();
  }finally{lock.releaseLock()}
}
function apiLoad(){
  const ss=ss_();ensure_(ss);
  const cv=ss.getSheetByName('과정').getDataRange().getValues().slice(1);
  const gv=ss.getSheetByName('기수').getDataRange().getValues().slice(1);
  const by={};
  gv.forEach(r=>{(by[r[0]]=by[r[0]]||[]).push({k:+r[1],segs:JSON.parse(r[2]),orig:JSON.parse(r[3]),m:r[4]||''})});
  const courses=cv.sort((a,b)=>a[0]-b[0]).map(r=>{
    const ks=(by[r[1]]||[]).sort((a,b)=>a.k-b.k);const mOver={};ks.forEach(k=>{if(k.m)mOver[k.k]=k.m});
    return {no:r[1],site:r[2],cat:r[3],cat2:r[4],name:r[5],gi:r[6],hours:String(r[7]),people:+r[8]||0,method:r[9],place:r[10],owner:r[11],note:r[12],long:r[13]=='Y',team:String(r[14]||''),own27:String(r[15]||''),
      mOver:mOver,cohorts:ks.map(k=>({k:k.k,segs:k.segs,orig:k.orig}))};
  });
  const ms=ss.getSheetByName('명단');const roster=ms?ms.getDataRange().getValues().slice(1).filter(r=>r[1]).map(r=>[String(r[0]||''),String(r[1])]):[];
  return {courses:courses,roster:roster,ver:ver_()};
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
function apiAssign(no,team,person,who){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const ss=ss_(),c=ss.getSheetByName('과정');const v=c.getRange(2,2,c.getLastRow()-1,1).getValues();
    let r=-1;for(let i=0;i<v.length;i++)if(String(v[i][0])==String(no)){r=i+2;break}
    if(r<0)throw new Error('과정 없음 '+no);
    const old=c.getRange(r,15,1,2).getValues()[0];
    c.getRange(r,15,1,2).setValues([[team||'',person||'']]);
    ss.getSheetByName('기록').appendRow([Utilities.formatDate(new Date(),'Asia/Seoul','MM.dd HH:mm'),who,no,'','2027 담당: '+((old[0]||'')+' '+(old[1]||'')).trim()+' → '+((team||'')+' '+(person||'')).trim(),'','']);
    return {ver:bump_()};}finally{lock.releaseLock()}
}
function apiRoster(list,who){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const ss=ss_();let m=ss.getSheetByName('명단');if(!m){m=ss.insertSheet('명단');}
    m.clearContents();m.getRange(1,1,1,2).setValues([['팀','이름']]);
    const rows=(list||[]).filter(x=>x&&x[1]).map(x=>[String(x[0]||''),String(x[1])]);
    if(rows.length)m.getRange(2,1,rows.length,2).setValues(rows);
    ss.getSheetByName('기록').appendRow([Utilities.formatDate(new Date(),'Asia/Seoul','MM.dd HH:mm'),who,'','','팀·담당자 명단 '+rows.length+'명으로 고침','','']);
    return {ver:bump_()};}finally{lock.releaseLock()}
}
function apiLog(){
  const v=ss_().getSheetByName('기록').getDataRange().getDisplayValues().slice(1).reverse().slice(0,200);
  return v.map(r=>({at:r[0],who:r[1],no:r[2],k:r[3]===''?'':+r[3],what:r[4],old:r[5]||''}));
}
