/* 两个平台共用朗读界面。getJson 负责把命令交给各自的系统语音引擎。 */
(() => {
  const android = !!window.AndroidBridge?.request;
  const native = android || !!window.chrome?.webview;
  const icons = {
    speaker: '<path d="M3 9h4l5-4v14l-5-4H3z M16 8.5a5 5 0 0 1 0 7 M19 5.5a9 9 0 0 1 0 13"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    resume: '<path d="M6 4l13 8-13 8z"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>'
  };

  // 只插入上面的固定图标。语音名、书中内容等外部文字始终以纯文本显示。
  function setIcon(button, icon, name) {
    button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[icon] + '</svg>';
    button.title = name;
    button.setAttribute('aria-label', name);
  }
  $('#audioTools').innerHTML = `
    <button type="button" class="toolbtn" id="speechPlay"></button>
    <button type="button" class="toolbtn" id="speechPause" hidden></button>
    <button type="button" class="toolbtn" id="speechStop" hidden></button>`;
  $('#speechSettings').innerHTML = `
    <label>日语语音<select id="speechVoice" aria-label="日语语音" disabled></select></label>
    <label>语速<select id="speechRate" aria-label="朗读语速"></select></label>
    <span id="speechStatus" role="status">正在加载日语语音…</span>`;
  const play = $('#speechPlay'), pause = $('#speechPause'), stop = $('#speechStop');
  const voice = $('#speechVoice'), rate = $('#speechRate'), status = $('#speechStatus');
  setIcon(play, 'speaker', '朗读当前页');
  play.append('朗读');
  setIcon(stop, 'stop', '停止');
  for (const speed of [0.5, 0.75, 1, 1.25, 1.5, 2]) {
    rate.add(new Option(speed + '×', String(speed)));
  }
  rate.value = localStorage.getItem('novel-speech-rate') || '1';
  if (!rate.value) rate.value = '1';

  // 队列中的每一项都保留对应的原文卡片，用于定位和显示播放状态。
  let queue = [], index = 0, paused = false, timer, session = 0;
  let commands = Promise.resolve();
  function command(action, extra = {}) {
    // 先完成上一条命令，避免快速点击时“停止”反而晚于新一段朗读。
    commands = commands.catch(() => {}).then(() => getJson({type:'speech', action, ...extra}));
    return commands;
  }
  function controls() {
    const active = queue.length > 0;
    play.hidden = active;
    pause.hidden = stop.hidden = pause.disabled = stop.disabled = !active;
    voice.disabled = active || !voice.value;
    setIcon(pause, paused ? 'resume' : 'pause', paused ? '继续' : '暂停');
  }
  function notify(message) {
    status.textContent = message;
    toast(message);
  }
  function finish(message) {
    // 每轮都用不同的编号。若翻页前发出的查询晚到，旧回复不能启动下一句。
    session++;
    clearTimeout(timer);
    queue[index]?.card.classList.remove('speech-active');
    queue = [];
    paused = false;
    controls();
    status.textContent = message;
  }
  function stopReading(message = '已停止朗读') {
    if (!queue.length) return;
    finish(message);
    const run = session;
    command('stop').catch(error => {
      if (session === run) notify('停止失败：' + error.message);
    });
  }
  function fail(error, run) {
    if (run !== session) return;
    const message = '朗读失败：' + error.message;
    stopReading(message);
    toast(message);
  }
  function progress() {
    return (paused ? '已暂停 ' : '正在朗读 ') + (index + 1) + ' / ' + queue.length;
  }
  async function poll(run) {
    if (run !== session || paused) return;
    try {
      const state = await command('status');
      if (run !== session || paused) return;
      if (state.speaking || state.paused) {
        timer = setTimeout(() => poll(run), 250);
        return;
      }
      queue[index].card.classList.remove('speech-active');
      index++;
      if (index === queue.length) finish('朗读完成');
      else speakCurrent(run);
    } catch (error) { fail(error, run); }
  }
  async function speakCurrent(run) {
    const item = queue[index];
    item.card.classList.add('speech-active');
    item.card.scrollIntoView({behavior:'smooth', block:'nearest'});
    status.textContent = progress();
    try {
      await command('speak', {text:item.text, voice:voice.value, rate:Number(rate.value)});
      if (run === session && !paused) timer = setTimeout(() => poll(run), 300);
    } catch (error) { fail(error, run); }
  }
  function start(cards) {
    if (!voice.value) return toast(status.textContent);
    const items = [];
    for (const card of cards) {
      // 直接读原文，避免重复读出注音、译文和按钮名称。按完整字符分段，保护生僻汉字。
      for (const text of card.dataset.jp.match(/[\s\S]{1,1800}/gu) || []) {
        if (text.trim()) items.push({card, text});
      }
    }
    if (!items.length) return toast('这一页没有可朗读的日文');
    finish('');
    queue = items;
    index = 0;
    controls();
    speakCurrent(session);
  }
  play.onclick = () => start(reader.querySelectorAll(':scope > .pair[data-jp]'));
  stop.onclick = () => stopReading();
  pause.onclick = async () => {
    if (!queue.length) return;
    const run = ++session;
    clearTimeout(timer);
    paused = !paused;
    controls();
    status.textContent = progress();
    try {
      await command(paused ? 'pause' : 'resume');
      if (run === session && !paused) timer = setTimeout(() => poll(run), 250);
    } catch (error) { fail(error, run); }
  };
  rate.onchange = () => {
    localStorage.setItem('novel-speech-rate', rate.value);
    // 系统引擎只在开始朗读时读取速度。播放中从当前句重读，暂停时则等到下一句。
    if (queue.length && !paused) {
      clearTimeout(timer);
      speakCurrent(++session);
    }
  };
  voice.onchange = () => localStorage.setItem('novel-speech-voice', voice.value);

  function addButton(card) {
    if (!card.matches?.('.pair[data-jp]') || card.querySelector('.speech-sentence')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'speech-sentence';
    setIcon(button, 'speaker', '朗读这句日文');
    button.onclick = () => start([card]);
    card.append(button);
  }
  // 首次处理预置正文。此后只看新增的句子，译文写入、注音和高亮变化无需扫描整页。
  for (const card of reader.children) addButton(card);
  const observer = new MutationObserver(changes => {
    for (const change of changes) for (const card of change.addedNodes) addButton(card);
    if (queue.length && queue[index].card.parentNode !== reader) stopReading('页面已更换，朗读已停止');
  });
  observer.observe(reader, {childList:true});
  window.addEventListener('pagehide', () => stopReading());

  // 缺少日语包时按钮仍可点，直接向读者说明在哪安装，不会用中文语音读日文。
  controls();
  if (!native) {
    status.textContent = '请在小说伴读应用中使用日语朗读';
    return;
  }
  command('voices').then(voices => {
    for (const item of voices) voice.add(new Option(item.name, item.id));
    const saved = localStorage.getItem('novel-speech-voice');
    if (voices.some(item => item.id === saved)) voice.value = saved;
    status.textContent = voice.value ? '离线日语朗读已就绪' : android
      ? '请在手机系统的文字转语音设置中安装离线日语语音包'
      : '请在 Windows 设置的“时间和语言”中安装日语语音包';
    controls();
  }).catch(error => { status.textContent = '语音服务不可用：' + error.message; });
})();
