// 미래인재 협의회 회의록 수정의견 서버 (화면은 GitHub Pages, 여기는 데이터만)
// GET  ?gi=8&key=..           → 의견 목록(JSON)
// POST {a:'add'|'del'|'rename', gi, bid, text, name, key, id} (text/plain) → 의견 목록(JSON)
var GI = {'8기': '8', '11기': '11', '13기': '13'};
var HEAD = ['id', '기수', '말풍선', '의견', '이름', '작성키', '시각', '삭제'];

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  try { return json_({ok: true, list: getComments(p.gi, p.key)}); }
  catch (err) { return json_({ok: false, error: String(err)}); }
}

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents || '{}');
    var list;
    if (p.a === 'add') list = addComment(p.gi, p.bid, p.text, p.name, p.key);
    else if (p.a === 'del') list = deleteComment(p.gi, p.id, p.key);
    else if (p.a === 'rename') list = renameAuthor(p.gi, p.name, p.key);
    else list = getComments(p.gi, p.key);
    return json_({ok: true, list: list});
  } catch (err) { return json_({ok: false, error: String(err)}); }
}

function sheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('미래인재 협의회 회의록 수정의견');
    props.setProperty('SHEET_ID', ss.getId());
  }
  var sh = ss.getSheetByName('의견') || ss.insertSheet('의견');
  if (sh.getLastRow() === 0) { sh.appendRow(HEAD); sh.setFrozenRows(1); }
  var d = ss.getSheetByName('Sheet1') || ss.getSheetByName('시트1');
  if (d && ss.getSheets().length > 1) ss.deleteSheet(d);
  return sh;
}

function setup() { var sh = sheet_(); Logger.log(sh.getParent().getUrl()); }

function giKey_(gi) { return GI[gi] || String(gi).replace(/[^0-9]/g, ''); }

function getComments(gi, key) {
  var g = giKey_(gi);
  var sh = sheet_();
  var n = sh.getLastRow();
  if (n < 2) return [];
  var v = sh.getRange(2, 1, n - 1, HEAD.length).getValues();
  var out = [];
  for (var i = 0; i < v.length; i++) {
    var r = v[i];
    if (String(r[1]) !== g || r[7]) continue;
    out.push({id: String(r[0]), bid: String(r[2]), v: String(r[3]), name: String(r[4]),
      t: Utilities.formatDate(new Date(r[6]), 'Asia/Seoul', 'M.d. HH:mm'), mine: !!key && String(r[5]) === String(key)});
  }
  return out;
}

function addComment(gi, bid, text, name, key) {
  text = String(text || '').trim().slice(0, 2000);
  if (!text) return getComments(gi, key);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    sheet_().appendRow([Utilities.getUuid(), giKey_(gi), String(bid).slice(0, 20), text,
      String(name || '').slice(0, 30), String(key || '').slice(0, 60), new Date(), '']);
  } finally { lock.releaseLock(); }
  return getComments(gi, key);
}

function deleteComment(gi, id, key) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = sheet_(); var n = sh.getLastRow();
    if (n >= 2) {
      var v = sh.getRange(2, 1, n - 1, HEAD.length).getValues();
      for (var i = 0; i < v.length; i++) {
        if (String(v[i][0]) === String(id) && String(v[i][5]) === String(key)) {
          sh.getRange(i + 2, 8).setValue(new Date()); break;
        }
      }
    }
  } finally { lock.releaseLock(); }
  return getComments(gi, key);
}

// 같은 작성키(같은 브라우저)로 단 의견의 이름을 모든 기수에서 한꺼번에 바꿈
function renameAuthor(gi, name, key) {
  name = String(name || '').trim().slice(0, 30);
  if (!name || !key) return getComments(gi, key);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = sheet_(); var n = sh.getLastRow();
    if (n >= 2) {
      var rg = sh.getRange(2, 5, n - 1, 2); var v = rg.getValues(); var hit = false;
      for (var i = 0; i < v.length; i++) {
        if (String(v[i][1]) === String(key) && v[i][0] !== name) { v[i][0] = name; hit = true; }
      }
      if (hit) rg.setValues(v);
    }
  } finally { lock.releaseLock(); }
  return getComments(gi, key);
}
