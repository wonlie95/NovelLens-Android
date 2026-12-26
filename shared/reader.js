// 试读短篇和三个词条随软件打包，不占用草稿，也不产生翻译流量。
const sampleLines=[
  ['海辺の小さな駅で、私は一枚の切符を拾った。','在海边的小站，我捡到了一张车票。'],
  ['潮風に吹かれて、切符の端が指先で震えた。','海风拂过，车票的一角在我指尖轻轻颤动。'],
  ['裏には、懐かしい字でこう書いてあった。','背面，是我熟悉的笔迹。'],
  ['「終点で待ってるよ。」','“我在终点站等你。”'],
  ['そのとき、岬の向こうから赤い電車が現れた。','就在这时，一辆红色电车从海岬那头驶了出来。'],
  ['私は切符を握りしめ、十年ぶりにその電車に乗った。','我攥紧车票，时隔十年，再次坐上了那班电车。']
];
const sampleWords=new Map([
  ['切符',['きっぷ','车票、入场券。','切符を二枚ください。请给我两张票。']],
  ['潮風',['しおかぜ','带着海水咸味的风。','潮風に吹かれる。吹着海风。']],
  ['終点',['しゅうてん','终点、末站。','終点で降りる。在终点站下车。']]
]);
function cancelImport(){
  importSerial++;$('#importStatus').hidden=true;$('#importBtn').disabled=false;
}
function showSample(){
  cancelImport();releaseBook();newPage();
  for(const [jp,zh] of sampleLines)renderPair(jp,zh);
}
function localEntry(word,box,anchor){
  const saved=vocabulary.find(v=>v.word===word);
  const match=!bookTitle&&sampleWords.get(word);
  if(!saved&&!match)return false;
  const [reading,meaning,usage]=saved?[saved.reading,saved.meaning,saved.note]:match;
  box.querySelector('.reading').textContent=reading||'暂无读音';
  const info=document.createElement('div');info.className='sense';
  info.innerHTML='<div class="pos"></div><div class="meaning"></div><div class="usage"></div>';
  info.querySelector('.pos').textContent=saved?'我的生词本':'试读词汇 · 名词';
  info.querySelector('.meaning').textContent=meaning;
  info.querySelector('.usage').textContent=usage||'';
  const action=document.createElement('button');action.className='save-word';
  action.textContent=saved?'编辑生词':'加入生词本';
  action.onclick=()=>{
    closeBubble();
    if(saved)openVocabularyEditor(saved);
    else if(addVocabulary(word,reading,meaning+'\n'+usage))toast('已加入生词本');
  };
  box.append(info,action);placeBubble(anchor);return true;
}
function manualEntry(box,word){
  const button=document.createElement('button');button.className='save-word';
  button.textContent='手动添加这个词';
  button.onclick=()=>{
    closeBubble();openVocabularyEditor();
    const field=$('.nb-editor [name=word]');
    field.value=word;
  };
  box.append(button);
}
for(const button of document.querySelectorAll('[data-word]')){
  button.onclick=()=>lookup(button.dataset.word,button);
}
// 选择原文时不请求翻译，随时可以恢复双语，不需要重新打开文件。
function setMode(original){
  sourceOnly=original;
  document.body.classList.toggle('source-only',original);
  $('#original').setAttribute('aria-pressed',String(original));
  $('#bilingual').setAttribute('aria-pressed',String(!original));
  localStorage.setItem('novel-mode',original?'original':'bilingual');
  if(!original)translatePage(generation);
}
$('#original').onclick=()=>setMode(true);
$('#bilingual').onclick=()=>setMode(false);
$('#home').onclick=$('#backHome').onclick=showSample;
$('#prevPage').onclick=()=>showBookPage(pageIndex-1);
$('#nextPage').onclick=()=>showBookPage(pageIndex+1);
$('#importBtn').onclick=()=>$('#bookFile').click();
$('#bookFile').onchange=e=>{
  const file=e.target.files[0];e.target.value='';importBook(file);
};
$('#pasteBtn').onclick=()=>{
  closeBubble();$('#compose').showModal();input.focus();
};
$('#clearBtn').onclick=()=>{
  input.value='';localStorage.removeItem('novel-text');input.focus();
};
$('#pasteForm').onsubmit=e=>{
  e.preventDefault();
  if(!input.value.trim())return toast('请先粘贴日文小说');
  cancelImport();run();
};
for(const button of document.querySelectorAll('[data-close]')){
  button.onclick=()=>button.closest('dialog').close();
}

// 阅读偏好只影响本机。切换服务时重译当前页，不丢失翻页位置。
let textSize=Number(localStorage.getItem('novel-size'))||21;
function resizeText(value){
  textSize=Math.max(16,Math.min(32,value));
  $('#fontValue').textContent=textSize+' px';
  document.documentElement.style.setProperty('--size',textSize+'px');
  $('#smaller').disabled=textSize===16;$('#larger').disabled=textSize===32;
  localStorage.setItem('novel-size',String(textSize));
}
function setPaper(name){
  document.documentElement.dataset.paper=name;
  for(const b of document.querySelectorAll('[data-theme]')){
    b.setAttribute('aria-pressed',String(b.dataset.theme===name));
  }
  localStorage.setItem('novel-paper',name);
}
$('#smaller').onclick=()=>resizeText(textSize-1);
$('#larger').onclick=()=>resizeText(textSize+1);
for(const button of document.querySelectorAll('[data-theme]'))button.onclick=()=>setPaper(button.dataset.theme);
let lastSettings;
$('#settingsBtn').onclick=$('#fontSize').onclick=()=>{
  lastSettings=JSON.stringify(translationSettings());closeBubble();$('#preferences').showModal();
};
$('#preferences').onclose=()=>{
  if(lastSettings===JSON.stringify(translationSettings()))return;
  translations.clear();
  if(!rows.length)return;
  generation++;translating=false;status.classList.remove('on');
  for(const row of rows){row.processed=false;row.line.textContent='等待翻译…'}
  translatePage(generation);
};
function toggleNotebook(open){
  document.body.classList.toggle('drawer-open',open);
  $('#shade').hidden=!open;
  if(!open)closeBubble();
}
$('#openNotebook').onclick=()=>toggleNotebook(true);
$('#closeNotebook').onclick=$('#shade').onclick=()=>toggleNotebook(false);
// 从手机宽度拖回桌面时，侧栏已经常驻，必须同时撤掉透明遮罩和滚动锁。
matchMedia('(max-width:950px)').addEventListener('change',e=>{
  if(!e.matches&&document.body.classList.contains('drawer-open'))toggleNotebook(false);
});
$('#focusMode').onclick=()=>{
  const focused=document.body.classList.toggle('focused');
  $('#focusMode').setAttribute('aria-pressed',String(focused));
  $('#focusMode').title=focused?'退出专注':'专注阅读';
};
document.addEventListener('keydown',e=>{
  if($('dialog[open]'))return;
  if(e.key==='Escape'){
    if(bubble)closeBubble();
    else if(document.body.classList.contains('drawer-open'))toggleNotebook(false);
    else if(document.body.classList.contains('focused'))$('#focusMode').click();
    return;
  }
  if(e.target.closest('input,textarea,select,[contenteditable]')||e.altKey||e.ctrlKey||e.metaKey)return;
  if(bookPages.length&&!document.body.classList.contains('drawer-open')){
    if(e.key==='ArrowLeft')showBookPage(pageIndex-1);
    if(e.key==='ArrowRight')showBookPage(pageIndex+1);
  }
});
setPaper(localStorage.getItem('novel-paper')||'day');
resizeText(textSize);setMode(sourceOnly);showSample();
