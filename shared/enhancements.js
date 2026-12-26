/* 小说伴读：免密钥翻译、手动生词和集中管理。沿用原存储键以保留复习统计。 */
(() => {
  const colors = {yellow:'#fae8a5',red:'#f5c8c5',green:'#cce5c6',blue:'#c6ddf5',purple:'#dfcef0'};
  const labels = {yellow:'黄色',red:'红色',green:'绿色',blue:'蓝色',purple:'紫色'};
  let manager = null;
  let tokenPromise = null;
  let tokenExpires = 0;

  // 从 Bing 免费翻译页获取当前会话参数；缓存短时间并在失败后刷新。
  async function microsoftToken() {
    if (!tokenPromise || Date.now() > tokenExpires) {
      tokenExpires = Date.now() + 8 * 60 * 1000;
      tokenPromise = hostRequest('https://www.bing.com/translator').then(r => {
        const params=r.body.match(/params_AbusePreventionHelper\s*=\s*(\[[^\]]+\])/);
        const ig=r.body.match(/IG:"([^"]+)"/);
        const iid=r.body.match(/data-iid="([^"]+)"/);
        if (!r.ok || !params || !ig || !iid) throw Error('Bing 翻译会话暂不可用');
        const values=JSON.parse(params[1]);
        return {key:values[0],token:values[1],ig:ig[1],iid:iid[1]};
      }).catch(e => {tokenPromise=null;throw e});
    }
    return tokenPromise;
  }
  async function translateBing(text, sl, tl) {
    const token = await microsoftToken();
    const target = /^zh/i.test(tl) ? 'zh-Hans' : tl;
    const body=new URLSearchParams({fromLang:sl,text,to:target,token:token.token,key:String(token.key)}).toString();
    // 请求和会话使用同一个站点。跨域重定向可能丢掉 POST 正文，返回空页面。
    const data = await getJson({url:`https://www.bing.com/ttranslatev3?isVertical=1&IG=${encodeURIComponent(token.ig)}&IID=${encodeURIComponent(token.iid)}`,method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body})
      .catch(error=>{tokenPromise=null;throw error});
    const result = data[0]?.translations?.[0]?.text;
    if (!result) {tokenPromise=null;throw Error('微软翻译未返回译文')}
    return result;
  }
  const originalTranslate = translate;
  const originalProviderInfo = providerInfo;
  providerInfo = provider => provider === 'bing' ? '微软 / Bing 免费翻译，无需个人密钥。' : provider === 'auto' ? '免费自动备用：Google → 微软 / Bing → MyMemory → Lingva。' : originalProviderInfo(provider);
  // 某条线路被限流时，同一页余下的句子直接用备用线路，避免每句都重复撞上同一个错误。
  const cooldown=new Map();
  translate = async (text, sl='ja', tl='zh-CN') => {
    const provider = translationSettings().provider;
    if (provider === 'bing') return translateBing(text,sl,tl);
    if (provider !== 'auto') return originalTranslate(text,sl,tl);
    const services = [translateGoogle,translateBing,translateMyMemory,translateLingva];
    for (const service of services) {
      if(cooldown.get(service)>Date.now())continue;
      try {
        const result=await service(text,sl,tl);
        if(result?.trim())return result;
      }catch(e){
        if(/HTTP (429|403)/.test(e.message))cooldown.set(service,Date.now()+60000);
        else cooldown.set(service,Date.now()+8000);
      }
    }
    throw Error('服务繁忙，请稍后重试或在设置中切换服务');
  };
  const providerSelect = $('#translationProvider');
  const bingOption = new Option('微软 / Bing（免费免密钥）','bing');
  providerSelect.insertBefore(bingOption,providerSelect.options[2]);
  providerSelect.options[0].textContent='免费自动备用（Google → 微软 / Bing → 其他）';
  providerSelect.value=translationSettings().provider;
  updateProviderUI();

  // 复用阅读器的整词匹配结果。只给已命中的片段上色，让跨分词边界的长词保持完整。
  const originalRenderJapanese = renderJapanese;
  renderJapanese = (container, text) => {
    originalRenderJapanese(container, text);
    container.querySelectorAll('.known').forEach(span => {
      const entry = vocabulary.find(v => normalizeWord(v.word) === span.textContent);
      span.style.background = colors[entry?.color] || colors.yellow;
      span.title = entry?.note || '';
    });
  };

  function colorSelect(value) {
    const select = document.createElement('select');
    for (const key of Object.keys(colors)) select.add(new Option(labels[key], key));
    select.value = colors[value] ? value : 'yellow';
    return select;
  }

  // 词条里可能有用户输入的 HTML 字符。用 textContent 显示文字，不会把它当作网页执行。
  function textNode(tag, name, text) {
    const node = document.createElement(tag);
    node.className = name;
    node.textContent = text;
    return node;
  }

  function searchWords(value) {
    const query = value.trim().toLowerCase();
    return vocabulary.filter(v => !query || [v.word, v.reading, v.meaning, v.note]
      .join(' ').toLowerCase().includes(query));
  }

  function statsFor(entry) {
    const { remembered, forgotten } = reviewCounts(entry);
    return '记得 ' + remembered + '/10 · 不记得 ' + forgotten;
  }

  // 侧栏只显示简短摘要，点整行即可离线编辑。搜索不影响待复习总数。
  window.renderVocabulary = () => {
    const list = $('#vocabList');
    const empty = vocabulary.length === 0;
    $('#vocabCount').textContent = vocabulary.length;
    $('#reviewCount').textContent = reviewCandidates().length;
    $('#emptyNotebook').hidden = !empty;
    list.hidden = empty;
    const items = document.createDocumentFragment();
    for (const entry of searchWords($('#vocabSearch').value)) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'nb-entry';
      row.style.setProperty('--mark', colors[entry.color] || colors.yellow);
      row.title = '编辑「' + entry.word + '」';
      row.onclick = () => openVocabularyEditor(entry);
      row.append(textNode('strong', 'nb-word', entry.word));
      if (entry.starred) row.append(textNode('span', 'nb-star', '★'));
      if (entry.reading) row.append(textNode('small', 'nb-kana', entry.reading));
      row.append(textNode('span', 'nb-gloss', entry.meaning || '暂无释义'));
      if (entry.note) row.append(textNode('small', 'nb-note', entry.note));
      row.append(textNode('small', 'nb-stats', statsFor(entry)));
      items.append(row);
    }
    if (!items.childElementCount && !empty) items.append(textNode('p', 'nb-empty', '没有匹配的词，试试读音或备注'));
    list.replaceChildren(items);
    if (manager) renderManager();
  };

  // 更新时只替换目标条目，同时保留复习次数。写入失败则恢复旧数组，允许用户再次保存。
  function commit(entry, changes) {
    const before = vocabulary;
    if (!entry) vocabulary = [{ addedAt: Date.now(), remembered: 0, forgotten: 0, ...changes }, ...before];
    else if (!changes) vocabulary = before.filter(v => v !== entry);
    else vocabulary = before.map(v => v === entry ? { ...v, ...changes } : v);
    try { persistVocabulary(); }
    catch {
      vocabulary = before;
      alert('本机存储空间不足或不可用，修改未保存。');
      return false;
    }
    renderVocabulary();
    refreshKnownHighlights();
    return true;
  }

  // 原生对话框会保持键盘焦点。编辑器盖在管理窗口上时，Esc 只关闭最上面一层。
  function makeDialog(name, title, html) {
    const dialog = document.createElement('dialog');
    dialog.className = 'nb-dialog ' + name;
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = html;
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('.nb-close').onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    return dialog;
  }

  window.openVocabularyEditor = (entry = null) => {
    const dialog = makeDialog('nb-editor', entry ? '编辑生词' : '添加生词', `
      <form>
        <div class="nb-head"><h2></h2><button class="nb-close" type="button" aria-label="关闭编辑器">×</button></div>
        <div class="nb-grid">
          <label>词语<input name="word" required maxlength="200" lang="ja" autofocus></label>
          <label>读音<input name="reading" lang="ja" placeholder="平假名"></label>
          <label class="nb-wide">释义与用法<textarea name="meaning" rows="3"></textarea></label>
          <label class="nb-wide">备注<textarea name="note" rows="2" placeholder="摘录原句或记录联想"></textarea></label>
          <label class="color-field">标记颜色</label>
          <label class="nb-check"><input type="checkbox" name="starred"> ★ 重点词</label>
        </div>
        <div class="nb-footer">
          <button type="button" class="nb-delete">删除</button>
          <button type="button" class="pagebtn nb-cancel">取消</button>
          <button class="pagebtn nb-save">保存</button>
        </div>
      </form>`);
    const form = dialog.querySelector('form');
    const fields = form.elements;
    for (const key of ['word', 'reading', 'meaning', 'note']) fields[key].value = entry?.[key] || '';
    fields.starred.checked = Boolean(entry?.starred);
    const color = colorSelect(entry?.color);
    form.querySelector('.color-field').append(color);
    form.querySelector('.nb-cancel').onclick = () => dialog.close();
    const remove = form.querySelector('.nb-delete');
    remove.hidden = !entry;
    remove.onclick = () => {
      if (confirm('删除「' + entry.word + '」和它的复习记录？') && commit(entry, null)) dialog.close();
    };
    fields.word.oninput = () => fields.word.setCustomValidity('');
    form.onsubmit = event => {
      event.preventDefault();
      const word = normalizeWord(fields.word.value);
      const duplicate = vocabulary.some(v => v !== entry && normalizeWord(v.word) === word);
      if (!word || duplicate) {
        fields.word.setCustomValidity(duplicate ? '生词本中已有这个词' : '请输入词语');
        fields.word.reportValidity();
        return;
      }
      if (commit(entry, {
        word, reading: fields.reading.value.trim(), meaning: fields.meaning.value.trim() || '暂无释义',
        note: fields.note.value.trim(), color: color.value, starred: fields.starred.checked
      })) {
        dialog.close();
        if (!manager) toast('生词已保存');
      }
    };
    dialog.showModal();
  };

  // 管理窗口只排序筛选后的副本，原始录入顺序和侧栏不受影响。
  function renderManager() {
    const { query, filter, sort } = manager.querySelector('form').elements;
    const entries = searchWords(query.value).filter(entry => !filter.value ||
      (filter.value === 'star' ? entry.starred : (entry.color || 'yellow') === filter.value));
    const orders = {
      word: (a,b) => a.word.localeCompare(b.word, 'ja'),
      forgotten: (a,b) => reviewCounts(b).forgotten - reviewCounts(a).forgotten,
      remembered: (a,b) => reviewCounts(a).remembered - reviewCounts(b).remembered,
      color: (a,b) => (a.color || 'yellow').localeCompare(b.color || 'yellow'),
      newest: (a,b) => (b.addedAt || 0) - (a.addedAt || 0)
    };
    entries.sort(orders[sort.value]);
    manager.querySelector('.nb-count').textContent = entries.length + ' / ' + vocabulary.length;
    manager.querySelector('.nb-empty').textContent = entries.length ? '' : vocabulary.length ? '没有符合条件的生词' : '还没有生词，点右上角添加';
    const rows = document.createDocumentFragment();
    for (const entry of entries) {
      const row = document.createElement('tr');
      const term = document.createElement('td');
      const edit = textNode('button', 'nb-term', entry.word);
      edit.type = 'button';
      edit.lang = 'ja';
      edit.style.setProperty('--mark', colors[entry.color] || colors.yellow);
      edit.onclick = () => openVocabularyEditor(entry);
      term.append(edit, textNode('small', 'nb-kana', entry.reading || ''));
      const meaning = textNode('td', 'nb-description', entry.meaning || '暂无释义');
      if (entry.note) meaning.append(textNode('small', 'nb-note', entry.note));
      const actions = document.createElement('td');
      const star = textNode('button', 'nb-toggle', entry.starred ? '★' : '☆');
      star.setAttribute('aria-label', entry.starred ? '取消重点' : '★ 重点');
      star.setAttribute('aria-pressed', Boolean(entry.starred));
      star.onclick = () => commit(entry, {starred: !entry.starred});
      const color = colorSelect(entry.color);
      color.setAttribute('aria-label', entry.word + '的标记颜色');
      color.onchange = () => commit(entry, {color: color.value});
      const change = textNode('button', 'nb-change', '编辑');
      change.onclick = edit.onclick;
      actions.append(star, color, change);
      row.append(term, meaning, textNode('td', 'nb-stats', statsFor(entry)), actions);
      rows.append(row);
    }
    manager.querySelector('tbody').replaceChildren(rows);
  }

  function openManager() {
    if (manager) return;
    manager = makeDialog('nb-manager', '生词管理', `
      <div class="nb-head"><h2></h2><small class="nb-count"></small>
        <button class="pagebtn nb-save nb-add">＋ 添加生词</button><button class="nb-close" aria-label="关闭">×</button>
      </div>
      <form class="nb-tools">
        <input type="search" name="query" aria-label="搜索生词" placeholder="搜索词语、读音、释义、备注">
        <select name="filter" aria-label="标记筛选"><option value="">全部标记</option><option value="star">★ 重点词</option></select>
        <select name="sort" aria-label="生词排序"><option value="newest">最新添加</option><option value="word">日语词序</option><option value="color">按颜色排列</option><option value="forgotten">不记得次数最多</option><option value="remembered">记得次数最少</option></select>
      </form>
      <div class="nb-scroll">
        <table><thead><tr><th>词语与读音</th><th>释义与备注</th><th>复习统计</th><th>标记与编辑</th></tr></thead><tbody></tbody></table>
        <p class="nb-empty"></p>
      </div>`);
    const form = manager.querySelector('form');
    form.onsubmit = e => e.preventDefault();
    for (const key of Object.keys(labels)) form.elements.filter.add(new Option(labels[key], key));
    form.oninput = renderManager;
    manager.querySelector('.nb-add').onclick = () => openVocabularyEditor();
    manager.addEventListener('close', () => {manager = null;});
    renderManager();
    manager.showModal();
  }

  $('#addWord').onclick = () => openVocabularyEditor();
  $('#manageBtn').onclick = openManager;
  $('#vocabSearch').addEventListener('input', renderVocabulary);
  renderVocabulary();
  refreshKnownHighlights();
})();
