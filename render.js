"use strict";
/* ============ 描画 ============ */
var TABS = CONTENT_KEYS.concat(["pdf"]);
function buildTabs(){
  var nav = document.getElementById("tabs"); nav.innerHTML = "";
  TABS.forEach(function(k){
    var b = document.createElement("button"); b.type="button"; b.setAttribute("role","tab");
    b.textContent = k==="pdf" ? "PDF出力" : CONTENT_LABELS[k];
    b.setAttribute("aria-selected", state.activeTab===k ? "true":"false");
    b.addEventListener("click", function(){ state.activeTab=k; render(); });
    nav.appendChild(b);
  });
}
function render(){
  buildTabs();
  renderHeaderOnly();
  var main = document.getElementById("main"); main.innerHTML = "";
  var banner = document.getElementById("banner");
  document.body.classList.toggle("view-only", !!state.driveViewOnly);
  if (state.readOnly){
    banner.hidden = false;
    banner.textContent = "このファイルは新しい形式（schemaVersion が 1 より大きい）です。データを壊さないため、編集・保存はできません。アプリの更新版で開いてください。";
  } else if (state.driveViewOnly){
    banner.hidden = false;
    banner.textContent = "閲覧モードです。このDriveファイルへの編集権限がないため、内容の変更はできません。";
  } else if (!contents().basic_info.title.trim()){
    banner.hidden = false;
    banner.textContent = "基本情報のタイトルが未入力です。タイトルだけは必須です（他の項目は空でも保存できます）。";
  } else { banner.hidden = true; }
  TABS.forEach(function(k){
    var sec = document.createElement("section");
    sec.className = "panel" + (state.activeTab===k ? " active":"");
    if (k==="pdf") renderPdfPanel(sec);
    else if (k==="basic_info") renderBasic(sec);
    else renderContent(sec, k);
    main.appendChild(sec);
  });
  var fs = main.querySelector("fieldset");
  if (state.readOnly){ main.querySelectorAll("fieldset").forEach(function(f){ f.disabled = true; }); }
}
function el(html){ var d=document.createElement("div"); d.innerHTML=html; return d.firstElementChild; }
function move(arr, idx, dir){
  var j = idx+dir; if (j<0 || j>=arr.length) return false;
  var t = arr[idx]; arr[idx]=arr[j]; arr[j]=t; return true;
}

/* ---- 基本情報 ---- */
function renderBasic(sec){
  var bi = contents().basic_info;
  sec.appendChild(el('<h2 class="ptitle">基本情報</h2>'));
  sec.appendChild(el('<p class="hint">タイトルのみ必須です。日付は欄をタップ／クリックして選択してください（保存形式は YYYY-MM-DD です）。</p>'));
  var fs = document.createElement("fieldset");
  var card = el('<div class="card"><div class="grid"></div></div>');
  var grid = card.querySelector(".grid");
  grid.appendChild(fieldText("タイトル（必須）", bi.title, function(v){ bi.title=v; }, "wide"));
  grid.appendChild(fieldText("サブタイトル", bi.subtitle, function(v){ bi.subtitle=v; }, "wide"));
  grid.appendChild(fieldDate("開始日", bi.startDate, function(v){ bi.startDate=v; }));
  grid.appendChild(fieldDate("終了日", bi.endDate, function(v){ bi.endDate=v; }));
  fs.appendChild(card); sec.appendChild(fs);
}
function fieldText(label, value, onChange, cls){
  var l = el('<label class="fl'+(cls?" "+cls:"")+'">'+esc(label)+'<input type="text"></label>');
  var inp = l.querySelector("input"); inp.value = value||"";
  inp.addEventListener("input", function(){ onChange(inp.value); markDirtySoon(); renderHeaderOnly(); });
  inp.addEventListener("change", function(){ onChange(inp.value); markDirty(); renderHeaderOnly(); });
  return l;
}
function fieldArea(label, value, onChange, cls){
  var l = el('<label class="fl'+(cls?" "+cls:"")+'">'+esc(label)+'<textarea></textarea></label>');
  var inp = l.querySelector("textarea"); inp.value = value||"";
  inp.addEventListener("input", function(){ onChange(inp.value); markDirtySoon(); });
  inp.addEventListener("change", function(){ onChange(inp.value); markDirty(); });
  return l;
}
function fieldDate(label, value, onChange){
  var wrap = el('<div></div>');
  var l = el('<label class="fl">'+esc(label)+'<input type="date"></label>');
  var inp = l.querySelector("input"); inp.value = value||"";
  var msg = el('<div class="warn-text" style="font-size:.8rem"></div>');
  inp.addEventListener("change", function(){
    var v = inp.value;
    if (v && !isRealDate(v)){ msg.textContent = "実在しない日付です"; return; }
    msg.textContent = ""; onChange(v); markDirty();
  });
  wrap.appendChild(l); wrap.appendChild(msg); return wrap;
}
function fieldTime(label, value, onChange){
  var l = el('<label class="fl">'+esc(label)+'<input type="time"></label>');
  var inp = l.querySelector("input"); inp.value = value||"";
  inp.addEventListener("change", function(){ onChange(inp.value); markDirty(); });
  return l;
}
function fieldNumber(label, value, onChange, opts){
  opts = opts || {};
  var l = el('<label class="fl">'+esc(label)+'<input type="number" step="1" min="0"></label>');
  var inp = l.querySelector("input"); inp.value = value==null ? "" : value;
  var msg = el('<div class="warn-text" style="font-size:.8rem"></div>'); l.appendChild(msg);
  inp.addEventListener("change", function(){
    var v = inp.value.trim();
    if (v===""){ msg.textContent=""; onChange(null); markDirty(); return; }
    var n = Number(v);
    if (!isFinite(n) || n<0 || (opts.integer && Math.floor(n)!==n)){ msg.textContent = opts.integer ? "0以上の整数で入力してください" : "0以上の数値で入力してください"; return; }
    msg.textContent=""; onChange(n); markDirty();
  });
  return l;
}
function fieldSelect(label, value, options, onChange){
  var l = el('<label class="fl">'+esc(label)+'<select></select></label>');
  var sel = l.querySelector("select");
  options.forEach(function(o){
    var op = document.createElement("option"); op.value = String(o.value); op.textContent = o.label; sel.appendChild(op);
  });
  sel.value = String(value);
  sel.addEventListener("change", function(){ onChange(sel.value); markDirty(); });
  return l;
}
function participantOptions(includeNoneLabel){
  var opts = [{value:"", label: includeNoneLabel || "未選択"}];
  allParticipants().forEach(function(p){ opts.push({value:p.id, label:p.name||"（名前未入力）"}); });
  return opts;
}
function fieldParticipant(label, value, onChange){
  var opts = participantOptions();
  if (value!=null && !opts.some(function(o){return o.value===value;})){
    opts.push({value:value, label:"不明な参加者"});
  }
  return fieldSelect(label, value==null?"":value, opts, function(v){ onChange(v===""?null:v); });
}
function renderHeaderOnly(){
  var t = contents().basic_info.title || "";
  var elp = document.getElementById("hdrProjTitle");
  if (elp){ elp.textContent = t || "（タイトル未入力）"; elp.title = t; }
}

/* ---- カテゴリ／アイテム共通 ---- */
function itemSummary(key, it, cat, idx){
  switch(key){
    case "schedule": {
      var when = [it.date, (it.startTime||"")+(it.endTime?"〜"+it.endTime:"")].filter(Boolean).join(" ");
      if (isMoveItem(it)){
        return [moveHeading(cat, idx), when, moveContent(it)].filter(Boolean).join(" ｜ ") || "移動";
      }
      var rl = resolveScheduleLocation(it);
      if (rl.name) return [rl.name, when, it.description].filter(Boolean).join(" ｜ ");
      return [it.description, when].filter(Boolean).join(" ｜ ") || "（未入力の予定）";
    }
    case "packing_list": {
      var q = it.quantity!=null ? "　"+it.quantity+(it.unit||"") : "";
      return (it.name || "（名称未入力）") + q + "　["+((it.checked===1)?"チェック済み":"未チェック")+"]";
    }
    case "budget": return (it.name || "（項目名未入力）") + (it.amount!=null ? "　"+fmtYen(it.amount) : "　金額未入力") + "　["+((it.paymentStatus===1)?"支払済み":"未払い")+"]";
    case "participants": return (it.name || "（名前未入力）") + "　["+["未定","参加","欠席"][it.attendanceStatus||0]+"]";
    case "locations": return (it.name || "（名称未入力）") + (it.address ? "　"+it.address : "");
    case "tasks": return (it.name || "（タスク名未入力）") + "　["+((it.completed===1)?"完了":"未完了")+"]" + (it.deadline ? "　期限："+it.deadline : "");
    case "meals": {
      var q2 = it.quantity!=null ? "　"+it.quantity+(it.unit||"") : "";
      return (it.name || "（料理名未入力）") + q2;
    }
    case "memo": return ((it.priority===1)?"【重要】":"") + (it.title || "（見出し未入力）");
  }
  return "";
}
function itemSummaryHtml(key, it, cat, idx){
  if (key !== "schedule") return esc(itemSummary(key, it));
  var timeRange = (it.startTime||"") + (it.endTime ? "〜"+it.endTime : "");
  var lines = [];
  if (isMoveItem(it)){
    lines.push('<span class="sl-main">'+esc(moveHeading(cat, idx))+'</span>');
    if (it.date) lines.push('<span class="sl-sub">'+esc(it.date)+'</span>');
    if (timeRange) lines.push('<span class="sl-sub">'+esc(timeRange)+'</span>');
    var mc = moveContent(it);
    if (mc) lines.push('<span class="sl-sub">'+esc(mc)+'</span>');
    return '<span class="item-summary-lines">'+lines.join("")+'</span>';
  }
  var rl = resolveScheduleLocation(it);
  lines.push('<span class="sl-main">'+esc(rl.name || it.description || "（未入力の予定）")+'</span>');
  if (it.date) lines.push('<span class="sl-sub">'+esc(it.date)+'</span>');
  if (timeRange) lines.push('<span class="sl-sub">'+esc(timeRange)+'</span>');
  if (rl.name && it.description) lines.push('<span class="sl-sub">'+esc(it.description)+'</span>');
  if (!it.date && !timeRange && !rl.name && !it.description) lines.length = 0, lines.push('<span class="sl-main">（未入力の予定）</span>');
  return '<span class="item-summary-lines">'+lines.join("")+'</span>';
}
function renderContent(sec, key){
  sec.appendChild(el('<h2 class="ptitle">'+esc(CONTENT_LABELS[key])+'</h2>'));
  if (key==="budget"){
    var st = budgetSettlement();
    var budgetOpen = !!state.budgetDetailOpen;
    var sh = '<div class="settle"><h3>清算まとめ</h3>';
    sh += '<p class="settle-total">全員の合計金額：<b>'+fmtYen(st.totalAll)+'</b></p>';
    sh += '<button type="button" class="settle-toggle" aria-expanded="'+(budgetOpen?"true":"false")+'" aria-controls="budgetSettleDetail">'+(budgetOpen?"詳細を閉じる ▲":"詳細を開く ▼")+'</button>';
    sh += '<div class="settle-detail" id="budgetSettleDetail"'+(budgetOpen?"":" hidden")+'>';
    if (st.excluded.length) sh += '<p class="settle-note" style="margin-top:0">うち清算対象の合計（割り勘対象者が選択された費用のみ）：'+fmtYen(st.totalIncluded)+'</p>';
    if (st.includedCount===0){
      sh += '<p>割り勘対象者が選択された費用はまだありません。費用の「割り勘対象者」を選ぶと、ここに各人の合計と清算リストが表示されます。</p>';
    } else {
      sh += '<h4>各人の合計金額</h4>';
      sh += '<table class="settle-person"><thead><tr><th>参加者</th><th class="num">支払った合計</th><th class="num">負担する合計</th><th class="num">差額</th></tr></thead><tbody>';
      st.rows.forEach(function(r){
        var dcls = r.diff>0 ? " diff-pos" : (r.diff<0 ? " diff-neg" : "");
        var dnote = r.diff>0 ? "（受け取る）" : (r.diff<0 ? "（払う）" : "");
        sh += '<tr><td class="pname">'+esc(r.name)+'</td>'
          + '<td class="num" data-label="支払った合計">'+fmtYen(r.paid)+'</td>'
          + '<td class="num" data-label="負担する合計">'+fmtYen(r.burden)+'</td>'
          + '<td class="num'+dcls+'" data-label="差額">'+fmtSignedYen(r.diff)+(dnote?' <span style="font-size:.8rem">'+dnote+'</span>':'')+'</td></tr>';
      });
      sh += '</tbody></table>';
      sh += '<p class="settle-note">差額＝支払った合計 − 負担する合計。負担する合計は、割り勘対象者に選ばれた費用を按分した合計です。</p>';
      sh += '<h4>誰が誰にいくら払うか</h4>';
      if (st.allZero || !st.transfers.length){
        sh += '<p class="ok-text">清算は不要です</p><p class="settle-note">全員の差額が0円のため、誰から誰への支払いも発生しません。</p>';
      } else {
        sh += '<ul class="transfer-list">';
        st.transfers.forEach(function(tr){
          sh += '<li><span>'+esc(tr.fromName)+' → '+esc(tr.toName)+'</span><span class="t-amt">'+fmtYen(tr.amount)+'</span></li>';
        });
        sh += '</ul>';
        sh += '<p class="settle-note">送金回数が少なくなるよう、差額の大きい人同士から組み合わせています。</p>';
      }
    }
    if (st.excluded.length){
      sh += '<h4>清算に含まれない費用</h4>';
      sh += '<p class="settle-note" style="margin-top:0">割り勘対象者が未選択のため、下の費用は上の合計（清算対象）には含まれていません。全員の合計金額には含まれています。</p>';
      sh += '<ul class="excluded-list">';
      st.excluded.forEach(function(x){ sh += '<li>'+esc(x.name)+(x.catTitle?'（'+esc(x.catTitle)+'）':'')+'：'+fmtYen(x.amount)+'</li>'; });
      sh += '</ul>';
    }
    sh += '</div></div>';
    var settleEl = el(sh);
    var settleToggle = settleEl.querySelector(".settle-toggle");
    var settleDetail = settleEl.querySelector(".settle-detail");
    if (settleToggle && settleDetail){
      settleToggle.addEventListener("click", function(){
        state.budgetDetailOpen = !state.budgetDetailOpen;
        var open = !!state.budgetDetailOpen;
        settleDetail.hidden = !open;
        settleToggle.setAttribute("aria-expanded", open ? "true" : "false");
        settleToggle.textContent = open ? "詳細を閉じる ▲" : "詳細を開く ▼";
      });
    }
    sec.appendChild(settleEl);
  }
  if (key==="participants"){
    sec.appendChild(el('<p class="hint">参加者は、持ち物・タスクの担当者、費用の支払者・割り勘対象者の選択肢になります。参照中の参加者は削除できません。</p>'));
  }
  if (key==="schedule"){
    sec.appendChild(el('<p class="hint">場所は自由入力のほか、「場所」タブに登録した場所を選んで参照できます。連携中の予定では、場所名とURLをこの画面から変更でき、場所リスト側にも即時に反映されます（同期）。自由入力に戻すときは連携欄で「自由入力（連携しない）」を選んでください。</p>'));
  }
  if (key==="locations"){
    sec.appendChild(el('<p class="hint">ここで名称・URLを変更すると、この場所を参照しているスケジュールの予定すべてに即時に反映されます。スケジュール側の連携中の予定から名称・URLを変更した場合も、ここに反映されます。参照されている場所は削除できません（参照中の予定が表示されます）。</p>'));
  }
  var fs = document.createElement("fieldset");
  var cats = getCategories(key);
  cats.forEach(function(cat, ci){ fs.appendChild(renderCategory(key, cat, ci, cats)); });
  if (!cats.length) fs.appendChild(el('<p class="empty">カテゴリがまだありません。右下の＋ボタンから追加してください。</p>'));
  sec.appendChild(fs);
}
function renderCategory(key, cat, ci, cats){
  var card = el('<div class="card"></div>');
  card.setAttribute("data-cat-id", cat.id);
  if (lastAddedCatId && lastAddedCatId===cat.id) card.classList.add("just-added");
  var head = el('<div class="cat-head"></div>');
  var titleInp = el('<input class="cat-title" type="text" placeholder="カテゴリ名（例：1日目）" aria-label="カテゴリ名">');
  titleInp.value = cat.title||"";
  titleInp.addEventListener("input", function(){ cat.title = titleInp.value; markDirtySoon(); });
  titleInp.addEventListener("change", function(){ cat.title = titleInp.value; markDirty(); });
  head.appendChild(titleInp);
  head.appendChild(smallBtn("↑", "カテゴリを上へ", function(){ if(move(cats,ci,-1)){markDirty();render();} }, ci===0));
  head.appendChild(smallBtn("↓", "カテゴリを下へ", function(){ if(move(cats,ci,1)){markDirty();render();} }, ci===cats.length-1));
  head.appendChild(smallBtn("削除", "カテゴリを削除", function(){
    if (key==="locations"){
      var blocked = [];
      cat.items.forEach(function(locIt){ var r = findLocationReferences(locIt.id); if (r.length) blocked.push("場所「"+(locIt.name||"名称未入力")+"」は "+r.length+" 件の予定から参照されています"); });
      if (blocked.length){ showModal("カテゴリを削除できません", "<p>参照されている場所が含まれているため、このカテゴリは削除できません。先にスケジュール側で参照を外してください。</p><ul>"+blocked.map(function(r){return "<li>"+esc(r)+"</li>";}).join("")+"</ul>", [{label:"閉じる"}]); return; }
    }
    if (key==="participants"){
      var pblocked = [];
      cat.items.forEach(function(pIt){ var r2 = findReferences(pIt.id); if (r2.length) pblocked.push("参加者「"+(pIt.name||"名前未入力")+"」は "+r2.length+" 件から参照されています"); });
      if (pblocked.length){ showModal("カテゴリを削除できません", "<p>参照されている参加者が含まれているため、このカテゴリは削除できません。先に参照を外してください。</p><ul>"+pblocked.map(function(r){return "<li>"+esc(r)+"</li>";}).join("")+"</ul>", [{label:"閉じる"}]); return; }
    }
    confirmModal("カテゴリの削除", "<p>カテゴリ「"+esc(cat.title||"無題")+"」と中のアイテム "+cat.items.length+" 件を削除します。よろしいですか？</p>",
      function(){ cats.splice(ci,1); markDirty(); render(); });
  }));
  card.appendChild(head);
  if (key==="schedule"){
    var sortBtn = el('<button type="button" class="small">日付・時刻順に並び替え</button>');
    sortBtn.addEventListener("click", function(){
      cat.items.sort(function(a,b){
        var ka = (a.date||"9999")+" "+(a.startTime||"99:99"), kb = (b.date||"9999")+" "+(b.startTime||"99:99");
        return ka<kb?-1:ka>kb?1:0;
      });
      markDirty(); render();
      showModal("並び替え完了", "<p>このカテゴリの予定を日付・時刻順に並び替えました。</p>", [{label:"閉じる"}]);
    });
    card.appendChild(sortBtn);
  }
  cat.items.forEach(function(it, ii){ card.appendChild(renderItem(key, cat, it, ii, cats)); });
  if (!cat.items.length) card.appendChild(el('<p class="empty">アイテムがまだありません。右下の＋ボタンから追加できます。</p>'));
  return card;
}
function smallBtn(label, title, onClick, disabled){
  var b = el('<button type="button" class="small">'+esc(label)+'</button>');
  b.title = title; if (disabled) b.disabled = true;
  b.addEventListener("click", onClick); return b;
}
function buildMoveToCategoryBox(key, cat, it, ii, cats){
  if (!cats || cats.length < 2) return null;
  var wrap = el('<div class="move-cat-box"></div>');
  wrap.appendChild(el('<span class="mc-label">別のカテゴリへ移動（移動先の末尾に追加されます）</span>'));
  var sel = document.createElement("select");
  sel.setAttribute("aria-label", "移動先のカテゴリ");
  cats.forEach(function(c){
    if (c.id === cat.id) return;
    var op = document.createElement("option");
    op.value = c.id;
    op.textContent = (c.title || "（カテゴリ名未入力）") + "（" + c.items.length + "件）";
    sel.appendChild(op);
  });
  if (!sel.options.length) return null;
  sel.addEventListener("change", function(e){ e.stopPropagation(); });
  sel.addEventListener("click", function(e){ e.stopPropagation(); });
  wrap.appendChild(sel);
  var btn = el('<button type="button" class="small">別のカテゴリへ移動</button>');
  btn.addEventListener("click", function(){
    var dest = cats.filter(function(c){ return c.id === sel.value; })[0];
    if (!dest || dest.id === cat.id) return;
    cat.items.splice(ii, 1);
    dest.items.push(it);
    if (typeof closeItemSheet === "function") closeItemSheet();
    markDirty(); render();
  });
  wrap.appendChild(btn);
  return wrap;
}
function renderItem(key, cat, it, ii, cats){
  var box = el('<div class="item is-collapsed"></div>');
  box.setAttribute("data-item-id", it.id);
  if (lastAddedItemId && lastAddedItemId===it.id) box.classList.add("just-added");
  var head = el('<div class="item-head"></div>');
  var toggle = el('<button type="button" class="item-toggle" aria-haspopup="dialog"><span class="chev">▶</span><span class="isum"></span></button>');
  var inameEl = toggle.querySelector(".isum");
  inameEl.innerHTML = itemSummaryHtml(key, it, cat, ii);
  toggle.addEventListener("click", function(){ openItemSheet(key, cat.id, it.id); });
  head.appendChild(toggle);
  var orderBtns = el('<span class="order-btns"></span>');
  orderBtns.appendChild(smallBtn("↑","上へ", function(){ if(move(cat.items,ii,-1)){markDirty();render();} }, ii===0));
  orderBtns.appendChild(smallBtn("↓","下へ", function(){ if(move(cat.items,ii,1)){markDirty();render();} }, ii===cat.items.length-1));
  head.appendChild(orderBtns);
  box.appendChild(head);
  return box;
}
function buildLocationLinkBox(it){
  var resolved = resolveScheduleLocation(it);
  var box = el('<div class="link-box wide"></div>');
  box.appendChild(el('<div class="lb-title">場所リストとの連携（同期）</div>'));
  var locs = allLocations();
  var row1 = el('<div class="lb-row"></div>');
  var sel = document.createElement("select");
  sel.setAttribute("aria-label", "登録済みの場所から選ぶ");
  var opt0 = document.createElement("option"); opt0.value = ""; opt0.textContent = "自由入力（連携しない）";
  sel.appendChild(opt0);
  locs.forEach(function(loc){
    var op = document.createElement("option"); op.value = loc.id;
    op.textContent = (loc.name || "（名称未入力）") + (loc.catTitle ? "（" + loc.catTitle + "）" : "");
    sel.appendChild(op);
  });
  sel.value = resolved.linked ? it.locationId : "";
  sel.addEventListener("change", function(){
    it.locationId = sel.value ? sel.value : null;
    // 連携を外したときは、表示されていた解決値を自由入力として引き継ぐ（入力が消えたように見せない）
    if (!it.locationId && resolved.linked){
      it.location = resolved.name;
      it.locationUrl = resolved.url;
    }
    markDirty(); render();
  });
  row1.appendChild(sel);
  box.appendChild(row1);
  if (resolved.linked){
    box.appendChild(el('<div class="linked-note">連携中：<b>'+esc(resolved.name || "（名称未入力）")+'</b>'+(resolved.url ? '<br>URL：'+esc(resolved.url) : '<br>URL：未入力')+'<br>上の「場所」欄と「場所のリンク」欄は参照先と同期しています。ここで変更すると場所リストと、同じ場所を参照している予定すべてに即時反映されます。</div>'));
  } else if (resolved.dangling){
    box.appendChild(el('<div class="linked-note warn-text">参照先の場所が見つかりません。自由入力の内容を表示しています。連携欄で場所を選び直すか、自由入力のままにしてください。</div>'));
    var clearBtn = el('<button type="button" class="small">参照を外して自由入力にする</button>');
    clearBtn.addEventListener("click", function(){ it.locationId = null; markDirty(); render(); });
    box.appendChild(clearBtn);
  } else {
    box.appendChild(el('<div class="lb-note">登録済みの場所を選ぶと、その場所を参照します（コピーではありません）。場所の名称・URLを変更すると、この予定にも即時反映されます。</div>'));
    var regBtn = el('<button type="button" class="small">この場所を新規登録して参照する</button>');
    regBtn.addEventListener("click", function(){
      var name = (it.location || "").trim();
      var url = (it.locationUrl || "").trim();
      if (!name){ showModal("登録できません", "<p>場所名が未入力です。先に「場所」欄へ名前を入力してください。</p>", [{label:"閉じる"}]); return; }
      var dup = allLocations().filter(function(x){ return x.name === name && (x.url || "") === url; })[0];
      if (dup){
        it.locationId = dup.id; markDirty(); render();
        showModal("既存の場所を参照しました", "<p>同じ場所名・URLの場所がすでに登録されていたため、その場所を参照するようにしました。</p>", [{label:"閉じる"}]);
        return;
      }
      var cat = ensureLocationsCategory();
      var ni = newItem("locations");
      ni.name = name; ni.url = url;
      cat.items.push(ni);
      it.locationId = ni.id;
      markDirty(); render();
      showModal("場所リストに登録して参照しました", "<p>場所「"+esc(name)+"」を「場所」タブに追加し、この予定がその場所を参照するようにしました。今後、場所の名称・URLを変更するとこの予定にも反映されます。</p>", [{label:"閉じる"}]);
    });
    var row2 = el('<div class="lb-row"></div>'); row2.appendChild(regBtn); box.appendChild(row2);
  }
  return box;
}
function openMoveRegisterModal(cat){
  var todayDate = "";
  try { var bi = contents().basic_info; todayDate = bi.startDate || ""; } catch(e){}
  if (cat.items.length){ var lastWithDate = cat.items.filter(function(x){return x.date;}).slice(-1)[0]; if (lastWithDate) todayDate = lastWithDate.date; }
  var bodyHtml = '<p style="margin:.2rem 0 .7rem;font-size:.9rem;color:var(--ink2)">移動を登録すると、通常のスケジュールとして追加されます。一覧やPDFでは、見出しは次の予定の場所名を使って「○○に移動」と自動で表示されます。内容は「どこからどこへ」などを自由に書けます。書かなくても（空欄でも）登録できます。</p>'
    + '<div class="grid">'
    + '<div class="sched-datetime wide"><label class="fl">日付<input type="date" id="mvDate" value="'+esc(todayDate)+'"></label>'
    + '<div class="sched-times"><label class="fl">出発時刻<input type="time" id="mvStart"></label>'
    + '<label class="fl">到着時刻<input type="time" id="mvEnd"></label></div></div>'
    + '<label class="fl wide">内容（任意）<textarea id="mvNote" placeholder="例：箱根湯本駅から大涌谷へ。電車とバスで移動"></textarea></label>'
    + '</div>';
  showModal("移動を登録する", bodyHtml, [
    {label:"キャンセル"},
    {label:"登録する", primary:true, onClick:function(){
      var dateEl = document.getElementById("mvDate");
      var startEl = document.getElementById("mvStart");
      var endEl = document.getElementById("mvEnd");
      var noteEl = document.getElementById("mvNote");
      var dateVal = dateEl ? dateEl.value : "";
      var startVal = startEl ? startEl.value : "";
      var endVal = endEl ? endEl.value : "";
      var noteVal = noteEl ? noteEl.value.trim() : "";
      var ni = newItem("schedule");
      ni.date = dateVal || "";
      ni.startTime = startVal || "";
      ni.endTime = endVal || "";
      ni.locationId = null;
      ni.location = "";
      ni.locationUrl = "";
      ni.description = "移動" + (noteVal ? " " + noteVal : "");
      cat.items.push(ni);
      markDirty(); render();
      if (typeof openItemSheet === "function") openItemSheet("schedule", cat.id, ni.id);
    }}
  ]);
}
function buildItemFields(key, it, grid, box, cat, idx){
  if (key==="schedule"){
    var resolvedLoc = resolveScheduleLocation(it);
    var dtBox = el('<div class="sched-datetime wide"></div>');
    dtBox.appendChild(fieldDate("日付", it.date, function(v){it.date=v;}));
    var timesRow = el('<div class="sched-times"></div>');
    timesRow.appendChild(fieldTime("開始時間", it.startTime, function(v){it.startTime=v;}));
    timesRow.appendChild(fieldTime("終了時間", it.endTime, function(v){it.endTime=v;}));
    dtBox.appendChild(timesRow);
    grid.appendChild(dtBox);
    if (isMoveItem(it)){
      grid.appendChild(el('<div class="linked-note wide">移動アイテムです。見出しは次の予定の場所名から「'+esc(moveHeading(cat, idx))+'」と自動で表示されます。</div>'));
      grid.appendChild(fieldArea("内容（任意）", moveContent(it), function(v){ it.description = v ? "移動 " + v : "移動"; }, "wide"));
      return;
    }
    var locField = fieldText("場所", resolvedLoc.name, function(v){
      if (resolvedLoc.linked){ var rec = findLocationRecord(it.locationId); if (rec) rec.name = v; }
      else it.location = v;
    }, "wide");
    if (resolvedLoc.linked){
      locField.appendChild(el('<div class="sync-note">場所リストと同期しています</div>'));
      var li2 = locField.querySelector("input");
      if (li2) li2.addEventListener("change", function(){ render(); });
    }
    grid.appendChild(locField);
    grid.appendChild(fieldArea("内容", it.description, function(v){it.description=v;}, "wide"));
    var urlWrap = fieldText("場所のリンク（URL）", resolvedLoc.url, function(v){
      if (resolvedLoc.linked){ var rec2 = findLocationRecord(it.locationId); if (rec2) rec2.url = v; }
      else it.locationUrl = v;
    }, "wide");
    if (resolvedLoc.linked){
      urlWrap.appendChild(el('<div class="sync-note">場所リストと同期しています</div>'));
      var ui2 = urlWrap.querySelector("input");
      if (ui2) ui2.addEventListener("change", function(){ render(); });
    }
    grid.appendChild(urlWrap);
    if (isHttpUrl(resolvedLoc.url)){
      var a = el('<div><a target="_blank" rel="noopener">場所のURLを開く</a></div>');
      a.querySelector("a").href = resolvedLoc.url; grid.appendChild(a);
    }
    if (!draftState) grid.appendChild(buildLocationLinkBox(it));
  }
  if (key==="packing_list"){
    grid.appendChild(fieldText("名称", it.name, function(v){it.name=v;}));
    grid.appendChild(fieldSelect("チェック状態", String(it.checked), [{value:"0",label:"未チェック"},{value:"1",label:"チェック済み"}], function(v){it.checked=+v;}));
    grid.appendChild(fieldNumber("数量（未入力可）", it.quantity, function(v){it.quantity=v;}));
    grid.appendChild(fieldText("単位", it.unit, function(v){it.unit=v;}));
    grid.appendChild(fieldParticipant("担当者", it.assigneeId, function(v){it.assigneeId=v;}));
    grid.appendChild(fieldText("補足", it.note, function(v){it.note=v;}));
  }
  if (key==="budget"){
    var refreshBudgetSummary = function(){};
    grid.appendChild(fieldText("項目名", it.name, function(v){it.name=v;}));
    grid.appendChild(fieldNumber("金額（円・0以上の整数）", it.amount, function(v){ it.amount=v; if (draftState){ refreshBudgetSummary(); } else { render(); } }, {integer:true}));
    grid.appendChild(fieldParticipant("支払者", it.payerId, function(v){it.payerId=v;}));
    grid.appendChild(fieldSelect("支払状態", String(it.paymentStatus), [{value:"0",label:"未払い"},{value:"1",label:"支払済み"}], function(v){it.paymentStatus=+v;}));
    grid.appendChild(fieldText("備考", it.note, function(v){it.note=v;}, "wide"));
    var splitWrap = el('<div class="wide"><label class="fl">割り勘対象者</label></div>');
    var sb = el('<div class="splitbox"></div>');
    var parts = allParticipants();
    if (!parts.length) sb.appendChild(el('<span class="empty">参加者が未登録です。先に「参加者」タブで登録してください。</span>'));
    parts.forEach(function(p){
      var lab = el('<label><input type="checkbox"> '+esc(p.name||"（名前未入力）")+'</label>');
      var cb = lab.querySelector("input");
      cb.checked = it.splitParticipantIds.indexOf(p.id)>=0;
      cb.addEventListener("change", function(){
        if (cb.checked) it.splitParticipantIds.push(p.id);
        else it.splitParticipantIds = it.splitParticipantIds.filter(function(x){return x!==p.id;});
        if (draftState){ refreshBudgetSummary(); } else { markDirty(); render(); }
      });
      sb.appendChild(lab);
    });
    // 不明な参加者IDは保持して表示
    it.splitParticipantIds.filter(function(id){ return !parts.some(function(p){return p.id===id;}); }).forEach(function(id){
      sb.appendChild(el('<span class="chip">不明な参加者（保持中）</span>'));
    });
    splitWrap.appendChild(sb);
    var result = el('<div class="summary" style="margin-top:.5rem"></div>');
    var sp = calcSplit(it.amount, it.splitParticipantIds);
    if (it.amount==null) result.innerHTML = "金額が未入力のため、割り勘は計算されません。";
    else if (!sp) result.innerHTML = '<span class="warn-text">割り勘対象者が未選択</span>のため計算対象外です（費用合計には含まれます）。';
    else result.innerHTML = "割り勘："+sp.map(function(s){ return esc(participantName(s.id))+" "+fmtYen(s.share); }).join(" ／ ");
    splitWrap.appendChild(result);
    refreshBudgetSummary = function(){
      var sp2 = calcSplit(it.amount, it.splitParticipantIds);
      if (it.amount==null) result.innerHTML = "金額が未入力のため、割り勘は計算されません。";
      else if (!sp2) result.innerHTML = '<span class="warn-text">割り勘対象者が未選択</span>のため計算対象外です（費用合計には含まれます）。';
      else result.innerHTML = "割り勘："+sp2.map(function(s){ return esc(participantName(s.id))+" "+fmtYen(s.share); }).join(" ／ ");
    };
    grid.appendChild(splitWrap);
  }
  if (key==="participants"){
    grid.appendChild(fieldText("名前", it.name, function(v){it.name=v;}));
    grid.appendChild(fieldSelect("参加状態", String(it.attendanceStatus), [{value:"0",label:"未定"},{value:"1",label:"参加"},{value:"2",label:"欠席"}], function(v){it.attendanceStatus=+v;}));
    grid.appendChild(fieldText("連絡先", it.contact, function(v){it.contact=v;}));
    grid.appendChild(fieldText("備考", it.note, function(v){it.note=v;}));
  }
  if (key==="locations"){
    grid.appendChild(fieldText("名称", it.name, function(v){it.name=v;}));
    grid.appendChild(fieldText("住所", it.address, function(v){it.address=v;}));
    grid.appendChild(fieldText("URL", it.url, function(v){it.url=v;}, "wide"));
    grid.appendChild(fieldArea("備考", it.note, function(v){it.note=v;}, "wide"));
    if (isHttpUrl(it.url)){
      var a2 = el('<div><a target="_blank" rel="noopener">入力中のURLを開く</a></div>');
      a2.querySelector("a").href = it.url; grid.appendChild(a2);
    }
  }
  if (key==="tasks"){
    grid.appendChild(fieldText("タスク名", it.name, function(v){it.name=v;}));
    grid.appendChild(fieldSelect("完了状態", String(it.completed), [{value:"0",label:"未完了"},{value:"1",label:"完了"}], function(v){it.completed=+v;}));
    grid.appendChild(fieldParticipant("担当者", it.assigneeId, function(v){it.assigneeId=v;}));
    grid.appendChild(fieldDate("期限", it.deadline, function(v){it.deadline=v;}));
    grid.appendChild(fieldText("備考", it.note, function(v){it.note=v;}, "wide"));
  }
  if (key==="meals"){
    grid.appendChild(fieldText("料理名", it.name, function(v){it.name=v;}));
    grid.appendChild(fieldNumber("人数・分量（量）", it.quantity, function(v){it.quantity=v;}));
    grid.appendChild(fieldText("人数・分量（単位）", it.unit, function(v){it.unit=v;}));
    grid.appendChild(fieldText("備考", it.note, function(v){it.note=v;}));
    grid.appendChild(fieldArea("材料（1行に1つ）", (it.ingredients||[]).join("\n"), function(v){
      it.ingredients = v.split("\n").map(function(s){return s.trim();}).filter(function(s){return s!=="";});
    }, "wide"));
  }
  if (key==="memo"){
    grid.appendChild(fieldText("見出し", it.title, function(v){it.title=v;}));
    grid.appendChild(fieldSelect("重要度", String(it.priority), [{value:"0",label:"通常"},{value:"1",label:"重要"}], function(v){it.priority=+v;}));
    grid.appendChild(fieldArea("本文", it.body, function(v){it.body=v;}, "wide"));
  }
}
