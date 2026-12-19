(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const bridge = window.DesktopBridge;
    const downloadHistory = new window.DownloadHistory();
    let chartPointer = null, chartSampleTime = null, installPending = false;
    let state = null, user = null, toastTimer, loginPending = false, authTimer, unsubscribeAuth;
    function loginMessage(message) { $('loginStatus').textContent = message; $('welcomeStatus').textContent = message; }
    function showAccount(current) {
        clearTimeout(authTimer);
        user = current;
        $('welcomeScreen').hidden = !!current;
        $('launcherShell').hidden = !current;
        $('launcherShell').inert = !current;
        $('welcomeLogin').disabled = false;
        $('welcomeLogin').textContent = '使用 Google 登入';
        $('retryAuth').hidden = true;
        $('accountName').textContent = current?.displayName || (current ? '霓虹牌玩家' : '尚未登入');
        $('accountDetail').textContent = current ? '霓虹牌將自動使用此帳號' : '登入後接續遊戲進度';
        $('avatar').textContent = current ? (current.displayName || '牌').slice(0, 1) : '?';
        $('accountButton').textContent = current ? '登出' : '登入';
        if (current) view('store');
        else {
            clearTimeout(toastTimer); $('toast').hidden = true;
            loginMessage('先登入 Google 帳號，就能進入遊戲庫。');
            window.scrollTo(0, 0);
        }
    }
    function authError() {
        clearTimeout(authTimer);
        loginMessage('目前無法確認登入狀態，請檢查網路後重試。');
        $('welcomeLogin').disabled = true;
        $('welcomeLogin').textContent = '等待帳號連線';
        $('retryAuth').hidden = false;
    }
    function connectAccount() {
        unsubscribeAuth?.(); clearTimeout(authTimer);
        $('retryAuth').hidden = true;
        $('welcomeLogin').disabled = true;
        $('welcomeLogin').textContent = '正在確認帳號…';
        loginMessage('正在確認登入狀態…');
        authTimer = setTimeout(authError, 15000);
        try {
            if (!window.AuthManager) throw new Error('登入服務尚未載入');
            unsubscribeAuth = AuthManager.onAuthChanged(showAccount, authError);
        } catch { authError(); }
    }
    const sizes = value => value >= 1024 ** 3 ? (value / 1024 ** 3).toFixed(2) + ' GB' : (value / 1024 ** 2).toFixed(1) + ' MB';
    function hideChartTooltip() {
        $('downloadChartTooltip').hidden = true;
        $('downloadChartCursor').setAttribute('d', '');
        $('downloadChartPoint').setAttribute('visibility', 'hidden');
        $('downloadChart').setAttribute('aria-describedby', 'downloadChartHint');
    }
    function showChartTooltip() {
        const samples = downloadHistory.samples;
        const index = chartPointer !== null ? downloadHistory.indexAt(chartPointer) : samples.findIndex(sample => sample.time === chartSampleTime);
        if (index < 0 || !samples[index]) { hideChartTooltip(); return; }
        const sample = samples[index], chart = $('downloadChart'), tooltip = $('downloadChartTooltip');
        const x = downloadHistory.x(index), y = downloadHistory.y(index);
        $('downloadChartTime').textContent = new Date(sample.time).toLocaleTimeString('zh-TW', { hour12: false });
        $('downloadChartTime').dateTime = new Date(sample.time).toISOString();
        $('downloadChartSpeed').textContent = sizes(sample.speed) + ' / 秒';
        $('downloadChartCursor').setAttribute('d', 'M' + x + ' 0V150');
        $('downloadChartPoint').setAttribute('cx', x);
        $('downloadChartPoint').setAttribute('cy', y);
        $('downloadChartPoint').setAttribute('visibility', 'visible');
        tooltip.hidden = false;
        const overview = chart.parentElement.getBoundingClientRect(), bounds = chart.getBoundingClientRect();
        tooltip.style.left = Math.max(8, Math.min(overview.right - bounds.left - tooltip.offsetWidth - 12, x / 900 * chart.clientWidth + 16)) + 'px';
        tooltip.style.top = Math.max(8, Math.min(chart.clientHeight - tooltip.offsetHeight - 8, y / 150 * chart.clientHeight - 12)) + 'px';
        chart.setAttribute('aria-describedby', 'downloadChartTooltip downloadChartHint');
    }
    $('downloadChart').addEventListener('pointermove', event => {
        const bounds = $('downloadChart').getBoundingClientRect();
        chartPointer = (event.clientX - bounds.left) / bounds.width; chartSampleTime = null; showChartTooltip();
    });
    $('downloadChart').addEventListener('pointerleave', () => {
        chartPointer = null;
        if (document.activeElement !== $('downloadChart')) chartSampleTime = null;
        showChartTooltip();
    });
    $('downloadChart').addEventListener('focus', () => { chartSampleTime = downloadHistory.samples.at(-1)?.time; showChartTooltip(); });
    $('downloadChart').addEventListener('blur', () => { chartSampleTime = null; if (chartPointer === null) hideChartTooltip(); });
    $('downloadChart').addEventListener('keydown', event => {
        if (event.key === 'Escape') { chartPointer = null; chartSampleTime = null; hideChartTooltip(); return; }
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault(); chartPointer = null;
        const samples = downloadHistory.samples;
        let index = samples.findIndex(sample => sample.time === chartSampleTime);
        if (index < 0) index = samples.length - 1;
        index = event.key === 'Home' ? 0 : event.key === 'End' ? samples.length - 1 : Math.max(0, Math.min(samples.length - 1, index + (event.key === 'ArrowLeft' ? -1 : 1)));
        chartSampleTime = samples[index]?.time; showChartTooltip();
    });
    new ResizeObserver(showChartTooltip).observe($('downloadChart'));
    const newer = (remote, local) => {
        const r = remote.split('.').map(Number), l = local.split('.').map(Number);
        for (let i = 0; i < 3; i++) if (r[i] !== l[i]) return r[i] > l[i];
        return false;
    };
    function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 5500); }
    async function action(callback) { try { return await callback(); } catch (error) { toast(error.message || '操作失敗，請再試一次。'); } }
    let librarySelection = 'neoncard', libraryArtwork = '', libraryFeedKey = '', libraryNoteKey = '';
    const libraryGames = {
        neoncard: {title:'霓虹牌', english:'NEON CARD', genre:'卡牌策略', art:'storeCover', newsArt:'promoClash', line:'每一手，都能翻盤。', welcome:'下一局，從這裡開始。', copy:'組合你的角色與技能，準備打出逆轉的一手。', introduction:'挑選角色，搭配技能與備戰陣容，在戰鬥區與備戰區之間調度。從教學、人機練習到真人對戰，再翻開漫畫編年史，讓每一場都有自己的故事。'},
        rpg: {title:'無盡RPG', english:'ENDLESS RPG', genre:'角色扮演', art:'rpg', newsArt:'rpgCamp', line:'下一段路，還在地圖之外。', status:'內部測試中', welcome:'遠方的高塔，還在等你。', copy:'這段冒險正在準備中，先看看旅途的模樣。', introduction:'從破舊行囊與一張不完整的地圖出發，走向遺跡、岔路與篝火。以旅人探索、角色成長與營地相遇為方向的奇幻冒險構想，完整內容與概念圖可於商店頁查看。', notes:['目前處於內部測試階段，尚未開放下載。','商店頁已提供高塔、遺跡與營地概念插畫。','世界觀與玩法為開發構想，發行日期待公布。']},
        fps: {title:'槍林彈嶼', english:'TAIWAN / FPS', genre:'第一人稱射擊', line:'熟悉街道，全新戰場。', status:'開發中', welcome:'這條街，你好像走過。', copy:'騎樓、巷弄與台灣街區，正在成為新的故事舞台。', introduction:'在通訊中斷的虛構台灣城市裡，穿越熟悉又陌生的巷弄，尋找失聯訊號與接應人員。這是以觀察、掩護和移動判斷為方向的寫實FPS開發構想，目前尚未開放下載。', notes:['作品仍在開發中，尚未開放下載。','商店頁提供台灣街區概念主視覺與世界觀介紹。','任務與玩法為開發構想，發行日期待公布。']}
    };
    function libraryArt(node, key) {
        node.replaceChildren();
        if (key) node.insertAdjacentHTML('afterbegin', MangaArt[key]());
        else { const image = document.createElement('img'); image.src = 'fps-key-art.webp'; image.alt = '槍林彈嶼台灣街區概念主視覺'; node.append(image); }
    }
    let readerReleases = [], readerIndex = -1, readerOpener = null;
    const releaseKind = release => release.kind==='milestone'?'大型改版':release.kind==='major'?'重大更新':'小型更新 / 更新紀錄';
    function releaseDate(release) {
        if (!release.date) return '發布日期未提供';
        const [year,month,day]=release.date.split('-');
        return year+'年'+Number(month)+'月'+Number(day)+'日';
    }
    function renderReleaseReader() {
        const release = readerReleases[readerIndex];
        if (!release) return;
        $('releaseReaderKind').textContent=releaseKind(release);
        $('releaseReaderDate').textContent='發表時間 '+releaseDate(release);
        if(release.date) $('releaseReaderDate').dateTime=release.date;
        else $('releaseReaderDate').removeAttribute('datetime');
        $('releaseReaderTitle').textContent=release.title;
        $('releaseReaderVersion').textContent='霓虹牌 '+release.version;
        $('releaseReaderNewer').disabled=readerIndex===0;
        $('releaseReaderOlder').disabled=readerIndex===readerReleases.length-1;
        $('releaseReaderPosition').textContent=(readerIndex+1)+' / '+readerReleases.length;
        const artwork=$('releaseReaderArtwork'), image=$('releaseReaderImage');
        artwork.hidden=!release.image;
        image.removeAttribute('src');
        image.onerror=()=>{artwork.hidden=true;};
        if(release.image){image.alt=release.title+'重大更新宣傳插畫';image.src=release.image;}
        const content=$('releaseReaderContent');content.replaceChildren();
        if (release.body?.length) {
            for (const section of release.body) {
                if(section.heading){const heading=document.createElement('h3');heading.textContent=section.heading;content.append(heading);}
                for (const paragraph of section.paragraphs){const p=document.createElement('p');p.textContent=paragraph;content.append(p);}
            }
        } else {
            for(const note of release.notes){const paragraph=document.createElement('p');paragraph.textContent=note;content.append(paragraph);}
        }
        $('releaseReaderSheet').scrollTop=0;
    }
    function openReleaseReader(version, opener) {
        readerReleases=GameReleaseHistory.forGame(state?.games.find(game=>game.id==='neoncard'));
        readerIndex=readerReleases.findIndex(release=>release.version===version);
        if(readerIndex<0) return;
        readerOpener=opener;
        renderReleaseReader();
        if(!$('releaseReader').open) $('releaseReader').showModal();
        $('releaseReaderSheet').focus({preventScroll:true});
    }
    const closeReleaseReader=()=>$('releaseReader').close();
    $('releaseReaderClose').onclick=closeReleaseReader;
    $('releaseReaderReturn').onclick=closeReleaseReader;
    $('releaseReaderNewer').onclick=()=>{if(readerIndex>0){readerIndex--;renderReleaseReader();}};
    $('releaseReaderOlder').onclick=()=>{if(readerIndex<readerReleases.length-1){readerIndex++;renderReleaseReader();}};
    $('releaseReaderStore').onclick=()=>{closeReleaseReader();view('neoncard');};
    $('releaseReader').addEventListener('close',()=>{if(readerOpener?.isConnected)readerOpener.focus({preventScroll:true});});
    $('releaseReader').addEventListener('click',event=>{
        if(event.target!==$('releaseReader')) return;
        const rect=event.currentTarget.getBoundingClientRect();
        if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)closeReleaseReader();
    });

    function renderLibraryTimeline(game) {
        const container = $('libraryTimeline');
        container.replaceChildren();
        for (const release of GameReleaseHistory.forGame(game)) {
            const entry=document.createElement('article');entry.className='collection-timeline-entry';
            const date=document.createElement('div');date.className='collection-timeline-date';
            const time=document.createElement('time');time.textContent=releaseDate(release);
            if(release.date)time.dateTime=release.date;
            date.append(time);
            const card=document.createElement('button');card.type='button';card.className='collection-timeline-card';
            card.setAttribute('aria-haspopup','dialog');card.setAttribute('aria-label','閱讀更新：'+release.title+'（'+release.version+'）');
            card.onclick=()=>openReleaseReader(release.version,card);
            const illustrated=['major','milestone'].includes(release.kind)&&!!release.image;
            card.classList.add(illustrated?'with-art':'without-art');
            let art;
            const patchIcon=()=>{const icon=document.createElement('span');icon.className='collection-patch-icon';icon.textContent='⚒';icon.setAttribute('aria-hidden','true');return icon;};
            if(illustrated){
                art=document.createElement('span');art.className='collection-timeline-art';
                const image=document.createElement('img');image.src=release.image;image.alt='';image.loading='lazy';
                image.onerror=()=>{art.remove();card.classList.replace('with-art','without-art');card.prepend(patchIcon());};
                art.append(image);
            } else art=patchIcon();
            const copy=document.createElement('span');copy.className='collection-timeline-copy';
            const category=document.createElement('span');category.className='collection-news-label';category.textContent=releaseKind(release)+' · '+release.version;
            const title=document.createElement('strong');title.className='collection-timeline-title';title.textContent=release.title;
            const excerpt=document.createElement('span');excerpt.className='collection-timeline-excerpt';excerpt.textContent=release.notes[0];
            const hint=document.createElement('span');hint.className='collection-read-link';hint.textContent='閱讀完整更新 ↗';
            copy.append(category,title,excerpt,hint);card.append(art,copy);entry.append(date,card);container.append(entry);
        }
        const end=document.createElement('p');end.className='collection-history-end';end.textContent='已顯示所有 Windows 版更新紀錄';container.append(end);
    }

    function filterLibrary() {
        const query = $('librarySearch').value.trim().toLowerCase(), filter = $('libraryFilter').value;
        let visible = 0;
        document.querySelectorAll('[data-library-game]').forEach(button => {
            const id = button.dataset.libraryGame, game = libraryGames[id];
            const matches = (game.title+' '+game.english).toLowerCase().includes(query) && (filter === 'all' || id === 'neoncard' && (filter === 'installed' ? !!state?.installed : !!state?.games.some(item=>item.id==='neoncard')));
            button.hidden = !matches;
            if (matches) visible++;
        });
        document.querySelectorAll('[data-library-group]').forEach(group => {
            const count = [...group.querySelectorAll('[data-library-game]')].filter(button=>!button.hidden).length;
            group.hidden = count === 0;
            group.querySelector('h3 span').textContent = count;
        });
        $('libraryEmpty').hidden = visible !== 0;
    }
    function renderLibrary() {
        const id = librarySelection, selected = libraryGames[id], neon = id === 'neoncard';
        const game = state?.games.find(item=>item.id === 'neoncard');
        const progress = state?.progress, phase = progress?.phase;
        const downloading = ['downloading','verifying'].includes(phase);
        const hasUpdate = !!(game && state?.installed && newer(game.version, state.installed.version));
        const status = !neon ? selected.status : state?.running ? '遊戲執行中' : ({downloading:'下載中',verifying:'驗證檔案中',paused:'已暫停',error:'下載中斷',pending:'等待套用'})[phase] || (hasUpdate ? '有更新可下載' : state?.installed ? '已安裝' : '尚未安裝');
        if (libraryArtwork !== id) {
            libraryArtwork = id;
            libraryArt($('libraryHeroArt'), selected.art);
            libraryArt($('libraryNewsArt'), selected.newsArt);
            $('libraryGameTitle').textContent = selected.title;
            $('libraryStickyTitle').textContent = selected.title;
            $('libraryEnglishTitle').textContent = selected.english;
            $('libraryHeroGenre').textContent = selected.genre;
            $('libraryHeroLine').textContent = selected.line;
            $('libraryWelcomeTitle').textContent = selected.welcome;
            $('libraryWelcomeCopy').textContent = selected.copy;
            $('libraryIntroduction').textContent = selected.introduction;
            $('libraryFactGenre').textContent = selected.genre;
            $('libraryInfo').setAttribute('aria-label','查看'+selected.title+'遊戲資訊');
            document.querySelectorAll('[data-library-game]').forEach(button=>{
                const active = button.dataset.libraryGame === id;
                button.classList.toggle('selected', active);
                button.setAttribute('aria-pressed', String(active));
            });
        }
        const noteKey = 'uptoyou:library:note:v1:' + (user?.uid || 'local') + ':' + id;
        if (libraryNoteKey !== noteKey) {
            libraryNoteKey = noteKey;
            try { $('libraryPersonalNote').value = localStorage.getItem(noteKey) || ''; $('libraryNoteStatus').textContent = '筆記僅儲存在此裝置'; }
            catch { $('libraryPersonalNote').value = ''; $('libraryNoteStatus').textContent = '此裝置目前無法讀取筆記'; }
        }
        $('librarySelectedStatus').textContent = status;
        $('libraryVersionLabel').textContent = neon ? '遊戲版本' : '預計發行日期';
        $('librarySelectedVersion').textContent = neon ? state?.installed ? 'v'+state.installed.version : game ? 'v'+game.version : '—' : '待公布';
        $('libraryFactStatusLabel').textContent = neon ? '安裝狀態' : '開發狀態';
        $('libraryFactStatus').textContent = status;
        const primary = $('libraryPrimary');
        primary.disabled = !neon || (!game && !state?.installed) || state?.integrity?.phase==='checking' || !!state?.launching;
        primary.querySelector('b').textContent = !neon ? '尚未開放' : state?.integrity?.phase==='checking' ? '檢查檔案中' : state?.launching ? '正在啟動' : state?.integrity?.phase==='repair-required' ? '修復遊戲' : downloading ? '查看下載' : state?.running ? '返回遊戲' : phase === 'pending' ? '啟動新版本' : hasUpdate ? '更新遊戲' : state?.installed ? '開始遊戲' : phase === 'paused' ? '繼續下載' : phase === 'error' ? '重試下載' : '下載遊戲';
        primary.querySelector('span').textContent = !neon ? '◷' : downloading ? '↓' : state?.installed ? '▶' : '↓';
        $('libraryManage').hidden = !neon;
        $('libraryDevelopment').hidden = neon;
        $('libraryCheck').disabled = !!state?.checking;
        $('libraryVerify').disabled = !state?.installed || !!state?.running || downloading;
        $('libraryFolder').disabled = !state?.installed;
        const feedKey = id + JSON.stringify(neon ? [game?.version,game?.notes,game?.history,state?.catalogError] : selected.notes);
        if (libraryFeedKey !== feedKey) {
            libraryFeedKey = feedKey;
            $('libraryNewsCurrent').hidden = neon;
            $('libraryTimeline').hidden = !neon;
            $('libraryBackTop').hidden = !neon;
            if (neon) renderLibraryTimeline(game);
            $('libraryFeedTitle').textContent = neon ? '最新動態' : '開發消息';
            $('libraryNewsLabel').textContent = neon ? '版本更新 / 更新紀錄' : '開發中 / 作品情報';
            $('libraryNewsTitle').textContent = neon ? game ? '霓虹牌 '+game.version+' 更新內容' : '暫時無法取得更新資訊' : selected.title+' · 下一段故事，正在準備中';
            $('libraryNewsNotes').replaceChildren();
            const notes = neon ? game?.notes?.length ? game.notes : [state?.catalogError || '連接更新站後，這裡會顯示最新版本內容。'] : selected.notes;
            notes.forEach(note=>{ const li=document.createElement('li');li.textContent=note;$('libraryNewsNotes').append(li); });
        }
        $('libraryDownloadState').textContent = progress ? ({downloading:'下載中',verifying:'驗證檔案中',paused:'已暫停',error:'下載中斷',pending:'等待套用',ready:'下載完成'})[phase] || '準備中' : '目前沒有下載';
        filterLibrary();
    }
    function selectLibraryGame(id) {
        librarySelection = id;
        renderLibrary();
        document.querySelector('.collection-detail').scrollTo(0,0);
        $('libraryGameTitle').focus({preventScroll:true});
    }

    function render(next) {
        state = next;
        const game = state.games.find(g => g.id === 'neoncard');
        const progress = state.progress;
        const downloading = ['downloading', 'verifying'].includes(progress?.phase);
        const pending = progress?.phase === 'pending';
        const hasUpdate = game && state.installed && newer(game.version, state.installed.version);
        $('neoncardLibraryStatus').textContent = state.running ? '遊戲執行中' : downloading ? '下載中' : hasUpdate ? '有更新' : state.installed ? '已安裝' : game ? '可下載' : '更新站離線';
        $('storeNeonStatus').textContent = $('neoncardLibraryStatus').textContent;
        $('productInstallStatus').textContent = state.running ? '執行中' : downloading ? '下載管理' : pending ? '等待套用' : progress?.phase === 'paused' ? '已暫停' : progress?.phase === 'error' ? '下載中斷' : hasUpdate ? '有更新' : state.installed ? '已安裝' : game ? '可下載' : '離線';
        $('gameVersion').textContent = state.installed ? 'v' + state.installed.version : game ? 'v' + game.version : '—';
        $('gameStatus').textContent = state.running ? '遊戲執行中' : downloading ? progress.phase === 'verifying' ? '正在驗證遊戲檔案' : '正在下載遊戲' : pending ? '關閉遊戲後套用更新' : hasUpdate ? '新版本已就緒' : state.installed ? '已安裝 · 準備對決' : game ? sizes(game.size) + ' · 尚未安裝' : '更新站尚未連接';
        const primary = $('primaryAction');
        primary.disabled = !game && !state.installed || state.integrity?.phase==='checking' || !!state.launching;
        const label = state.integrity?.phase==='checking' ? '檢查遊戲檔案中' : state.launching ? '正在啟動' : state.integrity?.phase==='repair-required' ? '修復遊戲' : downloading ? '查看下載' : state.running ? '返回遊戲' : pending ? '啟動新版本' : hasUpdate ? '更新遊戲' : state.installed ? '啟動遊戲' : progress?.phase === 'paused' ? '繼續下載' : '下載遊戲';
        primary.replaceChildren(document.createTextNode(label));
        const sub = document.createElement('span');
        sub.textContent = downloading ? '在下載管理中查看進度' : state.running ? hasUpdate ? '可在下載管理中下載更新' : '對決正在進行' : state.installed && !hasUpdate ? '下一場，打成名場面。' : '安裝與更新都在這裡完成';
        primary.appendChild(sub);
        $('downloadBadge').hidden = !downloading && !pending;
        const percent = progress?.total ? Math.max(0, Math.min(100, progress.completed / progress.total * 100)) : 0;
        const phaseLabel = ({ downloading: '下載中', verifying: '驗證檔案中', paused: '已暫停', error: '下載中斷', pending: '等待套用', ready: '下載完成' })[progress?.phase] || '準備下載';
        for (const prefix of ['summary']) {
            $(prefix + 'Progress').dataset.phase = progress?.phase || 'idle';
            $(prefix + 'Bar').value = percent;
            $(prefix + 'Bar').setAttribute('aria-valuetext', phaseLabel + '，' + Math.floor(percent) + '%');
            $(prefix + 'State').textContent = phaseLabel;
            $(prefix + 'Percent').firstChild.textContent = Math.floor(percent);
            $(prefix + 'Text').textContent = progress?.phase === 'error' ? progress.error || '請重試下載' : sizes(progress?.completed || 0) + ' / ' + sizes(progress?.total || 0);
            $(prefix + 'Speed').textContent = progress?.phase === 'downloading' ? sizes(progress.speed || 0) + '/s' : ({ paused: '可繼續下載', verifying: '確認檔案完整', pending: '關閉遊戲後套用', ready: '準備就緒' })[progress?.phase] || '';
        }
        $('libraryPath').textContent = state.library;
        $('launcherVersion').textContent = state.launcherVersion;
        $('chooseLibrary').disabled = !!state.installed || state.running || downloading;
        $('verifyButton').disabled = !state.installed || state.running || downloading;
        $('uninstallButton').disabled = !state.installed || state.running || downloading;
        $('connectionStatus').textContent = window.STUDIO_PREVIEW ? '隔離介面預覽 · 下載為測試資料' : state.development ? '本機開發 · 實際下載測試站' : state.catalogError ? '更新站連線失敗 · 已安裝遊戲仍可啟動' : '更新站已連接';
        $('checkButton').disabled = state.checking;
        $('checkButton').textContent = state.checking ? '檢查中…' : '檢查更新';
        $('releaseTitle').textContent = game ? `霓虹牌 ${game.version} / 更新紀錄` : '更新通信暫時無法取得';
        $('releaseNotes').replaceChildren();
        for (const note of (game?.notes.length ? game.notes : [state.catalogError || '連接更新站後，這裡會顯示最新版本內容。'])) { const li = document.createElement('li'); li.textContent = note; $('releaseNotes').appendChild(li); }
        const phase = progress?.phase;
        const transferActive = ['downloading','verifying'].includes(phase);
        const hasRow = !!progress && !transferActive;
        $('downloadsView').classList.toggle('has-transfer',!!progress);
        $('downloadHeroTitle').textContent = progress ? '霓虹牌' : '下載管理';
        $('downloadDescription').textContent = progress ? 'WINDOWS / ' + progress.version : 'UP TO YOU STUDIO';
        $('summaryProgress').hidden = !progress;
        $('downloadIdle').hidden = !!progress;
        $('downloadCard').hidden = !hasRow;
        $('downloadEmpty').hidden = hasRow;
        $('downloadItemCount').textContent = hasRow ? '(1)' : '(0)';
        $('downloadListTitle').textContent = phase === 'ready' ? '已完成' : phase === 'pending' ? '等待套用' : '未排程';
        $('downloadListHint').textContent = hasRow ? phaseLabel : '目前沒有其他下載';
        $('downloadEmptyText').textContent = transferActive ? '沒有其他未排程的下載項目' : '沒有未排程的下載項目';
        $('downloadActivity').textContent = progress ? phaseLabel : '目前沒有下載';
        $('downloadRowSize').textContent = progress ? sizes(progress.total || 0) : '—';
        $('downloadRowStatus').textContent = phase === 'error' ? progress.error || '下載中斷，請重試' : phaseLabel;
        const checkingFiles = phase === 'verifying' || state.integrity?.phase === 'checking';
        const verified = ['ready','pending'].includes(phase) && !['repair-required','repairing'].includes(state.integrity?.phase);
        $('downloadFileStatus').textContent = !progress ? '待下載' : checkingFiles ? '檢查中' : verified ? '已通過' : phase === 'downloading' ? '逐檔檢查' : phase === 'error' || state.integrity?.phase === 'repair-required' ? '需要修復' : '待完成';
        $('downloadVerificationText').textContent = checkingFiles ? '正在驗證檔案，請稍候' : verified ? '檔案驗證完成' : phase === 'downloading' ? '下載時逐檔檢查' : state.integrity?.phase === 'repair-required' ? '請先修復遊戲檔案' : '下載完成後確認';
        if(checkingFiles)$('downloadVerificationBar').removeAttribute('value');
        else $('downloadVerificationBar').value = verified ? 100 : 0;
        const speed = phase === 'downloading' && Number.isFinite(progress.speed) ? Math.max(0, progress.speed) : 0;
        downloadHistory.record(progress);
        const peak = downloadHistory.peak;
        $('downloadCurrentSpeed').textContent = phase === 'downloading' ? sizes(speed) + ' / 秒' : '—';
        $('downloadPeakSpeed').textContent = peak > 0 ? sizes(peak) + ' / 秒' : '—';
        const remaining = speed > 0 && progress?.total > progress.completed ? Math.ceil((progress.total - progress.completed) / speed) : 0;
        $('downloadRemaining').textContent = remaining ? Math.floor(remaining / 60).toString().padStart(2,'0') + ' 分 ' + (remaining % 60).toString().padStart(2,'0') + ' 秒' : phase === 'ready' ? '已完成' : phase === 'verifying' ? '正在驗證' : phase === 'pending' ? '等待套用' : '—';
        $('downloadChartScale').textContent = downloadHistory.samples.length ? sizes(peak) + ' / 秒' : '等待下載';
        $('downloadChartBars').setAttribute('d', downloadHistory.bars);
        showChartTooltip();
        $('downloadBottomStatus').textContent = progress ? '霓虹牌 · ' + phaseLabel : '目前沒有下載';
        $('downloadBottomPercent').textContent = progress ? Math.floor(percent) + '%' : '';
        $('downloadBottomBar').value = percent;
        $('downloadBottomNote').textContent = phase === 'ready' ? '1 / 1 個項目已完成' : state.running ? '遊戲執行中' : '隨便你工作室';
        const actionText = phase === 'downloading' ? '暫停下載' : phase === 'paused' ? '繼續下載' : phase === 'error' ? '重試下載' : phase === 'ready' ? state.integrity?.phase==='repair-required' ? '修復遊戲' : state.integrity?.phase==='checking' ? '檢查檔案中' : state.launching ? '正在啟動' : state.running ? '返回遊戲' : '啟動遊戲' : '';
        const actionIcon = phase === 'downloading' ? 'Ⅱ' : phase === 'error' ? '↻' : phase === 'paused' ? '↓' : '▶';
        for(const id of ['downloadActions','downloadRowActions']){
            const target=$(id);
            if(target.dataset.action!==actionText){
                target.dataset.action=actionText;target.replaceChildren();
                if(actionText){const button=document.createElement('button');button.type='button';button.className='download-control';button.setAttribute('aria-label',actionText);button.title=actionText;button.textContent=actionIcon;button.onclick=()=>action(()=>phase==='downloading'?bridge.pause():['paused','error'].includes(phase)?startInstall():state.integrity?.phase==='repair-required'?$('verifyButton').click():bridge.launch('neoncard'));target.append(button);}
            }
            if(target.firstElementChild)target.firstElementChild.disabled=!!state.launching||state.integrity?.phase==='checking';
        }
        renderLibrary();
        if(state.integrity?.phase==='repair-required'&&!state.launcherUpdate?.blocking){
            $('integrityMessage').textContent=(state.integrity.damaged?'發現 '+state.integrity.damaged+' 個檔案有變更或遺失。':'無法確認遊戲發行資訊。')+'請先修復，檢查通過後才能啟動遊戲。';
            if(!$('integrityDialog').open)$('integrityDialog').showModal();
        }
        const update = state.launcherUpdate;
        window.LauncherUpdateGate.render(update, { running: state.running, downloading: downloading || !!state.progress && state.progress.phase === 'verifying' });
        $('launcherUpdateStatus').textContent = ({ idle: '每次開啟啟動器都會檢查版本。', development: '本機開發版不安裝啟動器更新。', installing: '正在安裝新版啟動器…', checking: '正在檢查啟動器更新…', current: '啟動器已是最新版本。', downloaded: '新版已下載完成，可重新啟動安裝。', downloading: `正在下載新版 ${update.version || ''} · ${Math.floor(update.percent || 0)}%`, error: update.message })[update.phase] || '遊戲更新與啟動器更新分開管理。';
        $('launcherUpdateButton').textContent = update.phase === 'downloaded' ? '重新啟動並更新' : '檢查啟動器更新';
        $('launcherUpdateButton').disabled = ['checking','downloading','installing'].includes(update.phase) || update.phase === 'downloaded' && (state.running || downloading);
    }
    async function startInstall() {
        if (installPending) return;
        installPending = true;
        view('downloads');
        try { const next = await bridge.install('neoncard'); if (next) render(next); }
        finally { installPending = false; }
    }
    function view(name) {
        if (name !== 'downloads') { chartPointer = null; chartSampleTime = null; hideChartTooltip(); }
        $('launcherShell').dataset.view = name;
        for (const key of ['store', 'library', 'neoncard', 'rpg', 'fps', 'downloads', 'settings']) $(key + 'View').hidden = key !== name;
        const section = ['neoncard', 'rpg', 'fps'].includes(name) ? 'store' : name;
        document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('selected', button.dataset.view === section));
        document.querySelectorAll('[data-game-view]').forEach(button => {
            const selected = button.dataset.gameView === name;
            button.classList.toggle('selected', selected);
            if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
        });
        $('pageTitle').textContent = { store: '商店', library: '遊戲庫', neoncard: '霓虹牌', rpg: '無盡RPG', fps: '槍林彈嶼', downloads: '下載管理', settings: '設定' }[name];
        if (name === 'library') renderLibrary();
        $('gameMenu').hidden = true;
        $('gameMenuButton').setAttribute('aria-expanded', 'false');
        window.scrollTo(0, 0);
        $('pageTitle').focus({ preventScroll: true });
    }
    let storeFilter = 'all', storeSlide = 0;
    function filterStore() {
        const query = $('storeSearch').value.trim().toLowerCase();
        let count = 0;
        document.querySelectorAll('[data-store-product]').forEach(card => {
            const matches = card.dataset.storeProduct.toLowerCase().includes(query) && (storeFilter === 'all' || card.dataset.categories.split(' ').includes(storeFilter));
            card.hidden = !matches;
            if (matches) count++;
        });
        $('storeResultCount').textContent = count + ' 款作品';
        $('storeEmpty').hidden = count !== 0;
        document.querySelectorAll('[data-store-section]').forEach(button => button.classList.toggle('selected', button.dataset.storeSection === (storeFilter === 'upcoming' ? 'upcoming' : 'all')));
        document.querySelectorAll('[data-store-filter]').forEach(button => {
            const selected = button.dataset.storeFilter === storeFilter;
            button.classList.toggle('selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
    }
    function selectSlide(index) {
        storeSlide = (index + 2) % 2;
        document.querySelectorAll('[data-store-slide]').forEach(slide => slide.hidden = Number(slide.dataset.storeSlide) !== storeSlide);
        document.querySelectorAll('[data-store-index]').forEach(button => {
            const selected = Number(button.dataset.storeIndex) === storeSlide;
            button.classList.toggle('selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
    }
    document.querySelectorAll('[data-store-art]').forEach(node => node.insertAdjacentHTML('afterbegin', MangaArt[node.dataset.storeArt]().replace('xMidYMid slice', 'xMidYMid meet')));
    document.querySelectorAll('[data-comic-shot]').forEach(button => button.onclick = () => {
        const frame = $('storeMainArt');
        frame.querySelector('svg')?.remove();
        frame.insertAdjacentHTML('afterbegin', MangaArt[button.dataset.comicShot]().replace('xMidYMid slice', 'xMidYMid meet'));
        document.querySelectorAll('[data-comic-shot]').forEach(item => { item.classList.toggle('selected', item === button); item.setAttribute('aria-pressed', String(item === button)); });
    });
    document.querySelectorAll('.shop-gutter [data-store-filter]').forEach(button => button.addEventListener('click', () => $('storeBrowse').scrollIntoView({behavior:'smooth',block:'start'})));
    document.querySelectorAll('[data-store-index]').forEach(button => button.onclick = () => selectSlide(Number(button.dataset.storeIndex)));
    $('storeNext').onclick = () => selectSlide(storeSlide + 1);
    $('storePrevious').onclick = () => selectSlide(storeSlide - 1);
    $('storeSearch').oninput = filterStore;
    document.querySelectorAll('[data-store-filter]').forEach(button => button.onclick = () => { storeFilter = button.dataset.storeFilter; filterStore(); });
    $('storeReset').onclick = () => { storeFilter = 'all'; $('storeSearch').value = ''; filterStore(); $('storeSearch').focus(); };
    document.querySelectorAll('[data-store-section]').forEach(button => button.onclick = () => {
        document.querySelectorAll('[data-store-section]').forEach(item => item.classList.toggle('selected', item === button));
        if (button.dataset.storeSection === 'featured') {
            storeFilter = 'all'; $('storeSearch').value = ''; filterStore();
            document.querySelectorAll('[data-store-section]').forEach(item => item.classList.toggle('selected', item === button));
            window.scrollTo({top:0, behavior:'smooth'}); return;
        }
        storeFilter = button.dataset.storeSection; $('storeSearch').value = ''; filterStore();
        $('storeBrowse').scrollIntoView({behavior:'smooth', block:'start'});
    });
    document.querySelectorAll('[data-game-view]').forEach(button => button.onclick = () => view(button.dataset.gameView));
    $('heroArt').insertAdjacentHTML('afterbegin', MangaArt.promoClash().replace('xMidYMid slice', 'xMidYMid meet'));
    $('welcomeArt').insertAdjacentHTML('afterbegin', MangaArt.standoff());
    $('neoncardCover').insertAdjacentHTML('afterbegin', MangaArt.cover());
    $('rpgCover').insertAdjacentHTML('afterbegin', MangaArt.rpg());
    $('rpgHero').insertAdjacentHTML('afterbegin', MangaArt.rpg().replace('xMidYMid slice', 'xMidYMid meet'));
    document.querySelectorAll('[data-product-art]').forEach(node => node.insertAdjacentHTML('afterbegin', MangaArt[node.dataset.productArt]().replace('xMidYMid slice', 'xMidYMid meet')));
    document.querySelector('.download-hero-art>svg').setAttribute('preserveAspectRatio','xMidYMid slice');
    document.querySelectorAll('[data-gallery-art]').forEach(button => button.onclick = () => {
        const frame = $('heroArt'); frame.querySelector('svg')?.remove();
        frame.insertAdjacentHTML('afterbegin', MangaArt[button.dataset.galleryArt]().replace('xMidYMid slice', 'xMidYMid meet'));
        $('neoncardGalleryCaption').textContent = button.dataset.galleryCaption;
        button.scrollIntoView({block:'nearest', inline:'nearest'});
        document.querySelectorAll('[data-gallery-art]').forEach(item => { const selected = item === button; item.classList.toggle('selected', selected); item.setAttribute('aria-pressed', String(selected)); });
    });
    document.querySelectorAll('[data-gallery-step]').forEach(button => button.onclick = () => {
        const thumbs = [...document.querySelectorAll('[data-gallery-art]')];
        const current = thumbs.findIndex(thumb => thumb.classList.contains('selected'));
        thumbs[(current + Number(button.dataset.galleryStep) + thumbs.length) % thumbs.length].click();
    });
    document.querySelectorAll('[data-product-nav]').forEach(button => button.onclick = () => {
        const name = button.dataset.productNav;
        if (name === 'downloads' || name === 'library') { view(name); return; }
        view('store');
        if (name !== 'featured') { storeFilter = name; $('storeSearch').value = ''; filterStore(); $('storeBrowse').scrollIntoView({behavior:'smooth',block:'start'}); }
    });
    document.querySelectorAll('[data-lower-jump]').forEach(button => button.onclick = () => {
        const node = document.querySelector(button.dataset.lowerJump === 'about' ? '#neoncardView .product-about' : '#neoncardView .release-note');
        node.scrollIntoView({behavior:'smooth',block:'start'});
    });
    document.querySelectorAll('[data-product-jump]').forEach(button => button.onclick = () => {
        const node = document.querySelector(button.dataset.productJump === 'about' ? '#neoncardView .product-about' : '#neoncardView .product-update');
        node.scrollIntoView({behavior:'smooth',block:'start'});
    });
    const comingTitles = {rpg:'無盡RPG', fps:'槍林彈嶼'};
    document.querySelectorAll('[data-coming-gallery]').forEach(button => button.onclick = () => {
        const id = button.dataset.comingGallery, key = button.dataset.comingKey, frame = $(id + 'Hero');
        frame.querySelector('svg,img')?.remove();
        if (id === 'rpg') frame.insertAdjacentHTML('afterbegin', MangaArt[key]().replace('xMidYMid slice','xMidYMid meet'));
        else { const img = document.createElement('img'); img.src = 'fps-key-art.webp'; img.alt = button.dataset.comingCaption; img.className = 'fps-promo fps-promo-' + key; frame.prepend(img); }
        $(id+'GalleryCaption').textContent = button.dataset.comingCaption;
        document.querySelectorAll('[data-coming-gallery="'+id+'"]').forEach(item=>{item.classList.toggle('selected',item===button);item.setAttribute('aria-pressed',String(item===button));});
    });
    document.querySelectorAll('[data-coming-about]').forEach(button=>button.onclick=()=>$(button.dataset.comingAbout+'About').scrollIntoView({behavior:'smooth',block:'start'}));
    const wishlistKey = 'uptoyou:store:wishlist:v1';
    let wishlist = [];
    try { const saved = JSON.parse(localStorage.getItem(wishlistKey)||'[]'); if (Array.isArray(saved)) wishlist = saved.filter(id=>Object.hasOwn(comingTitles,id)); } catch {}
    function renderWishlist() { document.querySelectorAll('[data-wishlist]').forEach(button=>{const selected=wishlist.includes(button.dataset.wishlist);button.textContent=selected?'✓ 已加入願望清單':'＋ 加入願望清單';button.setAttribute('aria-pressed',String(selected));}); }
    document.querySelectorAll('[data-wishlist]').forEach(button=>button.onclick=()=>{
        const id=button.dataset.wishlist, next=wishlist.includes(id)?wishlist.filter(value=>value!==id):[...wishlist,id];
        try {localStorage.setItem(wishlistKey,JSON.stringify(next));wishlist=next;renderWishlist();} catch {toast('此裝置目前無法儲存願望清單，請稍後再試。');}
    });
    renderWishlist();
    document.querySelectorAll('[data-gallery-expand]').forEach(button => button.onclick = () => {
        const id = button.dataset.galleryExpand, neon = id === 'neoncard', frame = $(neon ? 'heroArt' : id+'Hero');
        $('productArtTitle').textContent = neon ? '霓虹牌宣傳插畫' : comingTitles[id]+'概念圖';
        $('productArtCaption').textContent = neon ? $('neoncardGalleryCaption').textContent+' / 宣傳插畫' : $(id+'GalleryCaption').textContent+' / 開發概念圖';
        $('productArtLarge').replaceChildren(frame.querySelector('svg,img').cloneNode(true));
        $('productArtDialog').showModal();
    });
    document.querySelectorAll('[data-library-game]').forEach(button => button.onclick = () => selectLibraryGame(button.dataset.libraryGame));
    $('libraryPersonalNote').oninput = () => {
        try { localStorage.setItem(libraryNoteKey, $('libraryPersonalNote').value); $('libraryNoteStatus').textContent = '已儲存在此裝置'; }
        catch { $('libraryNoteStatus').textContent = '無法儲存筆記，請先保留文字'; }
    };
    $('librarySearch').oninput = filterLibrary;
    $('libraryFilter').onchange = filterLibrary;
    $('libraryReset').onclick = () => { $('librarySearch').value=''; $('libraryFilter').value='all'; filterLibrary(); $('librarySearch').focus(); };
    const openLibraryStore = () => view(librarySelection);
    for (const id of ['libraryStoreLink','libraryInfo','libraryWelcomeLink','libraryNewsStore','libraryReadMore','libraryDevelopmentStore']) $(id).onclick = openLibraryStore;
    $('libraryAboutLink').onclick = () => {
        const id=librarySelection; view(id);
        (id === 'neoncard' ? document.querySelector('#neoncardView .product-about') : $(id+'About')).scrollIntoView({behavior:'smooth',block:'start'});
    };
    $('libraryBackTop').onclick = () => document.querySelector('.collection-detail').scrollTo({top:0,behavior:'smooth'});
    document.querySelector('.collection-detail').addEventListener('scroll', event => {
        const pane = event.currentTarget;
        pane.classList.toggle('is-scrolled', pane.scrollTop > document.querySelector('.collection-hero').clientHeight);
    }, {passive:true});
    $('libraryNewsLink').onclick = () => $('libraryNews').scrollIntoView({behavior:'smooth',block:'start'});
    for (const id of ['libraryDownloadLink','libraryBottomDownloads','libraryQuickDownload']) $(id).onclick = () => view('downloads');
    $('librarySettings').onclick = () => view('settings');
    $('libraryCheck').onclick = () => $('checkButton').click();
    $('libraryFolder').onclick = () => $('folderButton').click();
    $('libraryVerify').onclick = () => $('verifyButton').click();
    $('libraryPrimary').onclick = () => { if (librarySelection === 'neoncard') $('primaryAction').click(); };
    renderLibrary();
    document.querySelectorAll('.back-library').forEach(button => button.onclick = () => view('store'));
    document.querySelector('.brand').onclick = event => { event.preventDefault(); view('store'); };
    document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => view(button.dataset.view)));
    $('backToGame').onclick = () => view('neoncard');
    $('downloadRowDetails').onclick = () => view('neoncard');
    $('downloadSettings').onclick = () => view('settings');
    $('downloadStoreLink').onclick = () => view('store');
    $('downloadLibraryLink').onclick = () => view('library');
    $('gameMenuButton').onclick = () => { $('gameMenu').hidden = !$('gameMenu').hidden; $('gameMenuButton').setAttribute('aria-expanded', String(!$('gameMenu').hidden)); };
    $('integrityRepair').onclick=()=>{$('integrityDialog').close();$('verifyButton').click();};
    $('integrityReturn').onclick=()=>{$('integrityDialog').close();view('library');};
    $('primaryAction').onclick = () => action(async () => {
        if (!state) return;
        if(state.integrity?.phase==='repair-required'){ $('verifyButton').click();return;}
        if (['downloading', 'verifying'].includes(state.progress?.phase)) { view('downloads'); return; }
        const game = state.games.find(item => item.id === 'neoncard');
        if (state.running || state.installed && (!game || !newer(game.version, state.installed.version) || state.progress?.phase === 'pending')) return bridge.launch('neoncard');
        await startInstall();
    });
    $('checkButton').onclick = () => action(async () => { render(await bridge.checkUpdates()); if (state.catalogError) toast(state.catalogError); });
    $('chooseLibrary').onclick = () => action(async () => render(await bridge.chooseLibrary()));
    $('verifyButton').onclick = () => action(async () => { const result = await bridge.verify('neoncard'); if (result.damaged) view('downloads'); toast(result.damaged ? `發現 ${result.damaged} 個檔案需要修復，已開始下載。` : '遊戲檔案完整，準備好開戰。'); });
    $('folderButton').onclick = () => action(() => bridge.openFolder('neoncard'));
    $('uninstallButton').onclick = () => action(() => bridge.uninstall('neoncard'));
    $('launcherUpdateButton').onclick = () => action(async () => { const result = state.launcherUpdate.phase === 'downloaded' ? await bridge.installLauncherUpdate() : await bridge.updateLauncher(); if (result?.message) toast(result.message); });
    $('replayIntro').onclick = () => action(() => bridge.launch('neoncard'));
    $('accountButton').onclick = () => action(async () => {
        if (state?.running) return toast('請先關閉遊戲再切換帳號。');
        if (user) { await AuthManager.signOut(); return; }
        $('loginDialog').showModal();
    });
    async function signIn() {
        if (loginPending) return;
        loginPending = true;
        $('googleLogin').disabled = true; $('welcomeLogin').disabled = true;
        $('cancelLogin').hidden = false; $('welcomeCancel').hidden = false;
        loginMessage('請在系統瀏覽器完成 Google 登入；完成後會自動進入遊戲庫。');
        try {
            if (!window.AuthManager) throw new Error('登入服務尚未載入，請檢查網路後重新開啟啟動器。');
            await AuthManager.signInWithGoogle();
            loginPending = false;
            if ($('loginDialog').open) $('loginDialog').close();
            toast('登入成功，進入霓虹牌將沿用此帳號。');
        } catch (error) { loginMessage(error.message); }
        finally { loginPending = false; $('googleLogin').disabled = false; $('welcomeLogin').disabled = false; $('cancelLogin').hidden = true; $('welcomeCancel').hidden = true; }
    }
    $('googleLogin').onclick = signIn;
    $('welcomeLogin').onclick = signIn;
    $('retryAuth').onclick = connectAccount;
    $('welcomeCancel').onclick = () => action(() => bridge.cancelLogin());
    $('cancelLogin').onclick = () => action(() => bridge.cancelLogin());
    $('loginDialog').addEventListener('close', () => { if (loginPending) void bridge.cancelLogin(); });
    if (!bridge) { toast('請透過 Windows 啟動器開啟此介面。'); return; }
    bridge.onState(render);
    action(async () => render(await bridge.getState()));
    window.addEventListener('load', connectAccount);
})();
