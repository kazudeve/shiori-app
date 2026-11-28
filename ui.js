"use strict";
/* ============ 背景テーマ / ボトムナビ / FAB / その他シート ============ */
var BG_THEME_KEY = "shiori-bg-theme-v1";
var BG_THEMES = [
  { id:"deep", name:"E. 深海グラデ × ガラス", desc:"深い青のグラデーションにすりガラス風カード、シアンのアクセント", prev:"linear-gradient(150deg,#0ea5e9,#0369a1 46%,#082f49)" },
  { id:"aurora", name:"D. オーロラ × ガラス", desc:"空色〜紫〜ピンクの明るいグラデーションに半透明カード", prev:"linear-gradient(150deg,#7dd3fc,#a78bfa 48%,#f9a8d4)" },
  { id:"nuance", name:"F. ニュアンス・ミニマル", desc:"くすみベージュの背景に白カード、墨色の文字", prev:"linear-gradient(160deg,#e9e1d3,#ddd2bf)" }
];
function currentBgTheme(){ var t = document.documentElement.getAttribute("data-theme"); return BG_THEMES.some(function(x){return x.id===t;}) ? t : "deep"; }
function applyBgTheme(id){
  document.documentElement.setAttribute("data-theme", id);
  try { localStorage.setItem(BG_THEME_KEY, id); } catch(e){}
  var list = document.getElementById("themeList");
  if (list){ list.querySelectorAll(".theme-opt").forEach(function(b){ b.classList.toggle("is-selected", b.getAttribute("data-theme-id")===id); }); }
}
var NAV_PRIMARY = [
  { key:"basic_info", label:"基本情報", short:"基本", icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7"/><path d="M6.5 9.5V20h11V9.5"/></svg>' },
  { key:"locations", label:"場所", short:"場所", icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>' },
  { key:"schedule", label:"スケジュール", short:"予定", icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/></svg>' },
  { key:"budget", label:"費用", short:"費用", icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l5 6.2L17 4"/><path d="M12 10.2V20M8.3 13.8h7.4M8.3 16.8h7.4"/></svg>' }
];
var NAV_SECONDARY = [
  { key:"participants", label:"参加者" },
  { key:"packing_list", label:"持ち物" },
  { key:"meals", label:"食事" },
  { key:"tasks", label:"タスク" },
  { key:"memo", label:"メモ" },
  { key:"pdf", label:"PDF出力" }
];
function buildBottomNav(){
  var nav = document.getElementById("bottomNav"); if (!nav) return;
  nav.innerHTML = "";
  NAV_PRIMARY.forEach(function(n){
    var b = document.createElement("button"); b.type = "button";
    b.innerHTML = n.icon + "<span>" + n.short + "</span>";
    b.setAttribute("aria-label", n.label);
    b.setAttribute("aria-selected", state.activeTab===n.key ? "true" : "false");
    b.addEventListener("click", function(){ state.activeTab = n.key; render(); });
    nav.appendChild(b);
  });
  var isSecondary = NAV_SECONDARY.some(function(n){ return n.key===state.activeTab; });
  var mb = document.createElement("button"); mb.type = "button";
  mb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg><span>その他</span>';
  mb.setAttribute("aria-selected", isSecondary ? "true" : "false");
  mb.addEventListener("click", openMoreSheet);
  nav.appendChild(mb);
}
function buildMoreSheet(){
  var list = document.getElementById("moreList"); if (!list) return;
  list.innerHTML = "";
  NAV_SECONDARY.forEach(function(n){
    var b = document.createElement("button"); b.type = "button";
    b.innerHTML = "<span>" + n.label + "</span><span aria-hidden=\"true\">›</span>";
    b.setAttribute("aria-selected", state.activeTab===n.key ? "true" : "false");
    b.addEventListener("click", function(){ state.activeTab = n.key; closeMoreSheet(); render(); });
    list.appendChild(b);
  });
  var tl = document.getElementById("themeList"); if (!tl) return;
  tl.innerHTML = "";
  var cur = currentBgTheme();
  BG_THEMES.forEach(function(t){
    var b = document.createElement("button"); b.type = "button";
    b.className = "theme-opt" + (t.id===cur ? " is-selected" : "");
    b.setAttribute("data-theme-id", t.id);
    b.innerHTML = '<span class="theme-prev" style="background:' + t.prev + '"></span><span><span class="tname">' + t.name + '</span><br><span class="tdesc">' + t.desc + '</span></span>';
    b.addEventListener("click", function(){ applyBgTheme(t.id); });
    tl.appendChild(b);
  });
  if (typeof buildAccountArea === "function") buildAccountArea();
}
function openMoreSheet(){ buildMoreSheet(); document.getElementById("moreBack").classList.add("open"); }
function closeMoreSheet(){ document.getElementById("moreBack").classList.remove("open"); }
document.getElementById("moreBack").addEventListener("click", function(e){ if (e.target===this) closeMoreSheet(); });
document.getElementById("moreClose").addEventListener("click", closeMoreSheet);
function updateFab(){
  var fab = document.getElementById("fabBtn"); if (!fab) return;
  var key = state.activeTab;
  var isContent = CONTENT_KEYS.indexOf(key) >= 0 && key !== "basic_info" && !state.driveViewOnly;
  fab.hidden = !isContent;
  if (isContent) fab.setAttribute("aria-label", (CONTENT_LABELS[key]||"") + "にカテゴリやアイテムを追加");
}
document.getElementById("fabBtn").addEventListener("click", function(){
  var key = state.activeTab;
  if (CONTENT_KEYS.indexOf(key) < 0 || key === "basic_info") return;
  var cats = getCategories(key);
  var bodyHtml = '<button type="button" class="primary fab-add-cat" style="width:100%">＋ カテゴリを追加</button>';
  if (!cats.length){
    bodyHtml += '<p style="margin:.7rem 0 0;font-size:.9rem;color:var(--ink2)">アイテムはカテゴリの中に追加します。先に上のボタンでカテゴリを追加してください。</p>';
  } else if (key === "schedule"){
    bodyHtml += '<p style="margin:.85rem 0 .5rem;font-size:.88rem;font-weight:700">アイテムを追加</p><p style="margin:0 0 .6rem;font-size:.88rem;color:var(--ink2)">追加先のカテゴリと、追加する種類を選んでください。</p><div style="display:flex;flex-direction:column;gap:.6rem">';
    cats.forEach(function(cat, ci){
      bodyHtml += '<div style="border:1px solid var(--line);border-radius:12px;padding:.6rem .7rem"><div style="font-weight:700;margin-bottom:.45rem">' + esc(cat.title||"（カテゴリ名未入力）") + ' <span style="color:var(--ink2);font-size:.82rem;font-weight:500">（' + cat.items.length + '件）</span></div><div style="display:flex;gap:.45rem;flex-wrap:wrap"><button type="button" class="small primary fab-add-sched" data-cat-idx="' + ci + '" style="flex:1 1 140px">予定を追加</button><button type="button" class="small fab-add-move" data-cat-idx="' + ci + '" style="flex:1 1 140px">移動を登録する</button></div></div>';
    });
    bodyHtml += '</div>';
  } else {
    bodyHtml += '<p style="margin:.85rem 0 .5rem;font-size:.88rem;font-weight:700">アイテムを追加</p><p style="margin:0 0 .6rem;font-size:.88rem;color:var(--ink2)">追加先のカテゴリを選んでください。</p><div style="display:flex;flex-direction:column;gap:.45rem">';
    cats.forEach(function(cat, ci){
      bodyHtml += '<button type="button" class="fab-add-item" data-cat-idx="' + ci + '" style="width:100%;text-align:left;display:flex;justify-content:space-between;gap:.6rem"><span>' + esc(cat.title||"（カテゴリ名未入力）") + '</span><span style="color:var(--ink2);font-size:.85rem">' + cat.items.length + '件 ›</span></button>';
    });
    bodyHtml += '</div>';
  }
  showModal((CONTENT_LABELS[key]||"") + "に追加", bodyHtml, [{ label:"キャンセル" }]);
  var modalBody = document.getElementById("modalBody");
  if (!modalBody) return;
  modalBody.querySelectorAll(".fab-add-cat").forEach(function(btn){
    btn.addEventListener("click", function(){
      closeModal();
      openDraftCategorySheet(key);
    });
  });
  modalBody.querySelectorAll(".fab-add-item").forEach(function(btn){
    btn.addEventListener("click", function(){
      var idx = parseInt(btn.getAttribute("data-cat-idx"), 10);
      var cat = getCategories(key)[idx]; if (!cat) return;
      closeModal();
      openDraftItemSheet(key, cat);
    });
  });
  modalBody.querySelectorAll(".fab-add-sched").forEach(function(btn){
    btn.addEventListener("click", function(){
      var idx = parseInt(btn.getAttribute("data-cat-idx"), 10);
      var cat = getCategories(key)[idx]; if (!cat) return;
      closeModal();
      openDraftItemSheet(key, cat);
    });
  });
  modalBody.querySelectorAll(".fab-add-move").forEach(function(btn){
    btn.addEventListener("click", function(){
      var idx = parseInt(btn.getAttribute("data-cat-idx"), 10);
      var cat = getCategories(key)[idx]; if (!cat) return;
      closeModal();
      openDraftMoveSheet(cat);
    });
  });
});
/* ============ アイテム編集ボトムシート（同時に開くのは1つだけ。閉じるとリスト表示に戻る） ============ */
var sheetState = null;
function openItemSheet(key, catId, itemId){
  if (state.driveViewOnly){
    showModal("閲覧モードです", "<p>このDriveファイルへの編集権限がないため、内容の変更はできません。</p>", [{label:"閉じる"}]);
    return;
  }
  sheetState = { key:key, catId:catId, itemId:itemId };
  buildItemSheet();
  var b = document.getElementById("itemSheetBack");
  if (b && sheetState) b.classList.add("open");
}
function closeItemSheet(){
  var was = !!sheetState;
  sheetState = null;
  draftState = null; // 下書きは破棄する（何も追加されない）
  var b = document.getElementById("itemSheetBack");
  if (b) b.classList.remove("open");
  if (was) render();
}
function setSheetMode(mode){
  var del = document.getElementById("itemSheetDelete");
  var close = document.getElementById("itemSheetClose");
  var conf = document.getElementById("itemSheetConfirm");
  var hint = document.getElementById("itemSheetHint");
  if (mode === "draft"){
    if (del) del.hidden = true;
    if (conf) conf.hidden = false;
    if (hint) hint.hidden = false;
    if (close){ close.textContent = "キャンセル"; close.classList.remove("primary"); }
  } else {
    if (del) del.hidden = false;
    if (conf) conf.hidden = true;
    if (hint) hint.hidden = true;
    if (close){ close.textContent = "閉じる"; close.classList.add("primary"); }
  }
}
function resolveSheetItem(){
  if (!sheetState) return null;
  var cats = getCategories(sheetState.key);
  for (var ci=0; ci<cats.length; ci++){
    for (var ii=0; ii<cats[ci].items.length; ii++){
      if (cats[ci].items[ii].id === sheetState.itemId) return { cat:cats[ci], it:cats[ci].items[ii], ii:ii, cats:cats };
    }
  }
  return null;
}
function buildItemSheet(){
  if (!sheetState) return;
  var r = resolveSheetItem();
  if (!r){ closeItemSheet(); return; }
  var key = sheetState.key, cat = r.cat, it = r.it, ii = r.ii;
  var titleEl = document.getElementById("itemSheetTitle");
  var bodyEl = document.getElementById("itemSheetBody");
  if (!titleEl || !bodyEl) return;
  titleEl.textContent = itemSummary(key, it, cat, ii);
  bodyEl.innerHTML = "";
  var grid = el('<div class="grid"></div>');
  buildItemFields(key, it, grid, bodyEl, cat, ii);
  bodyEl.appendChild(grid);
  var moveCatBox = buildMoveToCategoryBox(key, cat, it, ii, r.cats);
  if (moveCatBox) bodyEl.appendChild(moveCatBox);
  if (!bodyEl._wired){
    bodyEl._wired = true;
    bodyEl.addEventListener("input", function(){
      var rr = resolveSheetItem(); var te = document.getElementById("itemSheetTitle");
      if (rr && te && sheetState) te.textContent = itemSummary(sheetState.key, rr.it, rr.cat, rr.ii);
    });
    bodyEl.addEventListener("change", function(){
      var rr = resolveSheetItem(); var te = document.getElementById("itemSheetTitle");
      if (rr && te && sheetState) te.textContent = itemSummary(sheetState.key, rr.it, rr.cat, rr.ii);
      if (sheetState && (sheetState.key === "participants" || sheetState.key === "locations")) render();
    });
  }
  var delBtn = document.getElementById("itemSheetDelete");
  if (delBtn){
    var fresh = delBtn.cloneNode(true);
    delBtn.parentNode.replaceChild(fresh, delBtn);
    fresh.addEventListener("click", function(){ deleteSheetItem(); });
  }
  setSheetMode("edit");
}
function deleteSheetItem(){
  var r = resolveSheetItem(); if (!r || !sheetState) return;
  var key = sheetState.key, cat = r.cat, it = r.it, ii = r.ii;
  if (key==="locations"){
    var lrefs = findLocationReferences(it.id);
    if (lrefs.length){
      showModal("削除できません", "<p>場所「"+esc(it.name||"名称未入力")+"」は次の予定で参照されているため削除できません。先にスケジュール側で参照を外してください。</p><ul>"+lrefs.map(function(x){return "<li>"+esc(x)+"</li>";}).join("")+"</ul>", [{label:"閉じる"}]);
      return;
    }
  }
  if (key==="participants"){
    var refs = findReferences(it.id);
    if (refs.length){
      showModal("削除できません", "<p>「"+esc(it.name||"名前未入力")+"」は次の場所で参照されているため削除できません。先に参照を外してください。</p><ul>"+refs.map(function(x){return "<li>"+esc(x)+"</li>";}).join("")+"</ul>", [{label:"閉じる"}]);
      return;
    }
  }
  confirmModal("アイテムの削除", "<p>「"+esc(itemSummary(key,it,cat,ii))+"」を削除します。よろしいですか？</p>",
    function(){ cat.items.splice(ii,1); closeItemSheet(); markDirty(); render(); });
}
/* ============ 新規追加：下書き→確定（キャンセルで何も残らない） ============ */
var DRAFT_REQUIRED = { packing_list:["name","名称"], budget:["name","項目名"], participants:["name","名前"], locations:["name","名称"], tasks:["name","タスク名"], meals:["name","料理名"], memo:["title","見出し"] };
function draftCategory(){
  if (!draftState || draftState.type!=="item") return null;
  return getCategories(draftState.key).filter(function(c){ return c.id===draftState.catId; })[0] || null;
}
function draftValidation(){
  if (!draftState) return { ok:true, reason:"" };
  if (draftState.type==="category"){
    return (draftState.name||"").trim() ? { ok:true, reason:"" } : { ok:false, reason:"カテゴリ名を入力すると「追加する」が押せます" };
  }
  var key = draftState.key, it = draftState.item;
  if (key==="schedule"){
    if (isMoveItem(it)) return { ok:true, reason:"" };
    var hasLoc = (it.location||"").trim().length>0;
    var hasDesc = (it.description||"").trim().length>0;
    return (hasLoc||hasDesc) ? { ok:true, reason:"" } : { ok:false, reason:"場所か内容のどちらかを入力すると「追加する」が押せます" };
  }
  var req = DRAFT_REQUIRED[key];
  if (req){
    var v = String(it[req[0]]==null?"":it[req[0]]).trim();
    return v ? { ok:true, reason:"" } : { ok:false, reason:"「"+req[1]+"」を入力すると「追加する」が押せます" };
  }
  return { ok:true, reason:"" };
}
function updateDraftValidation(){
  if (!draftState) return;
  var v = draftValidation();
  var conf = document.getElementById("itemSheetConfirm");
  var hint = document.getElementById("itemSheetHint");
  if (conf) conf.disabled = !v.ok;
  if (hint) hint.textContent = v.ok ? "入力が終わったら「追加する」で確定します。キャンセルすると何も追加されません。" : v.reason;
}
function wireDraftBody(){
  var bodyEl = document.getElementById("itemSheetBody");
  if (!bodyEl || bodyEl._draftWired) return;
  bodyEl._draftWired = true;
  function onEvt(){
    if (!draftState || draftState.type!=="item") return;
    var cat = draftCategory();
    var te = document.getElementById("itemSheetTitle");
    if (cat && te) te.textContent = itemSummary(draftState.key, draftState.item, cat, cat.items.length);
    updateDraftValidation();
  }
  bodyEl.addEventListener("input", onEvt);
  bodyEl.addEventListener("change", onEvt);
}
function focusDraftFirst(){
  setTimeout(function(){
    var bodyEl = document.getElementById("itemSheetBody");
    var f = bodyEl ? bodyEl.querySelector("input, textarea, select") : null;
    if (f){ try { f.focus({ preventScroll:true }); } catch(e){ f.focus(); } }
  }, 90);
}
function buildDraftSheet(){
  if (!draftState) return;
  var titleEl = document.getElementById("itemSheetTitle");
  var bodyEl = document.getElementById("itemSheetBody");
  if (!titleEl || !bodyEl) return;
  bodyEl.innerHTML = "";
  setSheetMode("draft");
  if (draftState.type==="category"){
    titleEl.textContent = (CONTENT_LABELS[draftState.key]||"") + "：カテゴリを追加";
    var wrap = el('<div class="grid"><label class="fl wide">カテゴリ名（必須）<input type="text" placeholder="例：1日目"></label></div>');
    var inp = wrap.querySelector("input");
    inp.addEventListener("input", function(){ if (draftState) draftState.name = inp.value; updateDraftValidation(); });
    bodyEl.appendChild(wrap);
  } else {
    var cat = draftCategory();
    if (!cat){ draftState = null; return; }
    var it = draftState.item;
    titleEl.textContent = itemSummary(draftState.key, it, cat, cat.items.length);
    var grid = el('<div class="grid"></div>');
    buildItemFields(draftState.key, it, grid, bodyEl, cat, cat.items.length);
    bodyEl.appendChild(grid);
    if (draftState.key==="schedule" && !isMoveItem(it)){
      bodyEl.appendChild(el('<p class="sync-note">場所リストとの連携は、追加したあとにアイテムを開いて設定できます。</p>'));
    }
  }
  wireDraftBody();
  updateDraftValidation();
}
function openDraftItemSheet(key, cat, preset){
  draftState = { type:"item", key:key, catId:cat.id, item: preset || newItem(key) };
  sheetState = null;
  buildDraftSheet();
  if (!draftState) return;
  var b = document.getElementById("itemSheetBack");
  if (b) b.classList.add("open");
  focusDraftFirst();
}
function openDraftMoveSheet(cat){
  var it = newItem("schedule");
  it.description = "移動";
  var d = "";
  try { d = contents().basic_info.startDate || ""; } catch(e){}
  cat.items.forEach(function(x){ if (x.date) d = x.date; });
  it.date = d;
  openDraftItemSheet("schedule", cat, it);
}
function openDraftCategorySheet(key){
  draftState = { type:"category", key:key, name:"" };
  sheetState = null;
  buildDraftSheet();
  var b = document.getElementById("itemSheetBack");
  if (b) b.classList.add("open");
  focusDraftFirst();
}
function highlightLastAdded(){
  var sel = lastAddedItemId ? '[data-item-id="'+lastAddedItemId+'"]' : (lastAddedCatId ? '[data-cat-id="'+lastAddedCatId+'"]' : null);
  if (!sel) return;
  setTimeout(function(){
    var node = document.querySelector(sel);
    if (node){
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      try { node.scrollIntoView({ block:"center", behavior: reduce ? "auto" : "smooth" }); } catch(e){ node.scrollIntoView(); }
    }
  }, 60);
  setTimeout(function(){
    document.querySelectorAll(".just-added").forEach(function(n){ n.classList.remove("just-added"); });
    lastAddedItemId = null; lastAddedCatId = null;
  }, 3600);
}
function confirmDraft(){
  if (!draftState) return;
  if (!draftValidation().ok){ updateDraftValidation(); return; }
  var b = document.getElementById("itemSheetBack");
  if (draftState.type==="category"){
    var nc = { id: uuid(), title: draftState.name.trim(), items: [] };
    getCategories(draftState.key).push(nc);
    lastAddedCatId = nc.id; lastAddedItemId = null;
    draftState = null;
    if (b) b.classList.remove("open");
    markDirty(); render(); highlightLastAdded();
    return;
  }
  var cat = draftCategory();
  if (!cat){ draftState = null; if (b) b.classList.remove("open"); return; }
  cat.items.push(draftState.item);
  lastAddedItemId = draftState.item.id; lastAddedCatId = null;
  draftState = null;
  if (b) b.classList.remove("open");
  markDirty(); render(); highlightLastAdded();
}
document.getElementById("itemSheetConfirm").addEventListener("click", confirmDraft);
document.getElementById("itemSheetBack").addEventListener("click", function(e){ if (e.target===this) closeItemSheet(); });
document.getElementById("itemSheetClose").addEventListener("click", closeItemSheet);
document.getElementById("itemSheetCloseX").addEventListener("click", closeItemSheet);
var _renderBase = render;
render = function(){ _renderBase(); buildBottomNav(); updateFab(); if (sheetState) buildItemSheet(); };
buildBottomNav(); updateFab();
