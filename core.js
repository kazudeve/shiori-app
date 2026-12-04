"use strict";
/* ============ 定数（仕様書 v4 セクション3の決定値） ============ */
var CHECKED = { UNCHECKED: 0, CHECKED: 1 };
var COMPLETED = { NO: 0, YES: 1 };
var PAYMENT = { UNPAID: 0, PAID: 1 };
var ATTENDANCE = { UNDECIDED: 0, JOIN: 1, ABSENT: 2 };
var PRIORITY = { NORMAL: 0, HIGH: 1 };
var CONTENT_KEYS = ["basic_info","locations","schedule","participants","budget","packing_list","meals","tasks","memo"];
var CONTENT_LABELS = { basic_info:"基本情報", schedule:"スケジュール", packing_list:"持ち物", budget:"費用", participants:"参加者", locations:"場所", tasks:"タスク", meals:"食事", memo:"メモ" };
var PDF_ORDER = ["schedule","participants","locations","packing_list","budget","tasks","meals","memo"];
var AUTOSAVE_KEY = "shiori-mvp-autosave-v1";
var PDF_TEMPLATE_KEY = "shiori-pdf-template-v1";
var PDF_TEMPLATES = [
  { id:"camp", name:"キャンプ", desc:"森の緑から温かい生成りへ流れるグラデーション紙面に、半透明の白い面と焚き火オレンジ。見出しは明朝体で、焚き火のモチーフ。", swatches:["#D9E6D1","#2F4A3C","#6B8F71","#D97D3E"] },
  { id:"resort", name:"リゾート", desc:"空色から砂色、珊瑚の気配へ流れるグラデーション紙面にターコイズと珊瑚色。見出しは字間を広げたゴシックで、椰子の木のモチーフ。", swatches:["#AEE1F2","#FBF4E6","#17A398","#FF7E67"] },
  { id:"retro", name:"レトロポスター", desc:"マスタードから生成りへ流れるグラデーション紙面にレンガ色・マスタード・オリーブ。見出しは明朝体で、太陽と山並みのモチーフ、表紙は二重罫。", swatches:["#F2C76E","#B4552D","#D9A441","#7A8450"] },
  { id:"deep", name:"深海", desc:"アプリの背景テーマ「E. 深海グラデ × ガラス」と同じ世界観。深い青のグラデーション紙面に白〜水色の文字、ガラス風の半透明パネルと波のモチーフ。見出しはゴシック。", swatches:["#0EA5E9","#0369A1","#082F49","#38BDF8"] },
  { id:"aurora", name:"オーロラ", desc:"アプリの背景テーマ「D. オーロラ × ガラス」と同じ世界観。空色〜紫〜ピンクの明るいグラデーション紙面に濃い紺の文字、きらめきのモチーフ。見出しはゴシック。", swatches:["#7DD3FC","#A78BFA","#F9A8D4","#7C3AED"] },
  { id:"nuance", name:"ニュアンス", desc:"アプリの背景テーマ「F. ニュアンス・ミニマル」と同じ世界観。くすみベージュの紙面に白い面と墨色の文字、余白を活かしたミニマルな構成。見出しはゴシック。", swatches:["#E9E1D3","#FFFFFF","#2F2A26","#4C5A50"] },
  { id:"lucia", name:"ルシア", desc:"アプリの背景テーマ「G. ルシア」と同じ世界観。白と水色の水彩に金のラインと白狐のイラストを全面に敷き、白い半透明の面と濃紺の文字、金のきらめきのモチーフ。見出しはゴシック。", swatches:["#F7FAFC","#9CC3E5","#C9A227","#12294D"] }
];
function loadPdfTemplateId(){
  try {
    var v = localStorage.getItem(PDF_TEMPLATE_KEY);
    if (v && PDF_TEMPLATES.some(function(t){ return t.id===v; })) return v;
  } catch(e){}
  return "camp";
}
function savePdfTemplateId(id){
  try { localStorage.setItem(PDF_TEMPLATE_KEY, id); } catch(e){}
}
function pdfTemplateDef(id){
  return PDF_TEMPLATES.filter(function(t){ return t.id===id; })[0] || PDF_TEMPLATES[0];
}
var FONT_URLS = {
  regular: "https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-jp@0.2.3/NotoSansJP_400Regular.ttf",
  bold: "https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-jp@0.2.3/NotoSansJP_700Bold.ttf",
  /* 見出し専用（キャンプ／レトロポスターの明朝体）。本文には使わない */
  minchoBold: "https://cdn.jsdelivr.net/npm/@expo-google-fonts/shippori-mincho@0.2.3/ShipporiMincho_700Bold.ttf"
};

/* ============ サンプル（sample_project.json と同一内容） ============ */
var SAMPLE = {"schemaVersion":1,"project":{"id":"11111111-1111-4111-8111-111111111111","contents":{"basic_info":{"title":"検証用サンプル旅行","subtitle":"技術検証のための架空データ","startDate":"2027-04-10","endDate":"2027-04-11"},"schedule":{"categories":[{"id":"22222222-2222-4222-8222-222222222222","title":"1日目","items":[{"id":"33333333-3333-4333-8333-333333333333","date":"2027-04-10","startTime":"09:00","endTime":"10:30","location":"サンプル駅 改札前","description":"架空の集合場所です。遅刻厳禁。","locationUrl":"","locationId":null},{"id":"44444444-4444-4444-8444-444444444444","date":"2027-04-10","startTime":"12:00","endTime":"13:00","location":"サンプル食堂","description":"","locationUrl":"","locationId":null}]}]},"packing_list":{"categories":[{"id":"55555555-5555-4555-8555-555555555555","title":"共通","items":[{"id":"66666666-6666-4666-8666-666666666666","name":"着替え","note":"","checked":0,"quantity":2,"unit":"セット","assigneeId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"},{"id":"77777777-7777-4777-8777-777777777777","name":"充電器","note":"担当者未選択の例","checked":1,"quantity":1,"unit":"個","assigneeId":null}]}]},"budget":{"categories":[{"id":"88888888-8888-4888-8888-888888888888","title":"交通費","items":[{"id":"99999999-9999-4999-8999-999999999999","name":"電車代（検証用）","amount":10000,"note":"10,000円を3人で割り勘すると 3,334円・3,333円・3,333円 になるはず","payerId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","paymentStatus":1,"splitParticipantIds":["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","cccccccc-cccc-4ccc-8ccc-cccccccccccc"]},{"id":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","name":"対象者未選択の費用（検証用）","amount":3000,"note":"割り勘対象者が未選択と表示されるはず","payerId":null,"paymentStatus":0,"splitParticipantIds":[]}]}]},"participants":{"categories":[{"id":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","title":"全員","items":[{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","name":"検証 太郎","note":"架空の人物です","contact":"","attendanceStatus":1},{"id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","name":"検証 花子","note":"","contact":"","attendanceStatus":1},{"id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","name":"検証 次郎","note":"","contact":"","attendanceStatus":0}]}]},"locations":{"categories":[]},"tasks":{"categories":[{"id":"12121212-1212-4121-8121-121212121212","title":"準備","items":[{"id":"34343434-3434-4343-8343-343434343434","name":"宿の予約確認","assigneeId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","deadline":"2027-04-01","completed":0,"note":""}]}]},"meals":{"categories":[]},"memo":{"categories":[{"id":"56565656-5656-4565-8565-565656565656","title":"自由メモ","items":[{"id":"78787878-7878-4787-8787-787878787878","title":"検証メモ","body":"これは技術検証用の架空メモです。日本語の表示確認に使います。あいうえお、漢字、ー、・、！？などの文字が崩れないか見てください。","priority":0}]}]}}}};

/* ============ 状態 ============ */
var state = {
  data: null,            // {schemaVersion, project}
  fileHandle: null,
  fileName: "",
  driveFileId: null,       // Driveから開いたファイルのID（それ以外は null）
  driveModifiedTime: "",   // Drive側の最終更新時刻（読み込み時点、競合検出用）
  driveCanEdit: null,      // ログイン中ユーザーの編集可否（未判定は null）
  driveViewOnly: false,    // 編集権なしでDriveファイルを開いている状態
  dirty: false,
  readOnly: false,
  activeTab: "basic_info",
  pdfEntries: [],        // {contentType, categoryId, visible}
  pdfBlobUrl: "",
  pdfBytes: null,
  pdfStatus: "",
  pdfBusy: false,
  pdfActive: "",
  expandedItems: {},
  pdfTemplate: "camp",
  budgetDetailOpen: false,
};
/* 新規追加の下書き（確定するまで実データへ入れない）と、追加直後のハイライト対象 */
var draftState = null;
var lastAddedItemId = null;
var lastAddedCatId = null;

function uuid(){
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(c){
    var r = Math.random()*16|0, v = c==="x"? r : (r&0x3|0x8); return v.toString(16);
  });
}
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
function isHttpUrl(s){ return typeof s==="string" && /^https?:\/\//i.test(s.trim()); }
function isRealDate(s){
  if (s==="") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var p=s.split("-"), y=+p[0], m=+p[1], d=+p[2];
  var dt=new Date(Date.UTC(y,m-1,d));
  return dt.getUTCFullYear()===y && dt.getUTCMonth()===m-1 && dt.getUTCDate()===d;
}
function fmtYen(n){ return n==null ? "未入力" : Number(n).toLocaleString("ja-JP")+"円"; }

/* ============ アイテムの初期値（未入力の表現：文字列""／参照null／配列[]／数量・金額null） ============ */
function newItem(contentKey){
  var id = uuid();
  switch(contentKey){
    case "schedule": return {id:id,date:"",startTime:"",endTime:"",location:"",description:"",locationUrl:"",locationId:null};
    case "packing_list": return {id:id,name:"",note:"",checked:0,quantity:null,unit:"",assigneeId:null};
    case "budget": return {id:id,name:"",amount:null,note:"",payerId:null,paymentStatus:0,splitParticipantIds:[]};
    case "participants": return {id:id,name:"",note:"",contact:"",attendanceStatus:0};
    case "locations": return {id:id,name:"",address:"",url:"",note:""};
    case "tasks": return {id:id,name:"",assigneeId:null,deadline:"",completed:0,note:""};
    case "meals": return {id:id,name:"",ingredients:[],note:"",quantity:null,unit:""};
    case "memo": return {id:id,title:"",body:"",priority:0};
  }
  return {id:id};
}
function normalizeItem(contentKey, raw){
  var base = newItem(contentKey); base.id = (raw && raw.id) ? String(raw.id) : uuid();
  var out = Object.assign({}, raw || {}, base);
  // base優先ではなく raw の既存値を優先しつつ不足キーを補う
  out = Object.assign({}, base, raw || {});
  out.id = base.id;
  if (contentKey==="meals" && !Array.isArray(out.ingredients)) out.ingredients = out.ingredients ? [String(out.ingredients)] : [];
  if (contentKey==="budget" && !Array.isArray(out.splitParticipantIds)) out.splitParticipantIds = [];
  if (contentKey==="schedule" && (out.locationId===undefined || out.locationId==="")) out.locationId = null;
  return out;
}
function emptyProject(){
  var contents = { basic_info:{title:"",subtitle:"",startDate:"",endDate:""} };
  CONTENT_KEYS.slice(1).forEach(function(k){ contents[k]={categories:[]}; });
  return { schemaVersion:1, project:{ id: uuid(), contents: contents } };
}
function normalizeData(raw){
  if (!raw || typeof raw!=="object" || !raw.project) throw new Error("プロジェクトデータが見つかりませんでした");
  var version = raw.schemaVersion;
  state.readOnly = (typeof version==="number" && version>1);
  var out = emptyProject();
  out.schemaVersion = 1;
  out.project.id = raw.project.id ? String(raw.project.id) : uuid();
  var src = raw.project.contents || {};
  var bi = src.basic_info || {};
  out.project.contents.basic_info = {
    title: typeof bi.title==="string"? bi.title : "",
    subtitle: typeof bi.subtitle==="string"? bi.subtitle : "",
    startDate: typeof bi.startDate==="string"? bi.startDate : "",
    endDate: typeof bi.endDate==="string"? bi.endDate : ""
  };
  // 未知の基本情報フィールドも保持
  Object.keys(bi).forEach(function(k){ if(!(k in out.project.contents.basic_info)) out.project.contents.basic_info[k]=bi[k]; });
  CONTENT_KEYS.slice(1).forEach(function(k){
    var c = src[k];
    var cats = (c && Array.isArray(c.categories)) ? c.categories : [];
    out.project.contents[k] = { categories: cats.map(function(cat){
      var items = (cat && Array.isArray(cat.items)) ? cat.items : [];
      var ncat = Object.assign({}, cat);
      ncat.id = cat && cat.id ? String(cat.id) : uuid();
      ncat.title = cat && typeof cat.title==="string" ? cat.title : "";
      ncat.items = items.map(function(it){ return normalizeItem(k, it); });
      return ncat;
    })};
  });
  return out;
}
function contents(){ return state.data.project.contents; }
function getCategories(key){ return contents()[key].categories; }

/* ============ 参加者参照 ============ */
function allParticipants(){
  var list = [];
  getCategories("participants").forEach(function(cat){
    cat.items.forEach(function(it){ list.push({id:it.id, name:it.name||"", catTitle:cat.title}); });
  });
  return list;
}
function participantName(id){
  if (id==null) return "未選択";
  var p = allParticipants().filter(function(x){return x.id===id;})[0];
  return p ? (p.name || "（名前未入力）") : "不明な参加者";
}
/* ============ 場所リスト（スケジュール連携用） ============ */
function allLocations(){
  var list = [];
  getCategories("locations").forEach(function(cat){
    cat.items.forEach(function(it){
      list.push({ id:it.id, name:it.name||"", address:it.address||"", url:it.url||"", note:it.note||"", catId:cat.id, catTitle:cat.title||"" });
    });
  });
  return list;
}
function findLocationById(id){
  if (id==null) return null;
  return allLocations().filter(function(x){ return x.id===id; })[0] || null;
}
function findLocationRecord(id){
  if (id==null) return null;
  var found = null;
  getCategories("locations").forEach(function(cat){ cat.items.forEach(function(it){ if (it.id===id) found = it; }); });
  return found;
}
function isItemExpanded(id){ return !!state.expandedItems[id]; }
function setItemExpanded(id, v){ if (v) state.expandedItems[id] = true; else delete state.expandedItems[id]; }
function setAllItemsExpanded(key, v){
  getCategories(key).forEach(function(cat){ cat.items.forEach(function(it){ setItemExpanded(it.id, v); }); });
}
function resolveScheduleLocation(it){
  var loc = it.locationId ? findLocationById(it.locationId) : null;
  if (loc) return { name: loc.name||"", url: loc.url||"", linked: true, loc: loc };
  return { name: it.location||"", url: it.locationUrl||"", linked: false, loc: null, dangling: !!it.locationId };
}
/* ---- 移動アイテム（description は「移動」＋任意の内容で保持し、見出しは自動表示と分ける） ---- */
function isMoveItem(it){
  if (!it || typeof it.description !== "string") return false;
  var d = it.description.trim();
  return d === "移動" || d.indexOf("移動 ") === 0 || d.indexOf("移動　") === 0 || d.indexOf("移動（") === 0 || d.indexOf("移動(") === 0;
}
function moveContent(it){
  if (!isMoveItem(it)) return "";
  return it.description.trim().slice(2).replace(/^[\s　（(：:]+/, "").trim();
}
function moveHeading(cat, idx){
  var next = (cat && typeof idx === "number") ? cat.items[idx + 1] : null;
  if (next){
    var nl = resolveScheduleLocation(next).name;
    if (nl && nl.trim()) return nl.trim() + "に移動";
  }
  return "移動";
}
function findLocationReferences(locId){
  var refs = [];
  getCategories("schedule").forEach(function(cat){ cat.items.forEach(function(it){
    if (it.locationId===locId){
      var when = [it.date, it.startTime].filter(Boolean).join(" ");
      refs.push("スケジュール「"+(cat.title||"無題")+"」の予定「"+(it.description || when || "（内容未入力）")+"」"+(when ? "（"+when+"）" : ""));
    }
  });});
  return refs;
}
function ensureLocationsCategory(){
  var cats = getCategories("locations");
  if (!cats.length){
    cats.push({ id: uuid(), title: "場所リスト", items: [] });
  }
  return cats[0];
}
function findReferences(pid){
  var refs = [];
  getCategories("packing_list").forEach(function(cat){ cat.items.forEach(function(it){
    if (it.assigneeId===pid) refs.push("持ち物「"+(cat.title||"無題")+"」の「"+(it.name||"名称未入力")+"」の担当者");
  });});
  getCategories("tasks").forEach(function(cat){ cat.items.forEach(function(it){
    if (it.assigneeId===pid) refs.push("タスク「"+(cat.title||"無題")+"」の「"+(it.name||"名称未入力")+"」の担当者");
  });});
  getCategories("budget").forEach(function(cat){ cat.items.forEach(function(it){
    if (it.payerId===pid) refs.push("費用「"+(cat.title||"無題")+"」の「"+(it.name||"項目名未入力")+"」の支払者");
    if (Array.isArray(it.splitParticipantIds) && it.splitParticipantIds.indexOf(pid)>=0) refs.push("費用「"+(cat.title||"無題")+"」の「"+(it.name||"項目名未入力")+"」の割り勘対象者");
  });});
  return refs;
}

/* ============ 割り勘（切り捨て＋余りを並び順に1円ずつ） ============ */
function calcSplit(amount, ids){
  if (amount==null || !ids || ids.length===0) return null;
  var n = ids.length, base = Math.floor(amount/n), rest = amount - base*n;
  return ids.map(function(id,i){ return { id:id, share: base + (i<rest?1:0) }; });
}
function budgetTotals(){
  var total = 0, burdens = {};
  getCategories("budget").forEach(function(cat){ cat.items.forEach(function(it){
    if (it.amount!=null) total += it.amount;
    var sp = calcSplit(it.amount, it.splitParticipantIds);
    if (sp) sp.forEach(function(s){ burdens[s.id]=(burdens[s.id]||0)+s.share; });
  });});
  return { total: total, burdens: burdens };
}
/* 清算まとめ：割り勘対象者が未選択の費用は清算に含めない。按分は calcSplit（切り捨て＋端数を対象者順に+1円）を使う */
function budgetSettlement(){
  var totalAll = 0, totalIncluded = 0;
  var paid = {}, burdens = {};
  var excluded = []; // {name, amount, catTitle}
  var includedCount = 0;
  getCategories("budget").forEach(function(cat){ cat.items.forEach(function(it){
    if (it.amount!=null) totalAll += it.amount;
    var sp = calcSplit(it.amount, it.splitParticipantIds);
    if (!sp){
      if (it.amount!=null && it.amount>0) excluded.push({ name: it.name||"（項目名未入力）", amount: it.amount, catTitle: cat.title||"" });
      return;
    }
    includedCount++;
    totalIncluded += it.amount;
    if (it.payerId!=null) paid[it.payerId] = (paid[it.payerId]||0) + it.amount;
    sp.forEach(function(s){ burdens[s.id]=(burdens[s.id]||0)+s.share; });
  });});
  // 行は登録済み参加者の順を基本にし、未知のIDがあれば末尾に足す
  var order = [];
  allParticipants().forEach(function(p){ order.push(p.id); });
  Object.keys(paid).concat(Object.keys(burdens)).forEach(function(id){ if (order.indexOf(id)<0) order.push(id); });
  var rows = order.map(function(id){
    var p = paid[id]||0, b = burdens[id]||0;
    return { id:id, name: participantName(id), paid:p, burden:b, diff:p-b };
  });
  // 貪欲法：差額マイナス（負担超過）がプラス（立替超過）へ払う。送金回数を抑えるため大きい順に突き合わせる
  var debtors = rows.filter(function(r){return r.diff<0;}).map(function(r){return {id:r.id,name:r.name,amt:-r.diff};}).sort(function(a,b){return b.amt-a.amt;});
  var creditors = rows.filter(function(r){return r.diff>0;}).map(function(r){return {id:r.id,name:r.name,amt:r.diff};}).sort(function(a,b){return b.amt-a.amt;});
  var transfers = [];
  var di=0, ci=0;
  while (di<debtors.length && ci<creditors.length){
    var pay = Math.min(debtors[di].amt, creditors[ci].amt);
    if (pay>0) transfers.push({ fromId:debtors[di].id, fromName:debtors[di].name, toId:creditors[ci].id, toName:creditors[ci].name, amount:pay });
    debtors[di].amt -= pay; creditors[ci].amt -= pay;
    if (debtors[di].amt===0) di++;
    if (creditors[ci].amt===0) ci++;
  }
  var allZero = rows.every(function(r){ return r.diff===0; });
  return { totalAll:totalAll, totalIncluded:totalIncluded, rows:rows, transfers:transfers, excluded:excluded, includedCount:includedCount, allZero:allZero };
}
function fmtSignedYen(n){
  if (n>0) return "+"+fmtYen(n);
  if (n<0) return "−"+fmtYen(-n);
  return fmtYen(0);
}

/* ============ 自動保存（localStorageは保険） ============ */
function autosave(){
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state.data));
    document.getElementById("stAuto").textContent = "自動保存："+new Date().toLocaleTimeString("ja-JP")+" に保存";
  } catch(e){ document.getElementById("stAuto").textContent = "自動保存：失敗（容量など）"; }
}
function markDirty(){
  if (draftState) return; // 下書き入力中は実データを汚さない（自動保存もしない）
  state.dirty = true; state.driveSourceClean = false;
  document.getElementById("stDirty").innerHTML = '<span class="dirty">● 未保存の変更があります</span>';
  autosave();
}
var autosaveTimer = null;
function markDirtySoon(){
  if (draftState) return; // 下書き入力中は実データを汚さない（自動保存もしない）
  // 入力途中（inputイベント）用：未保存表示は即時、自動保存は少し待ってまとめる
  state.dirty = true; state.driveSourceClean = false;
  document.getElementById("stDirty").innerHTML = '<span class="dirty">● 未保存の変更があります</span>';
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(autosave, 500);
}
function markClean(){
  state.dirty = false;
  document.getElementById("stDirty").textContent = "";
}
window.addEventListener("beforeunload", function(e){ if (state.dirty){ e.preventDefault(); e.returnValue=""; } });

/* ============ モーダル ============ */
function showModal(title, bodyHtml, buttons){
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = bodyHtml;
  var btns = document.getElementById("modalBtns"); btns.innerHTML = "";
  (buttons||[{label:"閉じる"}]).forEach(function(b){
    var btn = document.createElement("button"); btn.type="button"; btn.textContent=b.label;
    if (b.primary) btn.className="primary";
    btn.addEventListener("click", function(){ closeModal(); if (b.onClick) b.onClick(); });
    btns.appendChild(btn);
  });
  document.getElementById("modalBack").classList.add("open");
}
function closeModal(){ document.getElementById("modalBack").classList.remove("open"); }
document.getElementById("modalBack").addEventListener("click", function(e){ if (e.target===this) closeModal(); });
function confirmModal(title, bodyHtml, onOk){
  showModal(title, bodyHtml, [{label:"キャンセル"},{label:"実行する", primary:true, onClick:onOk}]);
}
