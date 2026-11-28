"use strict";
/* ============ ファイル入出力 ============ */
function serialized(){ return JSON.stringify(state.data, null, 2); }
function defaultFileName(){
  var t = (contents().basic_info.title || "shiori").replace(/[\\/:*?"<>|]/g, "_").trim();
  return (t || "shiori") + ".json";
}
function pdfFileName(){
  var t = (contents().basic_info.title || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().replace(/^\.+/, "").trim();
  if (!t) t = "しおり";
  return t + ".pdf";
}
function downloadBlob(blob, name){
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a"); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
}
function isInIframe(){ try { return window.self !== window.top; } catch(e){ return true; } }
function isWebViewLike(){
  var ua = navigator.userAgent || "";
  var wv = /; wv\)/.test(ua) || /WebView/i.test(ua) || (/Android/.test(ua) && /Version\/[\d.]+/.test(ua) && /Chrome\//.test(ua));
  return wv || isInIframe();
}
async function shareBlobFile(blob, name, title){
  try {
    var file = new File([blob], name, { type: blob.type || "application/octet-stream" });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share){
      await navigator.share({ files: [file], title: title || name });
      return true;
    }
  } catch(e){ if (e && e.name === "AbortError") return true; }
  // ファイル共有が使えない場合はテキスト共有／ダウンロードにフォールバック
  try {
    if (blob.type.indexOf("json") >= 0 && navigator.share){
      var txt = await blob.text();
      await navigator.share({ title: title || name, text: txt });
      return true;
    }
  } catch(e){ if (e && e.name === "AbortError") return true; }
  return false;
}
async function shareJson(){
  if (state.readOnly){ showModal("共有できません", "<p>新しい形式のファイルのため、この版では共有できません。</p>", [{label:"閉じる"}]); return; }
  if (!contents().basic_info.title.trim()){ showModal("タイトルが必要です", "<p>基本情報のタイトルが未入力です。タイトルを入力してから共有してください。</p>", [{label:"閉じる"}]); state.activeTab="basic_info"; render(); return; }
  var name = state.fileName || defaultFileName();
  var blob = new Blob([serialized()], { type: "application/json" });
  var ok = await shareBlobFile(blob, name, "しおり JSON");
  if (ok){ markClean(); showModal("共有しました", "<p>共有先で保存してください。共有先（ファイル／ドライブなど）で保存したものが正本です。編集中のデータはこの端末にも自動保存されています。</p>", [{label:"閉じる"}]); }
  else { showModal("共有が使えませんでした", "<p>この環境ではファイル共有が使えませんでした。「JSONをコピー」で内容をコピーするか、Chrome／Edgeで開いて「保存」をお試しください。編集中のデータはこの端末のブラウザ内に自動保存されています。</p>", [{label:"閉じる"}]); }
}
async function copyJsonText(){
  var text = serialized();
  try { await navigator.clipboard.writeText(text); showModal("コピーしました", "<p>JSONのテキストをコピーしました。メモ帳などに貼り付けて、拡張子 .json で保存するとファイルとして使えます。</p>", [{label:"閉じる"}]); return; }
  catch(e){}
  // clipboard APIが使えない環境向けフォールバック
  try {
    var ta = document.createElement("textarea"); ta.value = text; ta.style.position="fixed"; ta.style.opacity="0";
    document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    showModal("コピーしました", "<p>JSONのテキストをコピーしました。メモ帳などに貼り付けて、拡張子 .json で保存するとファイルとして使えます。</p>", [{label:"閉じる"}]);
  } catch(e2){ showModal("コピーできませんでした", "<p>この環境ではコピーが使えませんでした。Chrome／Edgeで開いてお試しください。</p>", [{label:"閉じる"}]); }
}
function setFileLabel(){
  document.getElementById("stFile").textContent = "ファイル：" + (state.fileName || "未保存（新規／サンプル）");
}
async function saveProject(asNew){
  if (state.readOnly){ showModal("保存できません", "<p>新しい形式のファイルのため、この版では保存できません。</p>", [{label:"閉じる"}]); return; }
  if (!contents().basic_info.title.trim()){
    showModal("タイトルが必要です", "<p>基本情報のタイトルが未入力です。タイトルを入力してから保存してください。</p>", [{label:"閉じる"}]);
    state.activeTab = "basic_info"; render(); return;
  }
  if (state.driveFileId){
    var driveResult = await saveToDriveFlow();
    if (driveResult !== "local") return;
    // "local" の場合はこのまま端末への保存に進む
  }
  var text = serialized();
  if (!asNew && state.fileHandle && state.fileHandle.createWritable){
    try {
      var w = await state.fileHandle.createWritable();
      await w.write(text); await w.close();
      markClean(); setFileLabel();
      showModal("保存しました", "<p>開いたファイルに上書き保存しました。</p>", [{label:"閉じる"}]);
      return;
    } catch(e){ /* 失敗したらダウンロードにフォールバック */ }
  }
  if (window.showSaveFilePicker){
    try {
      var handle = await window.showSaveFilePicker({
        suggestedName: state.fileName || defaultFileName(),
        types: [{ description: "しおりプロジェクト JSON", accept: { "application/json": [".json"] } }]
      });
      var w2 = await handle.createWritable(); await w2.write(text); await w2.close();
      state.fileHandle = handle; state.fileName = handle.name;
      markClean(); setFileLabel();
      showModal("保存しました", "<p>「"+esc(handle.name)+"」に保存しました。次回からは上書き保存を試みます。</p>", [{label:"閉じる"}]);
      return;
    } catch(e){ if (e && e.name==="AbortError") return; }
  }
  if (isWebViewLike()){
    // アプリ内ブラウザではダウンロードが効かないことがあるため、共有を優先案内する（ダウンロードも試みる）
    downloadBlob(new Blob([text], {type:"application/json"}), state.fileName || defaultFileName());
    markClean();
    showModal("保存について", "<p>ダウンロードを試みました。アプリ内ブラウザではダウンロードが保存されないことがあります。その場合は上部の「共有して保存」か「JSONをコピー」をお使いください。</p><p>なお、編集中のデータはこの端末のブラウザ内に自動保存されています（ヘッダーの自動保存時刻が目安です）。</p>", [{label:"閉じる"}]);
    return;
  }
  downloadBlob(new Blob([text], {type:"application/json"}), state.fileName || defaultFileName());
  markClean();
  showModal("ダウンロードで保存しました", "<p>ダウンロードフォルダなどにJSONが保存されます。保存されたファイルが正本です。</p>", [{label:"閉じる"}]);
}
async function openProject(){
  var src = loadDriveSource();
  var body = "<p>ファイルから開くか、Google Driveの共有リンクから開けます。</p>";
  if (src){
    body += "<p style=\"margin-top:.7rem\"><strong>前回Driveから開いたファイル</strong>：" + esc(src.name || "（名前なし）") + "</p>" +
      "<p class=\"theme-note\"><strong>このしおり専用のURL</strong>です。開くと常に最新版が表示されます。みんなに共有するときも、このURLを送ればOKです。</p>" +
      "<p><input type=\"text\" readonly value=\"" + esc(driveBookmarkUrl(src.id)) + "\" onclick=\"this.select()\" style=\"width:100%;box-sizing:border-box\"></p>";
  }
  body += "<p style=\"margin-top:.9rem\"><label for=\"driveUrlInput\" style=\"font-weight:700\">別のDriveファイルを開く</label></p>" +
    "<p class=\"theme-note\">開きたいファイルの共有リンクを貼り付けてください（ファイルIDだけでも開けます）。ファイルが「リンクを知っている全員（閲覧者）」に共有されている必要があります。</p>" +
    "<p><input type=\"url\" id=\"driveUrlInput\" placeholder=\"https://drive.google.com/file/d/...\" autocomplete=\"off\" style=\"width:100%;box-sizing:border-box\"></p>" +
    "<p style=\"margin-top:.9rem\"><strong>Driveから選んで開く</strong></p>" +
    "<p class=\"theme-note\">編集してDriveへ保存したい場合はこちら。Googleログインのうえでファイルを選ぶと、そのファイルへ保存できるようになります。見るだけなら上のリンク貼り付けで十分です。</p>";
  var buttons = [{ label: "キャンセル" }, { label: "ファイルを選ぶ", onClick: function(){ openProjectFromFile(); } }];
  if (src){
    buttons.push({ label: "前回のファイルを最新版に更新", onClick: function(){ reloadDriveSource(); } });
  }
  buttons.push({ label: "Driveから選んで開く", onClick: function(){ openFromDrivePicker(); } });
  buttons.push({ label: "このリンクで開く", primary: true, onClick: function(){
    var v = (document.getElementById("driveUrlInput") || {}).value || "";
    openFromDriveLink(v);
  } });
  showModal("JSONを開く", body, buttons);
}
function reloadDriveSource(){
  var src = loadDriveSource();
  if (!src) return;
  if (state.dirty && state.driveSourceClean !== true){
    confirmModal("再読み込みの確認", "<p>未保存の変更があります。再読み込みすると、現在の編集内容はDrive上の最新版で上書きされます。よろしいですか？</p>", function(){ openFromDriveById(src.id); });
    return;
  }
  openFromDriveById(src.id);
}
async function openProjectFromFile(){
  if (window.showOpenFilePicker){
    try {
      var handles = await window.showOpenFilePicker({
        types: [{ description: "しおりプロジェクト JSON", accept: { "application/json": [".json"] } }], multiple: false
      });
      var file = await handles[0].getFile();
      loadFromText(await file.text(), handles[0], file.name);
      return;
    } catch(e){ if (e && e.name==="AbortError") return; }
  }
  document.getElementById("fileInput").click();
}
/* ============ Google Drive共有リンクから開く ============ */
/* APIキーは Google Cloud 側で「kazudeve.github.io からのアクセスのみ」「Drive API のみ」に制限済みの公開用キー */
var DRIVE_API_KEY = "AIzaSyB7o1mhFkqATJZbJ3MFV3GnvifaKiRSwtM";
var DRIVE_SOURCE_KEY = "shiori-drive-source-v1";
function loadDriveSource(){
  try { var s = JSON.parse(localStorage.getItem(DRIVE_SOURCE_KEY) || "null"); if (s && s.id) return s; } catch(e){}
  return null;
}
function saveDriveSource(id, name){
  try { localStorage.setItem(DRIVE_SOURCE_KEY, JSON.stringify({ id: id, name: name || "" })); } catch(e){}
}
function driveBookmarkUrl(id){
  return location.href.split(/[?#]/)[0] + "?drive=" + encodeURIComponent(id);
}
function driveIdFromUrl(){
  try {
    var v = new URLSearchParams(location.search).get("drive");
    if (v) return extractDriveFileId(v);
  } catch(e){}
  return null;
}
function extractDriveFileId(text){
  var s = (text || "").trim();
  if (!s) return null;
  var m = s.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/);
  if (m) return m[1];
  m = s.match(/[?&]id=([\w-]{10,})/);
  if (m) return m[1];
  if (/^[\w-]{20,}$/.test(s)) return s;
  return null;
}
async function openFromDriveLink(linkText){
  var id = extractDriveFileId(linkText);
  if (!id){
    showModal("リンクを確認してください", "<p>Google Driveの共有リンクを貼ってください。ファイルIDだけでも開けます。</p>", [{label:"閉じる"}]);
    return;
  }
  openFromDriveById(id);
}
async function openFromDriveById(id){
  showModal("読み込み中", "<p>Google Driveからファイルを取得しています…</p>", []);
  try {
    var metaRes = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?fields=name,mimeType,modifiedTime,capabilities&key=" + DRIVE_API_KEY);
    if (!metaRes.ok) throw driveHttpError(metaRes.status);
    var meta = await metaRes.json();
    if (meta.mimeType === "application/vnd.google-apps.folder"){
      closeModal();
      showModal("開けませんでした", "<p>フォルダのリンクのようです。JSONファイル自体の共有リンクを貼ってください。</p>", [{label:"閉じる"}]);
      return;
    }
    var res = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?alt=media&key=" + DRIVE_API_KEY);
    if (!res.ok) throw driveHttpError(res.status);
    var text = await res.text();
    closeModal();
    if (loadFromText(text, null, meta.name || "Driveのファイル")){
      saveDriveSource(id, meta.name || "");
      state.driveSourceClean = true;
      state.driveFileId = id;
      state.driveModifiedTime = meta.modifiedTime || "";
      if (driveTokenValid()) refreshDriveAccess();
    }
  } catch(e){
    closeModal();
    if (e && e.drivePermission){
      showModal("開けませんでした", "<p>ファイルにアクセスできませんでした。Google Drive側で、そのファイルが「リンクを知っている全員（閲覧者）」に共有されているか確認してください。</p>", [{label:"閉じる"}]);
    } else if (e && e.driveHttp){
      showModal("開けませんでした", "<p>Google Driveから取得できませんでした（エラー " + e.driveHttp + "）。時間をおいてもう一度お試しください。</p>", [{label:"閉じる"}]);
    } else {
      showModal("通信に失敗しました", "<p>Google Driveへの通信に失敗しました。接続を確認して、もう一度お試しください。</p>", [{label:"閉じる"}]);
    }
  }
}
function driveHttpError(status){
  var e = new Error("Drive HTTP " + status);
  if (status === 403 || status === 404) e.drivePermission = true; else e.driveHttp = status;
  return e;
}
function loadFromText(text, handle, name){
  try {
    var raw = JSON.parse(text);
    var normalized = normalizeData(raw);
    state.data = normalized;
    state.fileHandle = handle || null;
    state.fileName = name || "";
    state.driveFileId = null; state.driveModifiedTime = ""; state.driveCanEdit = null; state.driveViewOnly = false;
    state.pdfEntries = buildPdfEntries();
    markDirty(); setFileLabel();
    if (state.readOnly){
      showModal("読み取り専用で開きました", "<p>このファイルは schemaVersion が 1 より大きい新しい形式です。データを壊さないため編集・保存はできません。</p>", [{label:"閉じる"}]);
    } else {
      showModal("開きました", "<p>「"+esc(name||"JSON")+"」を読み込みました。不足していたコンテンツは自動で補われています。</p>", [{label:"閉じる"}]);
    }
    render();
    return true;
  } catch(e){
    showModal("開けませんでした", "<p>JSONとして読み込めませんでした："+esc(e.message||e)+"</p>", [{label:"閉じる"}]);
    return false;
  }
}
function newProject(){
  confirmModal("新規プロジェクト", "<p>現在の内容を破棄して、空のプロジェクトを作成します。未保存の変更がある場合は先に保存してください。</p>", function(){
    state.data = emptyProject();
    state.fileHandle = null; state.fileName = ""; state.readOnly = false;
    state.driveFileId = null; state.driveModifiedTime = ""; state.driveCanEdit = null; state.driveViewOnly = false;
    state.pdfEntries = buildPdfEntries();
    state.activeTab = "basic_info";
    markDirty(); setFileLabel(); render();
  });
}


/* ============ Googleログイン / Driveへの保存（方式A：実権はDriveの共有設定） ============ */
var OAUTH_CLIENT_ID = "640304500735-s09nnl1f6ar1c1dpf44moane13slpvqo.apps.googleusercontent.com";
var DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file email";
var driveAccessToken = null;
var driveTokenExpiresAt = 0;
var driveUserEmail = "";
var tokenClient = null;
var pendingTokenResolve = null;
function driveTokenValid(){ return !!driveAccessToken && Date.now() < driveTokenExpiresAt - 30000; }
function requestDriveToken(interactive){
  return new Promise(function(resolve){
    if (driveTokenValid()){ resolve(driveAccessToken); return; }
    if (!window.google || !google.accounts || !google.accounts.oauth2){
      showModal("準備ができていません", "<p>Googleログインの読み込みが終わっていません。通信環境を確認して、少し待ってからもう一度お試しください。</p>", [{label:"閉じる"}]);
      resolve(null); return;
    }
    try {
      if (!tokenClient){
        tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: OAUTH_CLIENT_ID,
          scope: DRIVE_SCOPE,
          callback: function(resp){
            var r = pendingTokenResolve; pendingTokenResolve = null;
            if (resp && resp.access_token){
              driveAccessToken = resp.access_token;
              driveTokenExpiresAt = Date.now() + (resp.expires_in ? resp.expires_in * 1000 : 3600000);
              if (r) r(driveAccessToken);
            } else if (r) r(null);
          },
          error_callback: function(){
            var r = pendingTokenResolve; pendingTokenResolve = null;
            if (r) r(null);
          }
        });
      }
      pendingTokenResolve = resolve;
      tokenClient.requestAccessToken({ prompt: interactive ? "consent" : "" });
    } catch(e){ resolve(null); }
  });
}
async function fetchDriveUserEmail(){
  if (!driveTokenValid()) return;
  try {
    var r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: "Bearer " + driveAccessToken } });
    if (r.ok){ var j = await r.json(); driveUserEmail = j.email || ""; }
  } catch(e){}
}
async function loginToGoogle(){
  var tok = await requestDriveToken(true);
  if (!tok){ showModal("ログインできませんでした", "<p>Googleログインが完了しませんでした。もう一度お試しください。</p>", [{label:"閉じる"}]); return; }
  await fetchDriveUserEmail();
  await refreshDriveAccess();
  showModal("ログインしました", "<p>" + esc(driveUserEmail || "Googleアカウント") + " でログインしています。</p>", [{label:"閉じる"}]);
}
function logoutFromGoogle(){
  if (driveAccessToken && window.google && google.accounts && google.accounts.oauth2){
    try { google.accounts.oauth2.revoke(driveAccessToken, function(){}); } catch(e){}
  }
  driveAccessToken = null; driveTokenExpiresAt = 0; driveUserEmail = "";
  state.driveCanEdit = null; state.driveViewOnly = false;
  render();
}
async function fetchDriveMetaAuth(id){
  var r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?fields=name,mimeType,modifiedTime,capabilities", { headers: { Authorization: "Bearer " + driveAccessToken } });
  if (r.status === 401){ driveAccessToken = null; driveTokenExpiresAt = 0; var e = new Error("token-expired"); e.tokenExpired = true; throw e; }
  if (!r.ok) throw driveHttpError(r.status);
  return r.json();
}
async function refreshDriveAccess(){
  if (!driveTokenValid() || !state.driveFileId) return;
  try {
    var meta = await fetchDriveMetaAuth(state.driveFileId);
    if (meta && meta.capabilities){
      state.driveCanEdit = !!meta.capabilities.canEdit;
      state.driveViewOnly = !state.driveCanEdit;
    }
    render();
  } catch(e){ /* 判定できない場合は現状を維持する */ }
}
function buildAccountArea(){
  var area = document.getElementById("accountArea"); if (!area) return;
  area.innerHTML = "";
  if (driveTokenValid()){
    var p = document.createElement("p");
    p.textContent = "ログイン中：" + (driveUserEmail || "Googleアカウント");
    area.appendChild(p);
    if (state.driveFileId){
      var s = document.createElement("p"); s.className = "theme-note";
      s.textContent = state.driveCanEdit === null ? "開いているDriveファイルの編集権限を確認できませんでした。保存したい場合は「JSONを開く」→「Driveから選んで開く」で開き直してください。" : (state.driveCanEdit ? "開いているDriveファイルは編集できます（「保存」でDriveに上書きされます）。" : "開いているDriveファイルは閲覧のみです（編集権限がありません）。");
      area.appendChild(s);
    }
    var b = document.createElement("button"); b.type = "button"; b.textContent = "ログアウト"; b.style.width = "100%";
    b.addEventListener("click", function(){ closeMoreSheet(); logoutFromGoogle(); });
    area.appendChild(b);
  } else {
    var b2 = document.createElement("button"); b2.type = "button"; b2.className = "primary"; b2.textContent = "Googleでログイン"; b2.style.width = "100%";
    b2.addEventListener("click", function(){ closeMoreSheet(); loginToGoogle(); });
    area.appendChild(b2);
  }
}
/* Driveへの保存フロー。戻り値: "done"（処理完了） / "abort"（中止） / "local"（端末保存へ進む） */
async function saveToDriveFlow(){
  if (!driveTokenValid()){
    return await new Promise(function(resolve){
      showModal("Driveへの保存", "<p>Driveに保存するには、Googleログインが必要です。</p>", [
        { label: "キャンセル", onClick: function(){ resolve("abort"); } },
        { label: "この端末に保存", onClick: function(){ resolve("local"); } },
        { label: "ログインして保存", primary: true, onClick: function(){
            requestDriveToken(true).then(function(tok){
              if (!tok){ showModal("ログインできませんでした", "<p>Googleログインが完了しませんでした。</p>", [{label:"閉じる"}]); resolve("abort"); return; }
              fetchDriveUserEmail().then(function(){ saveToDriveFlow().then(resolve); });
            });
          } }
      ]);
    });
  }
  var meta;
  try { meta = await fetchDriveMetaAuth(state.driveFileId); }
  catch(e){
    if (e && e.tokenExpired) return await saveToDriveFlow();
    if (e && e.drivePermission){
      return await new Promise(function(resolve){
        showModal("まだ保存の連携ができていません", "<p>このファイルは、アプリから保存できる状態になっていません。「JSONを開く」→「Driveから選んで開く」で開き直すと、保存できるようになります。</p>", [
          { label: "キャンセル", onClick: function(){ resolve("abort"); } },
          { label: "この端末に保存", onClick: function(){ resolve("local"); } },
          { label: "開き直す", primary: true, onClick: function(){ openProject(); resolve("done"); } }
        ]);
      });
    }
    showModal("保存できませんでした", "<p>Driveのファイル情報を取得できませんでした。通信環境を確認してください。</p>", [{label:"閉じる"}]);
    return "abort";
  }
  state.driveCanEdit = meta.capabilities ? !!meta.capabilities.canEdit : null;
  state.driveViewOnly = state.driveCanEdit === false;
  if (state.driveCanEdit === false){
    render();
    return await new Promise(function(resolve){
      showModal("閲覧のみのファイルです", "<p>このファイルへの編集権限がないため、Driveへは保存できません。</p>", [
        { label: "キャンセル", onClick: function(){ resolve("abort"); } },
        { label: "この端末に保存", primary: true, onClick: function(){ resolve("local"); } }
      ]);
    });
  }
  if (meta.modifiedTime && state.driveModifiedTime && meta.modifiedTime !== state.driveModifiedTime){
    return await new Promise(function(resolve){
      showModal("ファイルが更新されています", "<p>このファイルは、開いた後にDrive側で更新されています。上書きすると、その更新内容は失われます（Driveの版履歴からは戻せます）。</p>", [
        { label: "キャンセル", onClick: function(){ resolve("abort"); } },
        { label: "この端末に保存", onClick: function(){ resolve("local"); } },
        { label: "最新版を読み込む", onClick: function(){ var id = state.driveFileId; openFromDriveById(id); resolve("done"); } },
        { label: "それでも上書きする", primary: true, onClick: function(){ uploadToDrive().then(resolve); } }
      ]);
    });
  }
  return await uploadToDrive();
}
async function uploadToDrive(){
  try {
    var r = await fetch("https://www.googleapis.com/upload/drive/v3/files/" + encodeURIComponent(state.driveFileId) + "?uploadType=media&fields=modifiedTime", {
      method: "PATCH",
      headers: { Authorization: "Bearer " + driveAccessToken, "Content-Type": "application/json" },
      body: serialized()
    });
    if (r.status === 401){ driveAccessToken = null; driveTokenExpiresAt = 0; return await saveToDriveFlow(); }
    if (!r.ok){ var err = new Error("upload failed"); err.status = r.status; throw err; }
    var j = await r.json();
    if (j && j.modifiedTime) state.driveModifiedTime = j.modifiedTime;
    state.driveCanEdit = true; state.driveViewOnly = false;
    markClean(); setFileLabel();
    showModal("Driveに保存しました", "<p>「" + esc(state.fileName || "ファイル") + "」をGoogle Driveに上書き保存しました。</p>", [{label:"閉じる"}]);
    return "done";
  } catch(e){
    if (e && (e.status === 403 || e.status === 404)){
      showModal("Driveに保存できませんでした", "<p>このファイルは、アプリからの上書き保存の対象として認識されませんでした（権限スコープの制限の可能性があります）。当面は「この端末に保存」でダウンロードし、Driveへアップロードしてください。</p>", [{label:"閉じる"}]);
    } else {
      showModal("保存できませんでした", "<p>Driveへの保存に失敗しました。通信環境を確認して、もう一度お試しください。</p>", [{label:"閉じる"}]);
    }
    return "abort";
  }
}

/* ============ Google Picker（編集したい人向けの開き方） ============ */
/* drive.file スコープでは、Pickerで選んだファイルだけがアプリの読み書き対象になる */
var pickerLoaded = false;
function loadPickerApi(){
  return new Promise(function(resolve){
    if (pickerLoaded){ resolve(true); return; }
    if (!window.gapi){ resolve(false); return; }
    try {
      gapi.load("picker", { callback: function(){ pickerLoaded = true; resolve(true); }, onerror: function(){ resolve(false); } });
    } catch(e){ resolve(false); }
  });
}
async function openFromDrivePicker(){
  var tok = await requestDriveToken(true);
  if (!tok){ showModal("ログインできませんでした", "<p>Googleログインが完了しませんでした。</p>", [{label:"閉じる"}]); return; }
  await fetchDriveUserEmail();
  var ok = await loadPickerApi();
  if (!ok || !window.google || !google.picker){
    showModal("準備ができていません", "<p>ファイル選択画面の読み込みに失敗しました。通信環境を確認して、もう一度お試しください。</p>", [{label:"閉じる"}]);
    return;
  }
  var view = new google.picker.DocsView(google.picker.ViewId.DOCS);
  view.setMimeTypes("application/json");
  view.setMode(google.picker.DocsViewMode.LIST);
  var picker = new google.picker.PickerBuilder()
    .setAppId("640304500735")
    .setOAuthToken(driveAccessToken)
    .setDeveloperKey(DRIVE_API_KEY)
    .addView(view)
    .setTitle("Trip-Plannerで開くJSONファイルを選んでください")
    .setCallback(function(data){
      if (data && data.action === google.picker.Action.PICKED && data.docs && data.docs[0]){
        openFromDriveById(data.docs[0].id);
      }
    })
    .build();
  picker.setVisible(true);
}
