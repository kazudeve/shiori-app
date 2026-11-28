/* ============ 初期化 ============ */
document.getElementById("btnNew").addEventListener("click", newProject);
document.getElementById("btnOpen").addEventListener("click", openProject);
document.getElementById("btnSave").addEventListener("click", function(){ saveProject(false); });
document.getElementById("btnSaveAs").addEventListener("click", function(){ saveProject(true); });
document.getElementById("btnShareJson").addEventListener("click", function(){ shareJson(); });
document.getElementById("btnCopyJson").addEventListener("click", function(){ copyJsonText(); });
document.getElementById("btnGoPdf").addEventListener("click", function(){
  generateAndOpenPdf();
});
document.getElementById("fileInput").addEventListener("change", function(e){
  var f = e.target.files[0]; if (!f) return;
  f.text().then(function(t){ loadFromText(t, null, f.name); });
  e.target.value = "";
});
(function init(){
  try { state.pdfTemplate = loadPdfTemplateId(); } catch(e){}
  try { if (isWebViewLike()){ var wn = document.getElementById("webviewNote"); if (wn) wn.hidden = false; var sb=document.getElementById("btnShareJson"); if(sb) sb.hidden=false; var cb2=document.getElementById("btnCopyJson"); if(cb2) cb2.hidden=false; } } catch(e){}
  var restored = false;
  try {
    var saved = localStorage.getItem(AUTOSAVE_KEY);
    if (saved){
      state.data = normalizeData(JSON.parse(saved));
      restored = true;
    }
  } catch(e){ state.data = null; }
  if (!state.data) state.data = normalizeData(JSON.parse(JSON.stringify(SAMPLE)));
  state.pdfEntries = buildPdfEntries();
  setFileLabel();
  if (restored){
    document.getElementById("stAuto").textContent = "前回の作業中データを自動保存から復旧しました";
    state.dirty = true;
    document.getElementById("stDirty").innerHTML = '<span class="dirty">● 復旧したデータは未保存です（JSONで保存してください）</span>';
  }
  render();
  var urlDriveId = driveIdFromUrl();
  if (urlDriveId) openFromDriveById(urlDriveId);
})();
