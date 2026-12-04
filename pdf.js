/* ============ PDF構成 ============ */
function buildPdfEntries(){
  var entries = [];
  PDF_ORDER.forEach(function(key){
    getCategories(key).forEach(function(cat){
      entries.push({ contentType:key, categoryId:cat.id, visible: cat.items.length>0 ? 1 : 0 });
    });
  });
  return entries;
}
function syncPdfEntries(){
  // カテゴリの追加・削除に追従（同一カテゴリの複数配置は不可）
  var valid = [];
  PDF_ORDER.forEach(function(key){ getCategories(key).forEach(function(cat){ valid.push(key+"|"+cat.id); }); });
  state.pdfEntries = state.pdfEntries.filter(function(e){ return valid.indexOf(e.contentType+"|"+e.categoryId)>=0; });
  valid.forEach(function(v){
    if (!state.pdfEntries.some(function(e){ return e.contentType+"|"+e.categoryId===v; })){
      var parts = v.split("|"), key = parts[0], cid = parts[1];
      var cat = getCategories(key).filter(function(c){return c.id===cid;})[0];
      state.pdfEntries.push({ contentType:key, categoryId:cid, visible: cat && cat.items.length>0 ? 1 : 0 });
    }
  });
  // 既定の並び（コンテンツ固定順）を保ちつつ、ユーザーの並び替えを尊重するため新規分は末尾
}
function findCategory(key, cid){ return getCategories(key).filter(function(c){return c.id===cid;})[0]; }

function setPdfBusyUI(){
  var hb = document.getElementById("btnGoPdf");
  if (hb){ hb.disabled = state.pdfBusy; hb.textContent = (state.pdfBusy && state.pdfActive==="open") ? "生成中…" : "プレビュー"; }
  var hs = document.getElementById("hdrPdfStatus");
  if (hs) hs.textContent = state.pdfStatus || "";
  var gb = document.getElementById("btnGenPdfOpen");
  if (gb){ gb.disabled = state.pdfBusy; gb.textContent = (state.pdfBusy && state.pdfActive==="open") ? "生成中…" : "プレビュー"; }
  var sb = document.getElementById("btnGenPdfShare");
  if (sb){ sb.disabled = state.pdfBusy; sb.textContent = (state.pdfBusy && state.pdfActive==="share") ? "生成中…" : "共有・保存"; }
  var ps = document.getElementById("pdfGenStatus");
  if (ps) ps.textContent = state.pdfStatus || "";
}
function beginPdfBusy(active){
  state.pdfBusy = true;
  state.pdfActive = active || "";
  state.pdfStatus = "生成中…（フォント読み込みに少し時間がかかります）";
  setPdfBusyUI();
}
function endPdfBusy(status){
  state.pdfBusy = false;
  state.pdfActive = "";
  state.pdfStatus = status || "";
  setPdfBusyUI();
}
async function generateAndOpenPdf(){
  if (state.pdfBusy) return;
  beginPdfBusy("open");
  try {
    syncPdfEntries();
    await generatePdf();
    var fileName = pdfFileName();
    // ファイル名（タイトル＋.pdf）を持つFileから開く
    var file = null;
    try { file = new File([state.pdfBytes], fileName, { type: "application/pdf" }); } catch(e){}
    var openUrl = file ? URL.createObjectURL(file) : state.pdfBlobUrl;
    if (state.pdfBlobUrl && openUrl !== state.pdfBlobUrl){ try{ URL.revokeObjectURL(state.pdfBlobUrl); }catch(e){} state.pdfBlobUrl = openUrl; }
    endPdfBusy("「" + fileName + "」のプレビューを開きました。開いた先で共有・保存できます。");
    var opened = null;
    try { opened = window.open(openUrl, "_blank"); } catch(e){}
    render();
    if (!opened){
      // ポップアップがブロックされた場合はダウンロードで渡す（ファイル名はタイトル＋.pdf）
      downloadBlob(new Blob([state.pdfBytes], {type:"application/pdf"}), fileName);
      showModal("PDFを開きました", "<p>新しいタブで開けなかったため、「"+esc(fileName)+"」としてダウンロードしました。ダウンロードしたファイルを開いて、そこから共有・保存してください。</p>", [{label:"閉じる"}]);
    } else {
      showModal("プレビューを開きました", "<p>「"+esc(fileName)+"」を新しいタブ／ビューアで開きました。開いた先のビューアで共有や保存ができます。</p>", [{label:"閉じる"}]);
    }
  } catch(e){
    endPdfBusy("");
    render();
    showModal("PDFを生成できませんでした", "<p>"+esc(e.message||e)+"</p><p>通信環境によってはフォントの読み込みに失敗することがあります。オンラインの状態で再試行してください。</p>", [{label:"閉じる"}]);
  }
}
async function generateAndSharePdf(){
  if (state.pdfBusy) return;
  beginPdfBusy("share");
  try {
    syncPdfEntries();
    await generatePdf();
    var fileName = pdfFileName();
    var file = null;
    try { file = new File([state.pdfBytes], fileName, { type: "application/pdf" }); } catch(e){}
    var canShareFiles = false;
    if (file && navigator.share && navigator.canShare){
      try { canShareFiles = !!navigator.canShare({ files: [file] }); } catch(e){ canShareFiles = false; }
    }
    if (canShareFiles){
      try {
        await navigator.share({ files: [file], title: fileName });
        endPdfBusy("「" + fileName + "」の共有シートを開きました。");
        render();
        showModal("共有シートを開きました", "<p>「"+esc(fileName)+"」を共有シートから保存したり、他のアプリへ送ったりできます。</p>", [{label:"閉じる"}]);
        return;
      } catch(shareErr){
        if (shareErr && shareErr.name === "AbortError"){
          endPdfBusy("共有をキャンセルしました。");
          render();
          return;
        }
        // 共有に失敗した場合はダウンロードにフォールバックする
        downloadBlob(new Blob([state.pdfBytes], {type:"application/pdf"}), fileName);
        endPdfBusy("共有できなかったため、「" + fileName + "」をダウンロードしました。");
        render();
        showModal("ダウンロードで保存しました", "<p>共有シートを開けなかったため、「"+esc(fileName)+"」としてダウンロードしました。ダウンロードしたファイルから共有・保存してください。</p>", [{label:"閉じる"}]);
        return;
      }
    }
    // files共有に対応していない環境では、同じファイル名でダウンロードにフォールバック
    downloadBlob(new Blob([state.pdfBytes], {type:"application/pdf"}), fileName);
    endPdfBusy("「" + fileName + "」をダウンロードしました。");
    render();
    showModal("ダウンロードで保存しました", "<p>この環境ではファイル共有に対応していないため、「"+esc(fileName)+"」としてダウンロードしました。ダウンロードしたファイルから共有・保存してください。</p>", [{label:"閉じる"}]);
  } catch(e){
    endPdfBusy("");
    render();
    showModal("PDFを生成できませんでした", "<p>"+esc(e.message||e)+"</p><p>通信環境によってはフォントの読み込みに失敗することがあります。オンラインの状態で再試行してください。</p>", [{label:"閉じる"}]);
  }
}
var startPdfGeneration = generateAndOpenPdf;
function templatePreviewSvg(id){
  if (id==="deep"){
    return '<svg viewBox="0 0 640 400" role="img" aria-label="深海の見本" xmlns="http://www.w3.org/2000/svg">'
      + '<defs><linearGradient id="bgDeep" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="#0EA5E9"/><stop offset="0.35" stop-color="#0369A1"/><stop offset="1" stop-color="#082F49"/></linearGradient></defs>'
      + '<rect width="640" height="400" fill="url(#bgDeep)"/>'
      + '<rect x="36" y="26" width="568" height="118" fill="rgba(255,255,255,0.14)" stroke="rgba(191,233,255,0.7)" stroke-width="1.5"/>'
      + '<rect x="36" y="26" width="568" height="6" fill="#38BDF8"/>'
      + '<g stroke-linecap="round" fill="none"><path d="M540 108 q8 -7 16 0 q8 7 16 0 q8 -7 16 0" stroke="#38BDF8" stroke-width="3"/><path d="M540 122 q8 -7 16 0 q8 7 16 0 q8 -7 16 0" stroke="#7DD3FC" stroke-width="3"/></g><circle cx="586" cy="52" r="3.4" fill="#7DD3FC"/><circle cx="594" cy="66" r="2.4" fill="#7DD3FC"/><circle cx="576" cy="62" r="2" fill="#38BDF8"/>'
      + '<text x="56" y="86" font-size="28" font-weight="700" fill="#F0F9FF" font-family="sans-serif">箱根温泉旅行</text>'
      + '<text x="56" y="114" font-size="13" fill="#A8D8F0" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
      + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,255,255,0.10)" stroke="rgba(191,233,255,0.45)"/>'
      + '<g stroke-linecap="round" fill="none"><path d="M44 184 q5 -5 10 0 q5 5 10 0" stroke="#38BDF8" stroke-width="2.2"/></g>'
      + '<text x="72" y="186" font-size="16" font-weight="700" fill="#FFFFFF" font-family="sans-serif">スケジュール ｜ 1日目</text>'
      + '<rect x="36" y="196" width="568" height="2" fill="rgba(125,211,252,0.6)"/><rect x="36" y="196" width="60" height="3.5" fill="#38BDF8"/>'
      + '<text x="52" y="230" font-size="13" fill="#F0F9FF" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
      + '<text x="52" y="254" font-size="13" fill="#A8D8F0" font-family="sans-serif">10:30　大涌谷に移動</text>'
      + '<g stroke-linecap="round" fill="none"><path d="M44 290 q5 -5 10 0 q5 5 10 0" stroke="#38BDF8" stroke-width="2.2"/></g>'
      + '<text x="72" y="292" font-size="16" font-weight="700" fill="#FFFFFF" font-family="sans-serif">費用 ｜ 交通費</text>'
      + '<rect x="36" y="302" width="568" height="2" fill="rgba(125,211,252,0.6)"/><rect x="36" y="302" width="60" height="3.5" fill="#38BDF8"/>'
      + '<rect x="36" y="318" width="568" height="26" fill="#075985"/><text x="52" y="336" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
      + '<rect x="36" y="344" width="568" height="22" fill="rgba(255,255,255,0.14)"/><rect x="36" y="366" width="568" height="16" fill="rgba(255,255,255,0.05)"/>'
      + '</svg>';
  }
  if (id==="aurora"){
    return '<svg viewBox="0 0 640 400" role="img" aria-label="オーロラの見本" xmlns="http://www.w3.org/2000/svg">'
      + '<defs><linearGradient id="bgAurora" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="#7DD3FC"/><stop offset="0.5" stop-color="#A78BFA"/><stop offset="1" stop-color="#F9A8D4"/></linearGradient></defs>'
      + '<rect width="640" height="400" fill="url(#bgAurora)"/>'
      + '<rect x="36" y="26" width="568" height="118" fill="rgba(255,255,255,0.5)" stroke="rgba(255,255,255,0.85)" stroke-width="1.5"/>'
      + '<rect x="36" y="26" width="189" height="6" fill="#7DD3FC"/><rect x="225" y="26" width="190" height="6" fill="#A78BFA"/><rect x="415" y="26" width="189" height="6" fill="#F9A8D4"/>'
      + '<g stroke="#7C3AED" stroke-width="3" stroke-linecap="round"><line x1="566" y1="44" x2="566" y2="76"/><line x1="550" y1="60" x2="582" y2="60"/><line x1="555" y1="49" x2="577" y2="71"/><line x1="577" y1="49" x2="555" y2="71"/></g><circle cx="592" cy="88" r="3" fill="#EC4899"/>'
      + '<text x="56" y="88" font-size="28" font-weight="700" fill="#241F4E" letter-spacing="2" font-family="sans-serif">箱根温泉旅行</text>'
      + '<text x="56" y="116" font-size="13" fill="#57537A" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
      + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,255,255,0.38)" stroke="rgba(255,255,255,0.7)"/>'
      + '<g stroke="#7C3AED" stroke-width="2.2" stroke-linecap="round"><line x1="56" y1="172" x2="56" y2="192"/><line x1="46" y1="182" x2="66" y2="182"/></g>'
      + '<text x="74" y="188" font-size="16" font-weight="700" fill="#4C1D95" letter-spacing="1" font-family="sans-serif">スケジュール ｜ 1日目</text>'
      + '<rect x="36" y="198" width="568" height="2" fill="rgba(255,255,255,0.8)"/><rect x="36" y="198" width="60" height="3.5" fill="#7C3AED"/>'
      + '<text x="52" y="232" font-size="13" fill="#241F4E" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
      + '<text x="52" y="256" font-size="13" fill="#57537A" font-family="sans-serif">10:30　大涌谷に移動</text>'
      + '<g stroke="#EC4899" stroke-width="2.2" stroke-linecap="round"><line x1="56" y1="278" x2="56" y2="298"/><line x1="46" y1="288" x2="66" y2="288"/></g>'
      + '<text x="74" y="294" font-size="16" font-weight="700" fill="#4C1D95" letter-spacing="1" font-family="sans-serif">費用 ｜ 交通費</text>'
      + '<rect x="36" y="304" width="568" height="2" fill="rgba(255,255,255,0.8)"/><rect x="36" y="304" width="60" height="3.5" fill="#EC4899"/>'
      + '<rect x="36" y="320" width="568" height="26" fill="#6D28D9"/><text x="52" y="338" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
      + '<rect x="36" y="346" width="568" height="22" fill="rgba(255,255,255,0.55)"/><rect x="36" y="368" width="568" height="14" fill="rgba(255,255,255,0.3)"/>'
      + '</svg>';
  }
  if (id==="nuance"){
    return '<svg viewBox="0 0 640 400" role="img" aria-label="ニュアンスの見本" xmlns="http://www.w3.org/2000/svg">'
      + '<defs><linearGradient id="bgNuance" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EDE6D8"/><stop offset="1" stop-color="#DDD2BF"/></linearGradient></defs>'
      + '<rect width="640" height="400" fill="url(#bgNuance)"/>'
      + '<rect x="36" y="26" width="568" height="118" fill="rgba(255,255,255,0.95)" stroke="#4C5A50" stroke-width="1.5"/>'
      + '<rect x="36" y="26" width="568" height="4" fill="#4C5A50"/>'
      + '<circle cx="570" cy="58" r="10" fill="#A89A7E"/><line x1="546" y1="86" x2="594" y2="86" stroke="#4C5A50" stroke-width="3"/>'
      + '<text x="56" y="88" font-size="28" font-weight="700" fill="#2F2A26" letter-spacing="1" font-family="sans-serif">箱根温泉旅行</text>'
      + '<text x="56" y="116" font-size="13" fill="#7D7466" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
      + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,255,255,0.6)" stroke="rgba(168,154,126,0.8)"/>'
      + '<circle cx="56" cy="180" r="5" fill="#A89A7E"/>'
      + '<text x="74" y="187" font-size="16" font-weight="700" fill="#2F2A26" letter-spacing="1" font-family="sans-serif">スケジュール ｜ 1日目</text>'
      + '<rect x="36" y="197" width="568" height="2" fill="#C4B797"/><rect x="36" y="197" width="60" height="3.5" fill="#4C5A50"/>'
      + '<text x="52" y="231" font-size="13" fill="#2F2A26" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
      + '<text x="52" y="255" font-size="13" fill="#7D7466" font-family="sans-serif">10:30　大涌谷に移動</text>'
      + '<circle cx="56" cy="286" r="5" fill="#A89A7E"/>'
      + '<text x="74" y="293" font-size="16" font-weight="700" fill="#2F2A26" letter-spacing="1" font-family="sans-serif">費用 ｜ 交通費</text>'
      + '<rect x="36" y="303" width="568" height="2" fill="#C4B797"/><rect x="36" y="303" width="60" height="3.5" fill="#4C5A50"/>'
      + '<rect x="36" y="319" width="568" height="26" fill="#4C5A50"/><text x="52" y="337" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
      + '<rect x="36" y="345" width="568" height="22" fill="#ECE7DB"/><rect x="36" y="367" width="568" height="15" fill="#FFFFFF"/>'
      + '</svg>';
  }
  if (id==="resort"){
    return '<svg viewBox="0 0 640 400" role="img" aria-label="リゾートの見本" xmlns="http://www.w3.org/2000/svg">'
      + '<defs><linearGradient id="bgResort" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#AEE1F2"/><stop offset="0.45" stop-color="#FBF4E6"/><stop offset="1" stop-color="#FFDFCC"/></linearGradient></defs>'
      + '<rect width="640" height="400" fill="url(#bgResort)"/>'
      + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,255,255,0.5)" stroke="rgba(255,255,255,0.8)"/>'
      + '<rect x="36" y="26" width="568" height="118" fill="rgba(255,253,248,0.72)" stroke="#17A398" stroke-width="1.5"/>'
      + '<rect x="36" y="138" width="568" height="6" fill="#FF7E67"/>'
      + '<g stroke-linecap="round" fill="none"><path d="M550 80 Q558 62 570 50" stroke="#8A6D4A" stroke-width="4"/><path d="M570 50 Q556 39 543 44" stroke="#17A398" stroke-width="3.2"/><path d="M570 50 Q563 37 552 35" stroke="#17A398" stroke-width="3.2"/><path d="M570 50 Q575 37 586 35" stroke="#17A398" stroke-width="3.2"/><path d="M570 50 Q585 41 594 46" stroke="#17A398" stroke-width="3.2"/><path d="M570 50 Q587 51 594 58" stroke="#17A398" stroke-width="3.2"/></g><circle cx="565" cy="55" r="2.8" fill="#FF7E67"/><circle cx="575" cy="54" r="2.8" fill="#FF7E67"/>'
      + '<text x="56" y="84" font-size="27" font-weight="700" fill="#14424E" letter-spacing="3" font-family="sans-serif">箱根温泉旅行</text>'
      + '<text x="56" y="112" font-size="13" fill="#5E7A80" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
      + '<g stroke-linecap="round" fill="none"><path d="M53 185 Q56 176 61 171" stroke="#8A6D4A" stroke-width="2.2"/><path d="M61 171 Q54 164 47 167" stroke="#17A398" stroke-width="2.2"/><path d="M61 171 Q60 163 54 161" stroke="#17A398" stroke-width="2.2"/><path d="M61 171 Q66 163 72 165" stroke="#17A398" stroke-width="2.2"/><path d="M61 171 Q68 170 72 175" stroke="#17A398" stroke-width="2.2"/></g>'
      + '<text x="72" y="180" font-size="15" font-weight="700" fill="#14424E" letter-spacing="2" font-family="sans-serif">スケジュール ｜ 1日目</text>'
      + '<rect x="36" y="192" width="568" height="3" fill="#AEE1F2"/>'
      + '<text x="52" y="226" font-size="13" fill="#14424E" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
      + '<text x="52" y="250" font-size="13" fill="#5E7A80" font-family="sans-serif">10:30　大涌谷に移動</text>'
      + '<g stroke-linecap="round" fill="none"><path d="M53 291 Q56 282 61 277" stroke="#8A6D4A" stroke-width="2.2"/><path d="M61 277 Q54 270 47 273" stroke="#17A398" stroke-width="2.2"/><path d="M61 277 Q60 269 54 267" stroke="#17A398" stroke-width="2.2"/><path d="M61 277 Q66 269 72 271" stroke="#17A398" stroke-width="2.2"/><path d="M61 277 Q68 276 72 281" stroke="#17A398" stroke-width="2.2"/></g>'
      + '<text x="72" y="286" font-size="15" font-weight="700" fill="#14424E" letter-spacing="2" font-family="sans-serif">費用 ｜ 交通費</text>'
      + '<rect x="36" y="298" width="568" height="3" fill="#AEE1F2"/>'
      + '<rect x="36" y="316" width="568" height="26" fill="#12877C"/><text x="52" y="334" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
      + '<rect x="36" y="342" width="568" height="22" fill="#EAF6FA"/><rect x="36" y="364" width="568" height="22" fill="#FFFDF8"/>'
      + '</svg>';
  }
  if (id==="retro"){
    return '<svg viewBox="0 0 640 400" role="img" aria-label="レトロポスターの見本" xmlns="http://www.w3.org/2000/svg">'
      + '<defs><linearGradient id="bgRetro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2C76E"/><stop offset="0.4" stop-color="#F6EFDD"/><stop offset="1" stop-color="#E8D9B0"/></linearGradient></defs>'
      + '<rect width="640" height="400" fill="url(#bgRetro)"/>'
      + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,253,245,0.55)" stroke="rgba(180,85,45,0.4)"/>'
      + '<rect x="30" y="24" width="580" height="122" fill="rgba(251,246,233,0.92)" stroke="#B4552D" stroke-width="2.5"/>'
      + '<rect x="38" y="32" width="564" height="106" fill="none" stroke="#7A8450" stroke-width="1"/>'
      + '<g stroke-linecap="round" fill="none"><circle cx="566" cy="54" r="9" fill="#D9A441" stroke="none"/><circle cx="566" cy="54" r="5.4" fill="#F2C76E" stroke="none"/><path d="M534 78 L551 59 L559 67 L573 51 L592 78" stroke="#7A8450" stroke-width="3.2"/><line x1="532" y1="81" x2="594" y2="81" stroke="#B4552D" stroke-width="2.4"/></g>'
      + '<text x="58" y="88" font-size="28" font-weight="700" fill="#4A3A28" font-family="serif">箱根温泉旅行</text>'
      + '<text x="58" y="116" font-size="13" fill="#8A7350" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
      + '<g stroke-linecap="round" fill="none"><circle cx="57" cy="171" r="4" fill="#D9A441" stroke="none"/><path d="M46 186 L53 176 L57 181 L63 172 L69 186" stroke="#7A8450" stroke-width="2.2"/></g>'
      + '<text x="72" y="181" font-size="16" font-weight="700" fill="#B4552D" font-family="serif">スケジュール ｜ 1日目</text>'
      + '<rect x="36" y="193" width="568" height="2.5" fill="#D9A441"/>'
      + '<text x="52" y="227" font-size="13" fill="#4A3A28" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
      + '<text x="52" y="251" font-size="13" fill="#8A7350" font-family="sans-serif">10:30　大涌谷に移動</text>'
      + '<g stroke-linecap="round" fill="none"><circle cx="57" cy="278" r="4" fill="#D9A441" stroke="none"/><path d="M46 293 L53 283 L57 288 L63 279 L69 293" stroke="#7A8450" stroke-width="2.2"/></g>'
      + '<text x="72" y="288" font-size="16" font-weight="700" fill="#B4552D" font-family="serif">費用 ｜ 交通費</text>'
      + '<rect x="36" y="300" width="568" height="2.5" fill="#D9A441"/>'
      + '<rect x="36" y="318" width="568" height="26" fill="#B4552D"/><text x="52" y="336" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
      + '<rect x="36" y="344" width="568" height="22" fill="#F1E6C8"/><rect x="36" y="366" width="568" height="18" fill="#FBF6E9"/>'
      + '</svg>';
  }
  if (id==="lucia"){
    return '<svg viewBox="0 0 640 400" role="img" aria-label="ルシアの見本" xmlns="http://www.w3.org/2000/svg">'
      + '<image href="assets/lucia-bg.jpg" x="0" y="0" width="640" height="400" preserveAspectRatio="xMidYMid slice"/>'
      + '<rect x="36" y="26" width="568" height="118" fill="rgba(255,255,255,0.62)" stroke="rgba(184,140,36,0.85)" stroke-width="1.5"/>'
      + '<rect x="36" y="26" width="568" height="6" fill="#C9A227"/>'
      + '<g stroke="#C9A227" stroke-width="3" stroke-linecap="round"><line x1="566" y1="44" x2="566" y2="76"/><line x1="550" y1="60" x2="582" y2="60"/><line x1="555" y1="49" x2="577" y2="71"/><line x1="577" y1="49" x2="555" y2="71"/></g><circle cx="592" cy="88" r="3" fill="#73A8E0"/>'
      + '<text x="56" y="86" font-size="28" font-weight="700" fill="#1B3A5F" font-family="sans-serif">箱根温泉旅行</text>'
      + '<text x="56" y="114" font-size="13" fill="#5B7390" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
      + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,255,255,0.55)" stroke="rgba(184,140,36,0.5)"/>'
      + '<g stroke="#C9A227" stroke-width="2.2" stroke-linecap="round"><line x1="56" y1="170" x2="56" y2="190"/><line x1="46" y1="180" x2="66" y2="180"/><line x1="49" y1="173" x2="63" y2="187"/><line x1="63" y1="173" x2="49" y2="187"/></g>'
      + '<text x="72" y="186" font-size="16" font-weight="700" fill="#1B3A5F" font-family="sans-serif">スケジュール ｜ 1日目</text>'
      + '<rect x="36" y="196" width="568" height="2" fill="rgba(101,133,171,0.55)"/><rect x="36" y="196" width="60" height="3.5" fill="#C9A227"/>'
      + '<text x="52" y="230" font-size="13" fill="#1B3A5F" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
      + '<text x="52" y="254" font-size="13" fill="#5B7390" font-family="sans-serif">10:30　大涌谷に移動</text>'
      + '<g stroke="#73A8E0" stroke-width="2.2" stroke-linecap="round"><line x1="56" y1="276" x2="56" y2="296"/><line x1="46" y1="286" x2="66" y2="286"/><line x1="49" y1="279" x2="63" y2="293"/><line x1="63" y1="279" x2="49" y2="293"/></g>'
      + '<text x="72" y="292" font-size="16" font-weight="700" fill="#1B3A5F" font-family="sans-serif">費用 ｜ 交通費</text>'
      + '<rect x="36" y="302" width="568" height="2" fill="rgba(101,133,171,0.55)"/><rect x="36" y="302" width="60" height="3.5" fill="#73A8E0"/>'
      + '<rect x="36" y="318" width="568" height="26" fill="#12294D"/><text x="52" y="336" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
      + '<rect x="36" y="344" width="568" height="22" fill="rgba(237,245,252,0.85)"/><rect x="36" y="366" width="568" height="16" fill="rgba(255,255,255,0.7)"/>'
      + '</svg>';
  }
  return '<svg viewBox="0 0 640 400" role="img" aria-label="キャンプの見本" xmlns="http://www.w3.org/2000/svg">'
    + '<defs><linearGradient id="bgCamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C7DBC2"/><stop offset="0.5" stop-color="#F2EFDD"/><stop offset="1" stop-color="#EBD9B8"/></linearGradient></defs>'
    + '<rect width="640" height="400" fill="url(#bgCamp)"/>'
    + '<rect x="22" y="158" width="596" height="224" fill="rgba(255,255,255,0.5)" stroke="rgba(47,74,60,0.35)"/>'
    + '<rect x="36" y="26" width="568" height="118" fill="rgba(255,253,246,0.8)" stroke="#2F4A3C" stroke-width="1.5"/>'
    + '<rect x="36" y="26" width="568" height="6" fill="#D97D3E"/>'
    + '<g stroke-linecap="round"><line x1="546" y1="74" x2="586" y2="65" stroke="#734D29" stroke-width="4.5"/><line x1="546" y1="65" x2="586" y2="74" stroke="#734D29" stroke-width="4.5"/><ellipse cx="566" cy="51" rx="8.5" ry="14" fill="#D97D3E"/><ellipse cx="557" cy="57" rx="3.2" ry="6.5" fill="#D97D3E"/><ellipse cx="566" cy="56" rx="4.6" ry="8.5" fill="#F5B852"/></g>'
    + '<text x="56" y="86" font-size="28" font-weight="700" fill="#3B2F2A" font-family="serif">箱根温泉旅行</text>'
    + '<text x="56" y="114" font-size="13" fill="#7A6A58" font-family="sans-serif">2026-12-12 〜 2026-12-13 ・ 表紙イメージ</text>'
    + '<g stroke-linecap="round"><line x1="49" y1="184" x2="63" y2="180" stroke="#734D29" stroke-width="2.4"/><line x1="49" y1="180" x2="63" y2="184" stroke="#734D29" stroke-width="2.4"/><ellipse cx="56" cy="174" rx="3.6" ry="5.6" fill="#D97D3E"/><ellipse cx="56" cy="176.5" rx="1.9" ry="3.2" fill="#F5B852"/></g>'
    + '<text x="72" y="182" font-size="16" font-weight="700" fill="#2F4A3C" font-family="serif">スケジュール ｜ 1日目</text>'
    + '<rect x="36" y="194" width="568" height="2" fill="#D9C7A7"/>'
    + '<text x="52" y="228" font-size="13" fill="#3B2F2A" font-family="sans-serif">09:00　箱根湯本駅に集合</text>'
    + '<text x="52" y="252" font-size="13" fill="#7A6A58" font-family="sans-serif">10:30　大涌谷に移動</text>'
    + '<g stroke-linecap="round"><line x1="49" y1="290" x2="63" y2="286" stroke="#734D29" stroke-width="2.4"/><line x1="49" y1="286" x2="63" y2="290" stroke="#734D29" stroke-width="2.4"/><ellipse cx="56" cy="280" rx="3.6" ry="5.6" fill="#D97D3E"/><ellipse cx="56" cy="282.5" rx="1.9" ry="3.2" fill="#F5B852"/></g>'
    + '<text x="72" y="288" font-size="16" font-weight="700" fill="#2F4A3C" font-family="serif">費用 ｜ 交通費</text>'
    + '<rect x="36" y="300" width="568" height="2" fill="#D9C7A7"/>'
    + '<rect x="36" y="318" width="568" height="26" fill="#2F4A3C"/><text x="52" y="336" font-size="12" font-weight="700" fill="#ffffff" font-family="sans-serif">参加者　　　　支払った合計　　負担する合計　　差額</text>'
    + '<rect x="36" y="344" width="568" height="22" fill="#EFE7D3"/><rect x="36" y="366" width="568" height="18" fill="#FFFDF6"/>'
    + '</svg>';
}
function renderPdfPanel(sec){
  syncPdfEntries();
  sec.appendChild(el('<h2 class="ptitle">PDF出力</h2>'));
  sec.appendChild(el('<p class="hint">基本情報は常に先頭のタイトルブロックとして出力されます（並び替え対象外）。以下は「コンテンツ＋カテゴリ」単位の表示／非表示と並び順です。空のカテゴリは初期状態で非表示です。PDFは日本語フォントを埋め込んだテキストPDFで、URLはタップ／クリックできるリンクになります。レイアウトはカテゴリごとに新しいページから始まり、原則1ページに収まるよう調整されます（内容が多いカテゴリは文字や余白を段階的に小さくし、それでも収まらない場合のみ次のページに続きます）。</p>'));
  sec.appendChild(el('<p class="hint">「プレビュー」を押すとPDFを生成して新しいタブ／ビューアで開きます。「共有・保存」を押すとPDFを生成して共有シートを開き、端末への保存や他のアプリへの送信ができます（対応していない環境ではダウンロードします）。ファイル名はいずれもタイトル＋「.pdf」（例：'+esc(pdfFileName())+'）です。</p>'));
  (function(){
    var curDef = pdfTemplateDef(state.pdfTemplate);
    var tplCard = el('<div class="card tpl-select-card"></div>');
    tplCard.appendChild(el('<span class="tpl-select-label" id="pdfTemplateLabel">テンプレート</span>'));
    var list = el('<div class="tpl-radio-list" role="radiogroup" aria-labelledby="pdfTemplateLabel"></div>');
    var previewWrap = el('<div class="tpl-preview-wrap"></div>');
    var previewBox = el('<div class="tpl-preview-svg"></div>');
    previewBox.innerHTML = templatePreviewSvg(state.pdfTemplate);
    previewWrap.appendChild(previewBox);
    var cap = el('<div class="tpl-preview-cap"></div>');
    cap.innerHTML = '<b>'+esc(curDef.name)+'</b> ― '+esc(curDef.desc);
    previewWrap.appendChild(cap);
    function refreshPreview(id){
      var nd = pdfTemplateDef(id);
      previewBox.innerHTML = templatePreviewSvg(id);
      cap.innerHTML = '<b>'+esc(nd.name)+'</b> ― '+esc(nd.desc);
      list.querySelectorAll(".tpl-radio").forEach(function(lab){
        var inp = lab.querySelector("input[type=radio]");
        lab.classList.toggle("is-selected", !!(inp && inp.checked));
      });
    }
    PDF_TEMPLATES.forEach(function(t){
      var lab = el('<label class="tpl-radio'+(state.pdfTemplate===t.id?" is-selected":"")+'"></label>');
      var inp = document.createElement("input");
      inp.type = "radio"; inp.name = "pdfTemplate"; inp.value = t.id;
      inp.checked = state.pdfTemplate===t.id;
      inp.setAttribute("aria-label", t.name);
      lab.appendChild(inp);
      var main = el('<span class="tpl-radio-main"></span>');
      main.appendChild(el('<span class="tpl-radio-name">'+esc(t.name)+'</span>'));
      main.appendChild(el('<span class="tpl-radio-desc">'+esc(t.desc)+'</span>'));
      var sw = el('<span class="tpl-radio-swatches"></span>');
      sw.innerHTML = t.swatches.map(function(c){ return '<span class="tpl-swatch" style="background:'+esc(c)+'"></span>'; }).join("");
      main.appendChild(sw);
      lab.appendChild(main);
      inp.addEventListener("change", function(){
        if (!inp.checked) return;
        state.pdfTemplate = t.id;
        savePdfTemplateId(t.id);
        refreshPreview(t.id);
      });
      list.appendChild(lab);
    });
    tplCard.appendChild(list);
    tplCard.appendChild(el('<p class="tpl-select-note">選択はこの端末に保存されます（JSONには含まれません）。下の見本は表紙とページの雰囲気を示すモックです。実際の文字や内容はあなたのしおりのものになります。</p>'));
    tplCard.appendChild(previewWrap);
    sec.appendChild(tplCard);
  })();
  var fs = document.createElement("fieldset");
  var card = el('<div class="card"></div>');
  if (!state.pdfEntries.length) card.appendChild(el('<p class="empty">カテゴリがまだありません。先に各コンテンツでカテゴリを作成してください。</p>'));
  state.pdfEntries.forEach(function(entry, i){
    var cat = findCategory(entry.contentType, entry.categoryId);
    if (!cat) return;
    var row = el('<div class="pdf-entry"></div>');
    var lab = el('<label class="vis"><input type="checkbox"> 表示</label>');
    var cb = lab.querySelector("input"); cb.checked = entry.visible===1;
    cb.addEventListener("change", function(){ entry.visible = cb.checked?1:0; });
    row.appendChild(lab);
    row.appendChild(el('<span class="etitle">'+esc(CONTENT_LABELS[entry.contentType])+" ｜ "+esc(cat.title||"（カテゴリ名未入力）")+' <span style="color:var(--ink2);font-size:.82rem">（'+cat.items.length+'件）</span></span>'));
    row.appendChild(smallBtn("↑","上へ", function(){ if(move(state.pdfEntries,i,-1)) render(); }, i===0));
    row.appendChild(smallBtn("↓","下へ", function(){ if(move(state.pdfEntries,i,1)) render(); }, i===state.pdfEntries.length-1));
    card.appendChild(row);
  });
  fs.appendChild(card);
  var btnRow = el('<div class="pdf-btn-row"></div>');
  var genBtn = el('<button type="button" class="primary gen-open-btn" id="btnGenPdfOpen">'+((state.pdfBusy && state.pdfActive==="open") ? "生成中…" : "プレビュー")+'</button>');
  genBtn.disabled = state.pdfBusy;
  genBtn.addEventListener("click", function(){ generateAndOpenPdf(); });
  btnRow.appendChild(genBtn);
  var shareBtn = el('<button type="button" class="share-save-btn" id="btnGenPdfShare">'+((state.pdfBusy && state.pdfActive==="share") ? "生成中…" : "共有・保存")+'</button>');
  shareBtn.disabled = state.pdfBusy;
  shareBtn.addEventListener("click", function(){ generateAndSharePdf(); });
  btnRow.appendChild(shareBtn);
  fs.appendChild(btnRow);
  var status = el('<p id="pdfGenStatus" role="status" aria-live="polite" style="font-size:.88rem;color:var(--ink2);margin:.6rem 0 0"></p>');
  status.textContent = state.pdfStatus || "";
  fs.appendChild(status);
  sec.appendChild(fs);
}

/* ============ PDF生成（pdf-lib + fontkit、Noto Sans JP サブセット埋め込み） ============ */
var fontCache = {};
async function loadFont(kind){
  if (fontCache[kind]) return fontCache[kind];
  var res = await fetch(FONT_URLS[kind]);
  if (!res.ok) throw new Error("フォントの読み込みに失敗しました（"+kind+"）");
  fontCache[kind] = await res.arrayBuffer();
  return fontCache[kind];
}
function safeTextW(font, s, size){
  if (!s) return 0;
  try { return font.widthOfTextAtSize(s, size); }
  catch(e){
    var w = 0;
    for (var i=0;i<s.length;i++){ w += (s.charCodeAt(i) < 128 ? size*0.55 : size); }
    return w;
  }
}
function wrapText(text, font, size, maxW){
  // pdf-libは自動改行しないため、ここで幅計算して折り返す。
  // ・英数字の並び（日付・時刻・金額の数字・URLなど）は1語として扱い、途中で割らない
  // ・行頭に来てはいけない文字（、。）」など）と、行末に来てはいけない文字（「（など）に配慮する
  var START_NG = "、。，．・：；？！ー）」』】〕〉》”’%‰℃,.:;?!)]}";
  var END_NG = "（「『【〔〈《“‘([{";
  function tokenize(para){
    var tokens = [], i = 0;
    while (i < para.length){
      var ch = para[i], code = para.charCodeAt(i);
      if (ch === " " || ch === "　"){ tokens.push({ t: ch, space: true }); i++; continue; }
      if (code < 128){
        var j = i;
        while (j < para.length && para.charCodeAt(j) < 128 && para[j] !== " ") j++;
        var tok = para.slice(i, j);
        if (/[0-9]$/.test(tok) && para[j] === "円"){ tok += "円"; j++; }
        tokens.push({ t: tok }); i = j; continue;
      }
      tokens.push({ t: ch }); i++;
    }
    return tokens;
  }
  function wrapPara(para){
    if (para === "") return [""];
    var tokens = tokenize(para);
    var lines = [], cur = "", curW = 0;
    function pushLine(){ lines.push(cur.replace(/[\s　]+$/,"")); cur = ""; curW = 0; }
    tokens.forEach(function(tk){
      var tw = safeTextW(font, tk.t, size);
      if (tk.space){
        if (cur === "") return;
        if (curW + tw <= maxW){ cur += tk.t; curW += tw; }
        return;
      }
      if (curW + tw <= maxW){ cur += tk.t; curW += tw; return; }
      if (tw > maxW){
        // 行幅より長い語（長いURLなど）は、入る分だけ文字単位で割る
        var rest = tk.t;
        while (rest.length){
          if (cur !== "" && safeTextW(font, cur + rest[0], size) > maxW) pushLine();
          var take = "";
          while (rest.length && safeTextW(font, cur + take + rest[0], size) <= maxW){ take += rest[0]; rest = rest.slice(1); }
          if (take === "" && cur === ""){ take = rest[0]; rest = rest.slice(1); }
          cur += take; curW = safeTextW(font, cur, size);
          if (rest.length) pushLine();
        }
        return;
      }
      pushLine();
      cur = tk.t; curW = tw;
    });
    if (cur !== "" || !lines.length) pushLine();
    // 禁則処理：次の行の先頭・この行の末尾を調整する
    for (var i = 0; i < lines.length - 1; i++){
      var guard = 0;
      while (guard++ < 4 && lines[i+1].length && START_NG.indexOf(lines[i+1][0]) >= 0 && lines[i].length > 1){
        lines[i+1] = lines[i].slice(-1) + lines[i+1];
        lines[i] = lines[i].slice(0, -1);
      }
      guard = 0;
      while (guard++ < 4 && lines[i].length > 1 && END_NG.indexOf(lines[i].slice(-1)) >= 0){
        lines[i+1] = lines[i].slice(-1) + lines[i+1];
        lines[i] = lines[i].slice(0, -1);
      }
    }
    return lines;
  }
  var out = [];
  String(text).split("\n").forEach(function(para){
    wrapPara(para).forEach(function(l){ out.push(l); });
  });
  return out.length ? out : [""];
}
function itemLines(key, it, cat, idx){
  // {text, link?} の配列を返す
  var L = [];
  function add(t){ if (t!=null && String(t)!=="") L.push({text:String(t)}); }
  if (key==="schedule"){
    var when = [it.date, (it.startTime||"")+(it.endTime?"〜"+it.endTime:"")].filter(Boolean).join("　");
    if (isMoveItem(it)){
      add(moveHeading(cat, idx));
      add(when || null);
      add(moveContent(it) || null);
      return L;
    }
    add(when || "（日時未入力の予定）");
    add(it.description);
    var rloc = resolveScheduleLocation(it);
    add(rloc.name ? "場所："+rloc.name : null);
    if (rloc.url){ if (isHttpUrl(rloc.url)) L.push({text:"場所のリンク："+rloc.url, link:rloc.url}); else add("場所のリンク："+rloc.url); }
    if (!when && !it.description && !rloc.name) { /* 上で日時未入力を出している */ }
  }
  if (key==="participants"){
    add((it.name||"（名前未入力）") + "（" + ["未定","参加","欠席"][it.attendanceStatus||0] + "）");
    add(it.contact ? "連絡先："+it.contact : null); add(it.note);
  }
  if (key==="locations"){
    add(it.name||"（名称未入力）"); add(it.address ? "住所："+it.address : null);
    if (it.url){ if (isHttpUrl(it.url)) L.push({text:"URL："+it.url, link:it.url}); else add("URL："+it.url); }
    add(it.note);
  }
  if (key==="packing_list"){
    var q = it.quantity!=null ? "　"+it.quantity+(it.unit||"") : "";
    add("・"+(it.name||"（名称未入力）")+q+"　["+((it.checked===1)?"チェック済み":"未チェック")+"]");
    add(it.assigneeId!=null ? "担当："+participantName(it.assigneeId) : null); add(it.note);
  }
  if (key==="budget"){
    add("・"+(it.name||"（項目名未入力）")+"："+fmtYen(it.amount)+"（"+(it.paymentStatus===1?"支払済み":"未払い")+"）");
    add(it.payerId!=null ? "支払者："+participantName(it.payerId) : null); add(it.note);
    var sp = calcSplit(it.amount, it.splitParticipantIds);
    if (it.amount!=null && !sp) add("割り勘対象者が未選択（計算対象外）");
    else if (sp) add("割り勘 → "+sp.map(function(s){return participantName(s.id)+" "+fmtYen(s.share);}).join(" ／ "));
  }
  if (key==="tasks"){
    add("・"+(it.name||"（タスク名未入力）")+"　["+((it.completed===1)?"完了":"未完了")+"]");
    add(it.deadline ? "期限："+it.deadline : null);
    add(it.assigneeId!=null ? "担当："+participantName(it.assigneeId) : null); add(it.note);
  }
  if (key==="meals"){
    var q2 = it.quantity!=null ? "　"+it.quantity+(it.unit||"") : "";
    add("・"+(it.name||"（料理名未入力）")+q2);
    if (it.ingredients && it.ingredients.length) add("材料："+it.ingredients.join("、"));
    add(it.note);
  }
  if (key==="memo"){
    add((it.priority===1?"【重要】":"")+(it.title||"（見出し未入力）")); add(it.body);
  }
  return L;
}
async function generatePdf(){
  if (!window.PDFLib) throw new Error("PDFライブラリの読み込みに失敗しました");
  var PDFDocument = window.PDFLib.PDFDocument, rgb = window.PDFLib.rgb;
  var doc = await PDFDocument.create();
  doc.registerFontkit(window.fontkit);
  // サブセット化すると日本語グリフが欠けて文字が空白になる事例があったため、フル埋め込みにする
  var regular = await doc.embedFont(await loadFont("regular"), { subset: false });
  var bold = regular;
  try { bold = await doc.embedFont(await loadFont("bold"), { subset: false }); } catch(e){ bold = regular; }

  var PAGE_W = 595.28, PAGE_H = 841.89; /* A4縦 */
  var tplId = state.pdfTemplate || "camp";
  if (["camp","resort","retro","deep","aurora","nuance","lucia"].indexOf(tplId) < 0) tplId = "camp";
  var WHITE = rgb(1,1,1);
  var INK, SUB, ACCENT, ACCENT_DARK, LINK, LIGHT, LINEC, PAGE_BG, COVER_BG, COVER_TEXT, COVER_META, TABLE_HEADER_BG;
  var MARK, MARK2, HEAD_INK;
  /* 全テンプレート共通のモダン化：全ページにグラデーション背景（BG_GRAD、{p:位置0=上〜1=下, c:[r,g,b]}）を敷き、
     本文エリアの背後に半透明の面（PAGE_PANEL）を置く。PAGE_BG は単色フォールバック用 */
  var BG_GRAD = null, PAGE_PANEL = null, COVER_OP = 1;
  var activeSectionIdx = 0;
  if (tplId==="resort"){
    INK = rgb(0.078,0.259,0.306); /* 深い海の紺 #14424E */
    SUB = rgb(0.32,0.44,0.47);
    ACCENT = rgb(0.09,0.639,0.596); /* ターコイズ #17A398 */
    ACCENT_DARK = rgb(0.071,0.529,0.486); /* 濃ターコイズ #12877C */
    LINK = rgb(0.05,0.45,0.42);
    LIGHT = rgb(0.918,0.965,0.98); /* 空色の淡色 */
    LINEC = rgb(0.55,0.8,0.9);
    PAGE_BG = rgb(0.984,0.957,0.902);
    BG_GRAD = [ {p:0, c:[0.682,0.882,0.949]}, {p:0.45, c:[0.984,0.957,0.902]}, {p:1, c:[1,0.87,0.78]} ]; /* 空色→砂色→珊瑚の気配 */
    PAGE_PANEL = { color: WHITE, opacity: 0.5, border: WHITE, borderOpacity: 0.8 };
    COVER_OP = 0.72;
    COVER_BG = rgb(1,0.992,0.976); COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT_DARK;
    MARK = rgb(1,0.494,0.404); /* 珊瑚 #FF7E67 */
    MARK2 = rgb(1,0.788,0.302); /* 黄色 #FFC94D */
    HEAD_INK = INK;
  } else if (tplId==="retro"){
    INK = rgb(0.29,0.227,0.157); /* 焦げ茶 #4A3A28 */
    SUB = rgb(0.5,0.42,0.29);
    ACCENT = rgb(0.706,0.333,0.176); /* レンガ色 #B4552D */
    ACCENT_DARK = ACCENT;
    LINK = rgb(0.62,0.28,0.14);
    LIGHT = rgb(0.945,0.902,0.784); /* マスタードの淡色 */
    LINEC = rgb(0.8,0.58,0.22);
    PAGE_BG = rgb(0.965,0.937,0.867);
    BG_GRAD = [ {p:0, c:[0.949,0.78,0.43]}, {p:0.4, c:[0.965,0.937,0.867]}, {p:1, c:[0.9,0.83,0.66]} ]; /* マスタード→生成り→温かいベージュ */
    PAGE_PANEL = { color: rgb(1,0.99,0.95), opacity: 0.55, border: ACCENT, borderOpacity: 0.45 };
    COVER_OP = 0.92;
    COVER_BG = rgb(0.984,0.965,0.914); COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT;
    MARK = rgb(0.851,0.643,0.255); /* マスタード */
    MARK2 = rgb(0.478,0.518,0.314); /* オリーブ #7A8450 */
    HEAD_INK = ACCENT;
  } else if (tplId==="deep"){
    INK = rgb(0.941,0.976,1); /* #F0F9FF */
    SUB = rgb(0.659,0.847,0.941); /* #A8D8F0 */
    ACCENT = rgb(0.22,0.741,0.973); /* シアン #38BDF8 */
    ACCENT_DARK = rgb(0.027,0.349,0.522); /* #075985 */
    LINK = rgb(0.49,0.827,0.988); /* #7DD3FC */
    LIGHT = rgb(0.12,0.44,0.63); /* 帯行：白を重ねたような明るい青 */
    LINEC = rgb(0.45,0.72,0.89);
    PAGE_BG = rgb(0.031,0.184,0.286); /* #082F49 */
    BG_GRAD = [ {p:0, c:[0.055,0.647,0.914]}, {p:0.18, c:[0.008,0.518,0.78]}, {p:0.5, c:[0.012,0.412,0.631]}, {p:1, c:[0.031,0.184,0.286]} ]; /* アプリEと同じ #0ea5e9→#0369a1→#082f49 系。本文域は早めに濃くして白文字を読みやすく */
    PAGE_PANEL = { color: WHITE, opacity: 0.1, border: rgb(0.7,0.9,1), borderOpacity: 0.5 }; /* ガラス風 */
    COVER_OP = 0.14;
    COVER_BG = WHITE; COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT_DARK;
    MARK = ACCENT;
    MARK2 = rgb(0.49,0.827,0.988);
    HEAD_INK = INK;
  } else if (tplId==="aurora"){
    INK = rgb(0.141,0.122,0.306); /* 濃い紺 #241F4E */
    SUB = rgb(0.32,0.3,0.46);
    ACCENT = rgb(0.486,0.227,0.929); /* 紫 #7C3AED */
    ACCENT_DARK = rgb(0.427,0.157,0.851); /* #6D28D9 */
    LINK = rgb(0.4,0.14,0.8);
    LIGHT = rgb(0.97,0.95,1);
    LINEC = rgb(0.8,0.74,0.97);
    PAGE_BG = rgb(0.85,0.8,0.98);
    BG_GRAD = [ {p:0, c:[0.49,0.827,0.988]}, {p:0.5, c:[0.655,0.545,0.98]}, {p:1, c:[0.976,0.659,0.831]} ]; /* アプリDと同じ 空色→紫→ピンク */
    PAGE_PANEL = { color: WHITE, opacity: 0.38, border: WHITE, borderOpacity: 0.7 }; /* ガラス風 */
    COVER_OP = 0.5;
    COVER_BG = WHITE; COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT_DARK;
    MARK = ACCENT;
    MARK2 = rgb(0.925,0.282,0.6); /* ピンク #EC4899 */
    HEAD_INK = rgb(0.298,0.114,0.584); /* #4C1D95 */
  } else if (tplId==="nuance"){
    INK = rgb(0.184,0.165,0.149); /* 墨色 #2F2A26 */
    SUB = rgb(0.45,0.42,0.37);
    ACCENT = rgb(0.298,0.353,0.314); /* #4C5A50 */
    ACCENT_DARK = ACCENT;
    LINK = rgb(0.26,0.32,0.28);
    LIGHT = rgb(0.925,0.906,0.859); /* #ECE7DB */
    LINEC = rgb(0.72,0.66,0.55);
    PAGE_BG = rgb(0.914,0.882,0.827); /* #E9E1D3 */
    BG_GRAD = [ {p:0, c:[0.929,0.902,0.847]}, {p:1, c:[0.867,0.824,0.749]} ]; /* アプリFと同じ くすみベージュ */
    PAGE_PANEL = { color: WHITE, opacity: 0.6, border: rgb(0.8,0.74,0.63), borderOpacity: 0.9 };
    COVER_OP = 0.95;
    COVER_BG = WHITE; COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT;
    MARK = ACCENT;
    MARK2 = rgb(0.66,0.6,0.5);
    HEAD_INK = INK;
  } else if (tplId==="lucia"){
    INK = rgb(0.106,0.227,0.373); /* 濃紺 #1B3A5F */
    SUB = rgb(0.36,0.46,0.58); /* 青みグレー */
    ACCENT = rgb(0.72,0.55,0.14); /* 金（枠線用に少し深めた色） */
    ACCENT_DARK = rgb(0.07,0.16,0.30); /* 濃紺 #12294D */
    LINK = rgb(0.08,0.35,0.68);
    LIGHT = rgb(0.93,0.96,0.99); /* 帯行：ごく淡い水色 */
    LINEC = rgb(0.65,0.75,0.87); /* 淡い水色の罫 */
    PAGE_BG = rgb(0.98,0.99,1);
    BG_GRAD = [ {p:0, c:[0.97,0.985,1]}, {p:1, c:[0.88,0.93,0.99]} ]; /* 背景イラストが読めなかった場合のフォールバック：白→淡い水色 */
    PAGE_PANEL = { color: WHITE, opacity: 0.55, border: rgb(0.79,0.64,0.15), borderOpacity: 0.55 }; /* 白の半透明面＋金の細枠 */
    COVER_OP = 0.62;
    COVER_BG = WHITE; COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT_DARK;
    MARK = rgb(0.79,0.64,0.15); /* 金 #C9A227 */
    MARK2 = rgb(0.45,0.66,0.88); /* 水色 */
    HEAD_INK = INK;
  } else {
    tplId = "camp";
    INK = rgb(0.231,0.184,0.165); /* 焦げ茶 #3B2F2A */
    SUB = rgb(0.44,0.39,0.32);
    ACCENT = rgb(0.184,0.29,0.235); /* 森の緑 #2F4A3C */
    ACCENT_DARK = rgb(0.851,0.49,0.243); /* 焚き火オレンジ #D97D3E */
    LINK = rgb(0.6,0.32,0.09);
    LIGHT = rgb(0.93,0.94,0.87); /* 若草色の淡色 */
    LINEC = rgb(0.62,0.7,0.55);
    PAGE_BG = rgb(0.969,0.953,0.914);
    BG_GRAD = [ {p:0, c:[0.78,0.86,0.74]}, {p:0.5, c:[0.94,0.93,0.85]}, {p:1, c:[0.92,0.85,0.72]} ]; /* 森の若緑→生成り→温かい砂色 */
    PAGE_PANEL = { color: WHITE, opacity: 0.5, border: ACCENT, borderOpacity: 0.35 };
    COVER_OP = 0.8;
    COVER_BG = rgb(1,0.992,0.965); COVER_TEXT = INK; COVER_META = SUB; TABLE_HEADER_BG = ACCENT;
    MARK = ACCENT_DARK; /* 焚き火オレンジ */
    MARK2 = rgb(0.42,0.561,0.443); /* 苔色 #6B8F71 */
    HEAD_INK = ACCENT;
  }
  /* ルシア：背景イラスト（assets/lucia-bg.jpg）を全ページの地にする。読み込めなければ BG_GRAD にフォールバック */
  var luciaImg = null;
  if (tplId==="lucia"){
    try {
      var lres = await fetch("assets/lucia-bg.jpg");
      if (lres.ok) luciaImg = await doc.embedJpg(await lres.arrayBuffer());
    } catch(e){ luciaImg = null; }
  }
  /* グラデーション補間（t=0がページ上端、1が下端） */
  function gradRgb(t){
    var stops = BG_GRAD;
    if (t <= stops[0].p) return rgb(stops[0].c[0], stops[0].c[1], stops[0].c[2]);
    for (var gi = 1; gi < stops.length; gi++){
      if (t <= stops[gi].p){
        var a = stops[gi-1], b = stops[gi], f = (t - a.p) / Math.max(0.0001, b.p - a.p);
        return rgb(a.c[0]+(b.c[0]-a.c[0])*f, a.c[1]+(b.c[1]-a.c[1])*f, a.c[2]+(b.c[2]-a.c[2])*f);
      }
    }
    var last = stops[stops.length-1];
    return rgb(last.c[0], last.c[1], last.c[2]);
  }
  /* 見出し専用フォント：キャンプ／レトロポスターは明朝体（Shippori Mincho）を
     表紙タイトルと章見出しにだけ使う。本文は Noto Sans JP のまま。
     リゾートは追加フォントなしで、ゴシック太字＋字間（トラッキング）で軽さを出す */
  var headFont = bold;
  var headIsMincho = false;
  if (tplId==="camp" || tplId==="retro"){
    try { headFont = await doc.embedFont(await loadFont("minchoBold"), { subset: false }); headIsMincho = true; } catch(e){ headFont = bold; }
  }
  /* Shippori Mincho には全角縦線「｜」など一部のグリフが収録されておらず、
     そのまま描画すると豆腐（□）になる。見出しフォント（明朝）で描く文字列だけ、
     収録済みの等価文字へ置換する。本文フォント（Noto Sans JP）には「｜」があるため
     目次などはそのまま。置換先の有無はフォント実ファイルの cmap で確認済み */
  var HEAD_GLYPH_FIX = { "｜":"|", "＂":"\"", "＇":"'", "＜":"<", "＞":">", "＾":"^", "＿":"_", "｀":"`", "‑":"‐", "゠":"＝", "◯":"○" };
  function headSafe(text){
    if (!headIsMincho || text == null) return text;
    return String(text).replace(/[｜＂＇＜＞＾＿｀‑゠◯]/g, function(c){ return HEAD_GLYPH_FIX[c] || c; });
  }
  var headTracking = tplId==="resort" ? 1.3 : (tplId==="aurora" ? 0.9 : (tplId==="nuance" ? 0.5 : 0));
  /* 字間付きの折り返し（リゾート見出し用）：1文字ごとの幅＋トラッキングで測る */
  function wrapTracked(text, font, size, maxW, tracking){
    if (!tracking) return wrapText(text, font, size, maxW);
    var lines = [], cur = "";
    function wOf(s){ var w = 0; for (var i=0;i<s.length;i++) w += safeTextW(font, s[i], size) + (i>0 ? tracking : 0); return w; }
    for (var i=0;i<text.length;i++){
      var ch = text[i];
      if (ch === "\n"){ lines.push(cur); cur = ""; continue; }
      if (cur !== "" && wOf(cur + ch) > maxW){ lines.push(cur); cur = ch; }
      else cur += ch;
    }
    lines.push(cur);
    return lines;
  }
  function trackedWidth(font, s, size, tracking){
    if (!tracking) return safeTextW(font, s, size);
    var w = 0;
    for (var i=0;i<s.length;i++) w += safeTextW(font, s[i], size) + (i>0 ? tracking : 0);
    return w;
  }
  var SCALES = [1, 0.93, 0.86, 0.79, 0.73, 0.67, 0.61, 0.55];
  var BOTTOM = 46;

  /* スケールごとの寸法（文字・余白・行間を段階的に小さくする） */
  function dims(s){
    /* 共通の型：余白を多めに取る雑誌風レイアウト（全テンプレート共通） */
    var baseM = 54;
    var m = baseM * (0.8 + 0.2 * s);
    var top = 46 * s + 6;
    return { s:s, M:m, CW: PAGE_W - m*2, TOP: top };
  }
  function capOf(s){ var d = dims(s); return PAGE_H - d.TOP - BOTTOM; }

  /* ---------- ブロック構築（スケールsで組み立てる） ---------- */
  function makeBuilders(blocks, s){
    var d = dims(s), CW = d.CW;
    function textBlock(lines, baseSize, font, gapAfter, color, opts){
      opts = opts || {};
      var size = baseSize * s;
      var indent = (opts.indent || 0) * s;
      var wrapped = [];
      lines.forEach(function(ln){
        wrapText(ln.text, font, size, CW - indent).forEach(function(w){ wrapped.push({ text:w, link:ln.link }); });
      });
      if (!wrapped.length) wrapped.push({ text:"" });
      blocks.push({ type:"text", lines:wrapped, size:size, font:font, gapAfter:gapAfter * s, color:color||INK, lh:size*1.55, indent:indent, heading:!!opts.heading });
    }
    function headingBlock(text){
      text = headSafe(text);
      var size = 13.5 * s, lh = 19 * s;
      var tracking = headTracking * s;
      /* 左に小さなモチーフ（イラスト）を置くぶん、本文幅を少し狭める */
      var wrapped = wrapTracked(text, headFont, size, CW - 26 * s, tracking);
      var pad = 14 * s; /* 上4＋下10（細い罫線の位置を含む） */
      blocks.push({ type:"heading", lines:wrapped, size:size, lh:lh, h: pad + wrapped.length * lh, gapAfter:12 * s, heading:true, text:text, sectionIdx:activeSectionIdx, font:headFont, tracking:tracking });
    }
    function tableBlock(header, rows, fracs, aligns, gapAfter){
      var size = 10 * s, lh = 14 * s;
      var colW = fracs.map(function(f){ return CW * f; });
      var rowLines = rows.map(function(row){
        return row.map(function(cell, ci){ return wrapText(String(cell), regular, size, colW[ci] - Math.max(8, 12 * s)); });
      });
      var rowH = rowLines.map(function(rl){
        var m2 = 1; rl.forEach(function(c){ m2 = Math.max(m2, c.length); });
        return Math.max(20 * s, m2 * lh + 7 * s);
      });
      blocks.push({ type:"table", header:header, rows:rows, rowLines:rowLines, rowH:rowH, colW:colW, aligns:aligns, size:size, lh:lh, headerH:Math.max(18, 23 * s), gapAfter:gapAfter * s, sectionIdx:activeSectionIdx });
    }
    return { textBlock:textBlock, headingBlock:headingBlock, tableBlock:tableBlock, CW:CW, blocks:blocks, s:s };
  }
  function unitsOf(b){ return b.type==="text" ? b.lines.length : (b.type==="table" ? b.rows.length : 1); }
  function segHeight(b, from, count, isLast){
    if (b.type==="text") return count * b.lh + (isLast ? b.gapAfter : 0);
    if (b.type==="table"){
      var h = b.headerH;
      for (var i=0;i<count;i++) h += b.rowH[from+i];
      return h + (isLast ? b.gapAfter : 0);
    }
    return b.h + (b.gapAfter||0);
  }
  function totalHeight(blocks){
    var h = 0;
    blocks.forEach(function(b){ h += segHeight(b, 0, unitsOf(b), true); });
    return h;
  }

  var bi = contents().basic_info;
  var visibleEntries = state.pdfEntries.filter(function(e){ return e.visible===1; });
  var lastBudgetPos = -1;
  visibleEntries.forEach(function(e, i){ if (e.contentType==="budget") lastBudgetPos = i; });

  function scheduleBlocks(B, it, cat, idx){
    var timeRange = (it.startTime||"") + (it.endTime ? "〜" + it.endTime : "");
    var when = [it.date, timeRange].filter(Boolean).join("　");
    if (isMoveItem(it)){
      B.textBlock([{text: (when ? when + "　" : "") + moveHeading(cat, idx)}], 11.5, bold, 2, INK);
      var mc = moveContent(it);
      if (mc) B.textBlock([{text: mc}], 10.5, regular, 12, INK, {indent:10});
      else B.blocks[B.blocks.length-1].gapAfter = 12 * B.s;
      return;
    }
    var rl = resolveScheduleLocation(it);
    var mainTitle = rl.name || it.description || "（未入力の予定）";
    B.textBlock([{text: (when ? when + "　" : "") + mainTitle}], 11.5, bold, 2, INK);
    var details = [];
    if (rl.name && it.description) details.push({text: it.description});
    if (rl.name && mainTitle !== rl.name) details.push({text: "場所：" + rl.name});
    if (!when && !rl.name && !it.description) details.push({text: "（日時未入力の予定）"});
    if (rl.url){
      if (isHttpUrl(rl.url)) details.push({text: rl.url, link: rl.url});
      else details.push({text: "場所のリンク：" + rl.url});
    }
    if (details.length) B.textBlock(details, 10.5, regular, 12, INK, {indent:10});
    else B.blocks[B.blocks.length-1].gapAfter = 12 * B.s;
  }
  function settlementBlocks(B){
    var st = budgetSettlement();
    B.textBlock([{text:"清算まとめ"}], 13, headFont, 4, HEAD_INK);
    B.textBlock([{text:"全員の合計金額：" + fmtYen(st.totalAll)}], 11.5, bold, 2, INK);
    if (st.excluded.length) B.textBlock([{text:"うち清算対象の合計（割り勘対象者が選択された費用のみ）：" + fmtYen(st.totalIncluded)}], 10.5, regular, 6, SUB);
    if (st.includedCount===0){
      B.textBlock([{text:"割り勘対象者が選択された費用はまだありません。"}], 10.5, regular, 6, SUB);
    } else {
      B.textBlock([{text:"各人の合計金額"}], 11, bold, 3, INK);
      var rows = st.rows.map(function(r){ return [r.name, fmtYen(r.paid), fmtYen(r.burden), fmtSignedYen(r.diff)]; });
      B.tableBlock(["参加者","支払った合計","負担する合計","差額"], rows, [0.34,0.22,0.22,0.22], ["left","right","right","right"], 8);
      B.textBlock([{text:"差額＝支払った合計 − 負担する合計（プラスは受け取る側、マイナスは払う側）"}], 9.5, regular, 8, SUB);
      B.textBlock([{text:"誰が誰にいくら払うか"}], 11, bold, 3, INK);
      if (st.allZero || !st.transfers.length){
        B.textBlock([{text:"清算は不要です"}], 11, bold, 8, INK);
      } else {
        B.textBlock(st.transfers.map(function(tr){ return {text: tr.fromName + " → " + tr.toName + "：" + fmtYen(tr.amount)}; }), 11, regular, 8, INK, {indent:10});
      }
    }
    if (st.excluded.length){
      B.textBlock([{text:"清算に含まれない費用"}], 11, bold, 3, INK);
      var exLines = st.excluded.map(function(x){ return {text: "・" + x.name + (x.catTitle ? "（" + x.catTitle + "）" : "") + "：" + fmtYen(x.amount)}; });
      exLines.push({text:"割り勘対象者が未選択のため清算には含まれていません（全員の合計金額には含まれています）。"});
      B.textBlock(exLines, 10.5, regular, 10, INK, {indent:10});
    }
  }

  /* カテゴリ1件分のブロックをスケールsで組む */
  function buildCategoryBlocks(entry, epos, s){
    var cat = findCategory(entry.contentType, entry.categoryId);
    if (!cat) return null;
    activeSectionIdx = epos;
    var blocks = [];
    var B = makeBuilders(blocks, s);
    var headingText = CONTENT_LABELS[entry.contentType] + " ｜ " + (cat.title||"（カテゴリ名未入力）");
    B.headingBlock(headingText);
    if (!cat.items.length) B.textBlock([{text:"（アイテムなし）"}], 10.5, regular, 12, SUB);
    cat.items.forEach(function(it, idx){
      if (entry.contentType==="schedule"){ scheduleBlocks(B, it, cat, idx); return; }
      var lines = itemLines(entry.contentType, it, cat, idx);
      if (!lines.length) return;
      B.textBlock([lines[0]], 11, bold, 1, INK);
      if (lines.length > 1) B.textBlock(lines.slice(1), 10.5, regular, 12, INK, {indent:10});
      else blocks[blocks.length-1].gapAfter = 12 * s;
    });
    if (entry.contentType==="budget" && epos===lastBudgetPos) settlementBlocks(B);
    return { blocks:blocks, headingText:headingText, sectionIdx:epos };
  }
  function buildNoteBlocks(s){
    activeSectionIdx = 0;
    var blocks = [];
    var B = makeBuilders(blocks, s);
    B.textBlock([{text:"表示対象のカテゴリが選択されていません。PDF構成で「表示」にチェックを入れてください。"}], 11, regular, 8, SUB);
    return { blocks:blocks, headingText:"", sectionIdx:0 };
  }

  /* ---------- セクションをページに割る（まず1ページに収まるスケールを探す） ---------- */
  function paginateSection(built, s){
    var blocks = built.blocks;
    var cap = capOf(s);
    /* 続きページの先頭に付ける見出し（カテゴリ名＋（続き）） */
    var contBlocks = null, contH = 0;
    if (built.headingText){
      if (typeof built.sectionIdx==="number") activeSectionIdx = built.sectionIdx;
      contBlocks = [];
      var CB = makeBuilders(contBlocks, s);
      CB.headingBlock(built.headingText + "（続き）");
      contH = totalHeight(contBlocks);
    }
    var pagesSegs = [], curSegs = [], curH = 0, pageIdx = 0;
    function capHere(){ return cap - (pageIdx>0 ? contH : 0); }
    function flush(){ pagesSegs.push(curSegs); curSegs = []; curH = 0; pageIdx++; }
    blocks.forEach(function(block, bi2){
      var total = unitsOf(block);
      if (block.heading && bi2 < blocks.length - 1 && curSegs.length){
        var next = blocks[bi2+1];
        var nCount = next.type==="table" ? 1 : Math.min(2, unitsOf(next));
        var need = segHeight(block, 0, total, true) + segHeight(next, 0, nCount, false);
        if (curH + need > capHere()) flush();
      }
      if (block.type==="cover" || block.type==="heading"){
        var bh = segHeight(block, 0, 1, true);
        if (curSegs.length && curH + bh > capHere()) flush();
        curSegs.push({ block:block, from:0, count:1, last:true });
        curH += bh;
        return;
      }
      var placed = 0;
      while (placed < total){
        var remaining = capHere() - curH;
        var left = total - placed;
        var allH = segHeight(block, placed, left, true);
        if (allH <= remaining){
          curSegs.push({ block:block, from:placed, count:left, last:true });
          curH += allH; placed = total; break;
        }
        if (block.type==="text"){
          var canFit = Math.floor(remaining / block.lh);
          if (canFit >= 1 && curSegs.length){
            var take = canFit;
            if (left - take === 1 && take > 1) take -= 1;
            curSegs.push({ block:block, from:placed, count:take, last:false });
            curH += take * block.lh; placed += take; flush();
          } else if (!curSegs.length){
            var take2 = Math.max(1, Math.floor(capHere() / block.lh));
            if (take2 >= left){
              curSegs.push({ block:block, from:placed, count:left, last:true });
              curH += segHeight(block, placed, left, true); placed = total;
            } else {
              curSegs.push({ block:block, from:placed, count:take2, last:false });
              placed += take2; flush();
            }
          } else flush();
        } else { /* table */
          var fit = 0, hh = block.headerH;
          while (placed + fit < total && hh + block.rowH[placed+fit] <= remaining){ hh += block.rowH[placed+fit]; fit++; }
          if (fit >= 1){
            curSegs.push({ block:block, from:placed, count:fit, last: placed+fit>=total });
            curH += segHeight(block, placed, fit, placed+fit>=total); placed += fit;
            if (placed < total) flush();
          } else if (curSegs.length) flush();
          else {
            curSegs.push({ block:block, from:placed, count:1, last: placed+1>=total });
            curH += segHeight(block, placed, 1, placed+1>=total); placed += 1;
            if (placed < total) flush();
          }
        }
      }
    });
    if (curSegs.length || !pagesSegs.length) pagesSegs.push(curSegs);
    /* 続きページの先頭に見出しを差し込む */
    return pagesSegs.map(function(segs, i){
      if (i===0 || !contBlocks) return segs;
      return [{ block:contBlocks[0], from:0, count:1, last:true }].concat(segs);
    });
  }
  function layoutSection(buildFn){
    for (var i=0;i<SCALES.length;i++){
      var s = SCALES[i];
      var built = buildFn(s);
      if (!built) return null;
      if (totalHeight(built.blocks) <= capOf(s)){
        return { scale:s, pages: paginateSection(built, s) };
      }
    }
    var sMin = SCALES[SCALES.length-1];
    var builtMin = buildFn(sMin);
    if (!builtMin) return null;
    return { scale:sMin, pages: paginateSection(builtMin, sMin) };
  }

  /* ---------- カテゴリごとのレイアウト ---------- */
  var sectionLayouts = [];
  var sectionMeta = []; /* 目次用：ラベルとページ数。開始ページ番号は表紙の実ページ数が決まってから付ける */
  if (!visibleEntries.length){
    var noteLayout = layoutSection(function(s){ return buildNoteBlocks(s); });
    if (noteLayout) sectionLayouts.push(noteLayout);
  }
  visibleEntries.forEach(function(entry, epos){
    var cat = findCategory(entry.contentType, entry.categoryId);
    if (!cat) return;
    var layout = layoutSection(function(s){ return buildCategoryBlocks(entry, epos, s); });
    if (!layout) return;
    sectionLayouts.push(layout);
    sectionMeta.push({ label: CONTENT_LABELS[entry.contentType] + " ｜ " + (cat.title||"（カテゴリ名未入力）"), pages: layout.pages.length });
  });

  /* ---------- 表紙（タイトルブロック＋目次） ---------- */
  var tocItems = [];
  function buildCoverBlocks(s){
    activeSectionIdx = -1;
    var d = dims(s), CW = d.CW;
    var blocks = [];
    var titleSize = 24 * s, titleLh = 32 * s;
    var coverTracking = headTracking * s;
    /* 右上にモチーフ（イラスト）を置くぶん、タイトルの折り返し幅を狭める */
    var titleLines = wrapTracked(headSafe(bi.title || "（タイトル未入力）"), headFont, titleSize, CW - 88 * s, coverTracking);
    var meta = [];
    if (bi.subtitle) meta.push(bi.subtitle);
    if (bi.startDate || bi.endDate) meta.push((bi.startDate||"") + (bi.endDate ? " 〜 " + bi.endDate : ""));
    var metaLines = [];
    meta.forEach(function(m){ wrapText(m, regular, 11.5 * s, CW - 36 * s).forEach(function(w){ metaLines.push(w); }); });
    var h = 34 * s + titleLines.length * titleLh + (metaLines.length ? 8 * s + metaLines.length * 17 * s : 0) + 10 * s;
    blocks.push({ type:"cover", titleLines:titleLines, metaLines:metaLines, titleSize:titleSize, titleLh:titleLh, metaSize:11.5 * s, metaLh:17 * s, h:h, gapAfter:20 * s, heading:true, tracking:coverTracking });
    var B = makeBuilders(blocks, s);
    if (tocItems.length){
      B.textBlock([{text:"目次（カテゴリごとに1ページから始まります）"}], 12, bold, 6, HEAD_INK);
      B.textBlock(tocItems.map(function(t){ return {text: t.label + "　……　" + t.page + "ページ"}; }), 11, regular, 8, INK, {indent:6});
    }
    return { blocks:blocks, headingText:"", sectionIdx:-1 };
  }
  /* 表紙（タイトルブロック＋目次）は独立したページ群として組み立て、最初のカテゴリは
     必ず表紙の次のページから始める。目次の開始ページ番号は「表紙＝1ページ」と決め打ちせず、
     表紙が実際に何ページになるか（目次が長ければ複数ページ）から決める。
     番号の桁数が変わると目次の折り返しが変わり得るため、表紙のページ数が安定するまで組み直す */
  var coverLayout = null;
  var coverPages = 1;
  for (var ci = 0; ci < 4; ci++){
    var pno = coverPages + 1;
    tocItems = sectionMeta.map(function(m){
      var item = { label: m.label, page: pno };
      pno += m.pages;
      return item;
    });
    coverLayout = layoutSection(function(s){ return buildCoverBlocks(s); });
    if (!coverLayout || coverLayout.pages.length === coverPages) break;
    coverPages = coverLayout.pages.length;
  }

  /* ---------- 全ページを組み立てる（表紙の後に改ページし、各カテゴリは必ず新しいページから開始） ---------- */
  var allPages = [];
  if (coverLayout) coverLayout.pages.forEach(function(segs){ allPages.push({ segs:segs, scale:coverLayout.scale }); });
  sectionLayouts.forEach(function(lay){
    lay.pages.forEach(function(segs){ allPages.push({ segs:segs, scale:lay.scale }); });
  });
  if (!allPages.length) allPages.push({ segs:[], scale:1 });

  /* ---------- 描画 ---------- */
  var docTitle = bi.title || "しおり";
  allPages.forEach(function(pg, pageIdx){
    var d = dims(pg.scale), M = d.M, CW = d.CW, TOP = d.TOP;
    var page = doc.addPage([PAGE_W, PAGE_H]);
    if (luciaImg){
      /* 背景イラストを全面に敷く：縦横比を保ったままページ全体を覆い、白狐が右下に来るよう右端・下端を基準に配置する */
      var iScale = Math.max(PAGE_W / luciaImg.width, PAGE_H / luciaImg.height);
      var iW = luciaImg.width * iScale, iH = luciaImg.height * iScale;
      page.drawImage(luciaImg, { x: PAGE_W - iW, y: 0, width: iW, height: iH });
    } else if (BG_GRAD){
      /* 全ページにグラデーション背景を敷く（pdf-libにグラデーション塗りがないため帯状に分割して近似） */
      var BANDS = 56, bandH = PAGE_H / BANDS;
      for (var bi3 = 0; bi3 < BANDS; bi3++){
        page.drawRectangle({ x:0, y:PAGE_H - (bi3+1)*bandH - 0.5, width:PAGE_W, height:bandH + 1, color:gradRgb((bi3+0.5)/BANDS) });
      }
    } else if (PAGE_BG) page.drawRectangle({ x:0, y:0, width:PAGE_W, height:PAGE_H, color:PAGE_BG });
    if (PAGE_PANEL){
      /* 本文エリアの背後に半透明の面（ガラス風カード）を置く。レイアウト寸法には影響しない */
      var panelTop = PAGE_H - TOP + 14, panelBottom = BOTTOM - 12;
      try { page.drawRectangle({ x:M - 16, y:panelBottom, width:CW + 32, height:panelTop - panelBottom, color:PAGE_PANEL.color, opacity:PAGE_PANEL.opacity, borderColor:PAGE_PANEL.border, borderWidth:1, borderOpacity:PAGE_PANEL.borderOpacity }); } catch(e){}
    }
    var y = TOP;
    function addLinkAnnot(x, baseline, wdt, size, url){
      try {
        var annot = doc.context.obj({
          Type:"Annot", Subtype:"Link",
          Rect:[x, baseline - 3, x + wdt, baseline + size + 2],
          Border:[0,0,0],
          A:{ Type:"Action", S:"URI", URI: window.PDFLib.PDFString.of(url) }
        });
        page.node.addAnnot(doc.context.register(annot));
      } catch(e){ /* リンク注釈に失敗しても本文は出す */ }
    }
    /* 字間（トラッキング）付きで1行を描く。tracking=0なら通常描画と同じ */
    function drawTracked(t, x, y0, size, font, color, tracking){
      if (!tracking){ page.drawText(t, { x:x, y:y0, size:size, font:font, color:color }); return; }
      var cx = x;
      for (var i=0;i<t.length;i++){
        if (t[i] !== " ") page.drawText(t[i], { x:cx, y:y0, size:size, font:font, color:color });
        cx += safeTextW(font, t[i], size) + tracking;
      }
    }
    /* テンプレートのモチーフ（イラスト）を pdf-lib の図形だけで描く。
       cx=中心x、baseY=地面のy、u=単位長さ（全体の高さは約19〜22u）。色は各テンプレートの配色を使う */
    function drawMotif(cx, baseY, u){
      function line(x1, y1, x2, y2, th, col){ page.drawLine({ start:{x:x1, y:y1}, end:{x:x2, y:y2}, thickness:th, color:col }); }
      if (tplId==="resort"){
        /* 椰子の木：傾いた幹＋広がる葉＋珊瑚色の実 */
        var TRUNK = rgb(0.54,0.43,0.29);
        line(cx-10*u, baseY, cx+11*u, baseY, 1.1*u, LINEC);
        line(cx-5*u, baseY, cx-2*u, baseY+6*u, 2.6*u, TRUNK);
        line(cx-2*u, baseY+6*u, cx+1*u, baseY+12*u, 2.4*u, TRUNK);
        line(cx+1*u, baseY+12*u, cx+3.5*u, baseY+16.5*u, 2.2*u, TRUNK);
        var kx = cx+3.5*u, ky = baseY+16.5*u;
        line(kx, ky, cx-9*u, baseY+18.5*u, 1.9*u, ACCENT);
        line(cx-9*u, baseY+18.5*u, cx-10.5*u, baseY+16*u, 1.9*u, ACCENT);
        line(kx, ky, cx-5*u, baseY+21*u, 1.9*u, ACCENT);
        line(kx, ky, cx+4.5*u, baseY+21.5*u, 1.9*u, ACCENT);
        line(kx, ky, cx+10*u, baseY+19*u, 1.9*u, ACCENT);
        line(cx+10*u, baseY+19*u, cx+11*u, baseY+16.5*u, 1.9*u, ACCENT);
        try { page.drawCircle({ x:cx+1.8*u, y:baseY+15*u, size:1.7*u, color:MARK }); } catch(e){}
        try { page.drawCircle({ x:cx+5.2*u, y:baseY+14.6*u, size:1.7*u, color:MARK }); } catch(e){}
      } else if (tplId==="retro"){
        /* レトロポスター風：太陽と山並み */
        try { page.drawCircle({ x:cx+1*u, y:baseY+12*u, size:5*u, color:MARK }); } catch(e){}
        try { page.drawCircle({ x:cx+1*u, y:baseY+12*u, size:3.1*u, color:rgb(0.95,0.78,0.42) }); } catch(e){}
        line(cx-11*u, baseY+1.5*u, cx-4.5*u, baseY+10.5*u, 1.9*u, MARK2);
        line(cx-4.5*u, baseY+10.5*u, cx-0.5*u, baseY+5*u, 1.9*u, MARK2);
        line(cx-0.5*u, baseY+5*u, cx+5.5*u, baseY+12.5*u, 1.9*u, MARK2);
        line(cx+5.5*u, baseY+12.5*u, cx+11*u, baseY+1.5*u, 1.9*u, MARK2);
        line(cx-11*u, baseY, cx+11*u, baseY, 1.2*u, ACCENT);
      } else if (tplId==="deep"){
        /* 深海：波と泡 */
        function wave(wy, amp, col){
          var px = cx-11*u, py = baseY+wy;
          for (var wi=1; wi<=6; wi++){
            var nx = cx-11*u + wi*(22*u/6), ny = baseY+wy + ((wi%2===1)? amp : -amp)*0.4;
            line(px, py, nx, ny, 1.7*u, col); px = nx; py = ny;
          }
        }
        wave(3*u, 1.6*u, MARK);
        wave(8*u, 1.4*u, MARK2);
        try { page.drawCircle({ x:cx+6*u, y:baseY+14*u, size:1.8*u, color:MARK2 }); } catch(e){}
        try { page.drawCircle({ x:cx+9.5*u, y:baseY+17.5*u, size:1.3*u, color:MARK2 }); } catch(e){}
        try { page.drawCircle({ x:cx+3*u, y:baseY+18.5*u, size:1.1*u, color:MARK }); } catch(e){}
      } else if (tplId==="aurora"){
        /* オーロラ：きらめき（四芒星）と小さな丸 */
        function spark(sx, sy, r, col){
          line(sx, sy-r, sx, sy+r, 1.7*u, col);
          line(sx-r, sy, sx+r, sy, 1.7*u, col);
          line(sx-r*0.45, sy-r*0.45, sx+r*0.45, sy+r*0.45, 1.2*u, col);
          line(sx-r*0.45, sy+r*0.45, sx+r*0.45, sy-r*0.45, 1.2*u, col);
        }
        spark(cx-3*u, baseY+13*u, 5.5*u, MARK);
        spark(cx+7.5*u, baseY+17*u, 3.2*u, MARK2);
        try { page.drawCircle({ x:cx+8*u, y:baseY+6*u, size:1.5*u, color:MARK }); } catch(e){}
        try { page.drawCircle({ x:cx-9*u, y:baseY+5*u, size:1.2*u, color:MARK2 }); } catch(e){}
        line(cx-11*u, baseY+1*u, cx+11*u, baseY+1*u, 1.1*u, LINEC);
      } else if (tplId==="lucia"){
        /* ルシア：金のきらめき（四芒星）と水色の小さなきらめき */
        function sparkL(sx, sy, r, col){
          line(sx, sy-r, sx, sy+r, 1.6*u, col);
          line(sx-r, sy, sx+r, sy, 1.6*u, col);
          line(sx-r*0.45, sy-r*0.45, sx+r*0.45, sy+r*0.45, 1.1*u, col);
          line(sx-r*0.45, sy+r*0.45, sx+r*0.45, sy-r*0.45, 1.1*u, col);
        }
        sparkL(cx-3*u, baseY+12.5*u, 5.2*u, MARK);
        sparkL(cx+7.5*u, baseY+16.5*u, 3*u, MARK2);
        try { page.drawCircle({ x:cx+8*u, y:baseY+6*u, size:1.4*u, color:MARK }); } catch(e){}
        line(cx-11*u, baseY+1*u, cx+11*u, baseY+1*u, 1.1*u, LINEC);
      } else if (tplId==="nuance"){
        /* ニュアンス：丸と水平線だけのミニマル */
        try { page.drawCircle({ x:cx, y:baseY+13*u, size:4.6*u, color:MARK2 }); } catch(e){}
        line(cx-11*u, baseY+3*u, cx+11*u, baseY+3*u, 1.6*u, ACCENT);
        line(cx-6*u, baseY, cx+6*u, baseY, 1.1*u, LINEC);
      } else {
        /* キャンプ：焚き火（交差した薪＋炎） */
        var LOGC = rgb(0.45,0.30,0.16);
        line(cx-8*u, baseY+0.8*u, cx+8*u, baseY+4.6*u, 2.6*u, LOGC);
        line(cx-8*u, baseY+4.6*u, cx+8*u, baseY+0.8*u, 2.6*u, LOGC);
        try { page.drawEllipse({ x:cx, y:baseY+11*u, xScale:5*u, yScale:7.6*u, color:MARK }); } catch(e){}
        try { page.drawEllipse({ x:cx-4.6*u, y:baseY+8*u, xScale:1.8*u, yScale:3.4*u, color:MARK }); } catch(e){}
        try { page.drawEllipse({ x:cx, y:baseY+8.6*u, xScale:2.7*u, yScale:4.8*u, color:rgb(0.96,0.72,0.32) }); } catch(e){}
      }
    }
    pg.segs.forEach(function(sg){
      var b = sg.block;
      if (b.type==="cover"){
        var topY = PAGE_H - y;
        if (tplId==="camp"){
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:ACCENT, borderWidth:1.2 });
          page.drawRectangle({ x:M, y:topY - 4.5 * pg.scale, width:CW, height:4.5 * pg.scale, color:MARK });
        } else if (tplId==="resort"){
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:ACCENT, borderWidth:1.2 });
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:5, color:MARK });
          try { page.drawCircle({ x:M + 20 * pg.scale, y:topY - 18 * pg.scale, size:5 * pg.scale, color:MARK2 }); } catch(e){}
        } else if (tplId==="deep"){
          /* ガラス風：白の半透明面＋水色の細枠、上辺にシアンの帯 */
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:rgb(0.75,0.92,1), borderWidth:1.2, borderOpacity:0.6 });
          page.drawRectangle({ x:M, y:topY - 4.5 * pg.scale, width:CW, height:4.5 * pg.scale, color:MARK });
        } else if (tplId==="aurora"){
          /* ガラス風：白の半透明面＋白枠、上辺に空色・紫・ピンクの3色帯 */
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:WHITE, borderWidth:1.2, borderOpacity:0.8 });
          var third = CW / 3;
          page.drawRectangle({ x:M, y:topY - 4.5 * pg.scale, width:third, height:4.5 * pg.scale, color:rgb(0.49,0.827,0.988) });
          page.drawRectangle({ x:M + third, y:topY - 4.5 * pg.scale, width:third, height:4.5 * pg.scale, color:rgb(0.655,0.545,0.98) });
          page.drawRectangle({ x:M + third*2, y:topY - 4.5 * pg.scale, width:CW - third*2, height:4.5 * pg.scale, color:rgb(0.976,0.659,0.831) });
        } else if (tplId==="nuance"){
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:ACCENT, borderWidth:1.2 });
          page.drawRectangle({ x:M, y:topY - 3.5 * pg.scale, width:CW, height:3.5 * pg.scale, color:ACCENT });
        } else if (tplId==="lucia"){
          /* 白の半透明カード＋金の細枠、上辺に金の帯 */
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:ACCENT, borderWidth:1.2, borderOpacity:0.85 });
          page.drawRectangle({ x:M, y:topY - 4.5 * pg.scale, width:CW, height:4.5 * pg.scale, color:MARK });
        } else { /* retro：二重罫のポスター風フレーム */
          page.drawRectangle({ x:M, y:topY - b.h, width:CW, height:b.h, color:COVER_BG, opacity:COVER_OP, borderColor:ACCENT, borderWidth:1.6 });
          var ix = M + 4.5 * pg.scale, iy = topY - b.h + 4.5 * pg.scale, iw = CW - 9 * pg.scale, ih = b.h - 9 * pg.scale;
          page.drawLine({ start:{x:ix, y:iy}, end:{x:ix + iw, y:iy}, thickness:0.7, color:MARK2 });
          page.drawLine({ start:{x:ix, y:iy + ih}, end:{x:ix + iw, y:iy + ih}, thickness:0.7, color:MARK2 });
          page.drawLine({ start:{x:ix, y:iy}, end:{x:ix, y:iy + ih}, thickness:0.7, color:MARK2 });
          page.drawLine({ start:{x:ix + iw, y:iy}, end:{x:ix + iw, y:iy + ih}, thickness:0.7, color:MARK2 });
        }
        /* 表紙のアクセント：テンプレートのモチーフを右上に小さく */
        try { drawMotif(M + CW - 36 * pg.scale, topY - 46 * pg.scale, 1.7 * pg.scale); } catch(e){}
        var ty = topY - 17 * pg.scale - b.titleSize;
        b.titleLines.forEach(function(t){
          drawTracked(t, M + 18 * pg.scale, ty, b.titleSize, headFont, COVER_TEXT, b.tracking || 0);
          ty -= b.titleLh;
        });
        if (b.metaLines.length){
          var my = topY - 17 * pg.scale - b.titleLines.length * b.titleLh - 8 * pg.scale - b.metaSize;
          b.metaLines.forEach(function(m){
            page.drawText(m, { x:M + 18 * pg.scale, y:my, size:b.metaSize, font:regular, color:COVER_META });
            my -= b.metaLh;
          });
        }
        y += b.h + (sg.last ? (b.gapAfter||0) : 0);
        return;
      }
      if (b.type==="heading"){
        var hTop = PAGE_H - y;
        /* 共通の型：左に小さなモチーフ、見出し文字、下に細い罫線＋短いアクセント線 */
        try { drawMotif(M + 10 * pg.scale, hTop - b.h + 7.5 * pg.scale, 0.78 * pg.scale); } catch(e){}
        page.drawLine({ start:{x:M, y:hTop - b.h + 3.5 * pg.scale}, end:{x:M + CW, y:hTop - b.h + 3.5 * pg.scale}, thickness:0.8, color:LINEC });
        page.drawLine({ start:{x:M, y:hTop - b.h + 3.5 * pg.scale}, end:{x:M + 24 * pg.scale, y:hTop - b.h + 3.5 * pg.scale}, thickness:1.8, color:MARK });
        var hy = hTop - 4 * pg.scale - b.size;
        var hFont = b.font || headFont;
        b.lines.forEach(function(t){
          drawTracked(t, M + 24 * pg.scale, hy, b.size, hFont, HEAD_INK, b.tracking || 0);
          hy -= b.lh;
        });
        y += b.h + (sg.last ? (b.gapAfter||0) : 0);
        return;
      }
      if (b.type==="table"){
        var tTop = PAGE_H - y;
        var hdrBg = TABLE_HEADER_BG, hdrText = WHITE;
        page.drawRectangle({ x:M, y:tTop - b.headerH, width:CW, height:b.headerH, color:hdrBg });
        var cx = M;
        b.header.forEach(function(hcell, ci){
          var hw = safeTextW(bold, hcell, b.size);
          var hx = b.aligns[ci]==="right" ? cx + b.colW[ci] - 6 - hw : cx + 6;
          page.drawText(hcell, { x:hx, y:tTop - b.headerH + 5.5 * pg.scale, size:b.size, font:bold, color:hdrText });
          cx += b.colW[ci];
        });
        var ry = tTop - b.headerH;
        for (var ri=0; ri<sg.count; ri++){
          var rIdx = sg.from + ri;
          var rh = b.rowH[rIdx];
          if ((rIdx % 2)===1) page.drawRectangle({ x:M, y:ry - rh, width:CW, height:rh, color:LIGHT });
          page.drawLine({ start:{x:M, y:ry - rh}, end:{x:PAGE_W - M, y:ry - rh}, thickness:0.6, color:LINEC });
          var cx2 = M;
          b.rowLines[rIdx].forEach(function(cellLines, ci2){
            cellLines.forEach(function(cl, li){
              var cw2 = safeTextW(regular, cl, b.size);
              var tx = b.aligns[ci2]==="right" ? cx2 + b.colW[ci2] - 6 - cw2 : cx2 + 6;
              page.drawText(cl, { x:tx, y:ry - b.size - 3.5 * pg.scale - li * b.lh, size:b.size, font:regular, color:INK });
            });
            cx2 += b.colW[ci2];
          });
          ry -= rh;
        }
        page.drawLine({ start:{x:M, y:tTop}, end:{x:PAGE_W - M, y:tTop}, thickness:0.8, color:(typeof hdrBg!=="undefined" ? hdrBg : ACCENT_DARK) });
        y += (tTop - ry) + (sg.last ? b.gapAfter : 0);
        return;
      }
      /* text */
      for (var i = 0; i < sg.count; i++){
        var w = b.lines[sg.from + i];
        var baseline = PAGE_H - y - b.size;
        if (baseline < BOTTOM - 6) break;
        var x0 = M + (b.indent||0);
        if (w.text) page.drawText(w.text, { x:x0, y:baseline, size:b.size, font:b.font, color: w.link ? LINK : b.color });
        if (w.link && w.text){
          var wdt2 = safeTextW(b.font, w.text, b.size);
          page.drawLine({ start:{x:x0, y:baseline - 2}, end:{x:x0 + wdt2, y:baseline - 2}, thickness:0.7, color:LINK });
          addLinkAnnot(x0, baseline, wdt2, b.size, w.link);
        }
        y += b.lh;
      }
      if (sg.last) y += b.gapAfter;
    });
    /* フッター：タイトルとページ番号 */
    page.drawLine({ start:{x:M, y:38}, end:{x:PAGE_W - M, y:38}, thickness:0.6, color:LINEC });
    var fTitle = docTitle.length > 40 ? docTitle.slice(0,40) + "…" : docTitle;
    page.drawText(fTitle, { x:M, y:26, size:8.5, font:regular, color:SUB });
    var ptxt = (pageIdx+1) + " / " + allPages.length + " ページ";
    var pw = safeTextW(regular, ptxt, 8.5);
    page.drawText(ptxt, { x:PAGE_W - M - pw, y:26, size:8.5, font:regular, color:SUB });
  });
  var bytes = await doc.save();
  state.pdfBytes = bytes;
  if (state.pdfBlobUrl) URL.revokeObjectURL(state.pdfBlobUrl);
  try { state.pdfBlobUrl = URL.createObjectURL(new File([bytes], pdfFileName(), {type:"application/pdf"})); }
  catch(e){ state.pdfBlobUrl = URL.createObjectURL(new Blob([bytes], {type:"application/pdf"})); }
}
