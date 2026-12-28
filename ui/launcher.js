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
        $('settingsName').textContent = $('accountName').textContent;
        $('accountDetail').textContent = current ? '霓虹牌將自動使用此帳號' : '登入後接續遊戲進度';
        $('avatar').textContent = current ? (current.displayName || '牌').slice(0, 1) : '?';
        $('settingsAvatar').textContent = $('avatar').textContent;
        $('accountButton').textContent = current ? '登出' : '登入';
        if (current) {
            view('store');
            reveal($('launcherShell'),'scale(.987)',410);
        }
        else {
            clearTimeout(toastTimer); $('toast').hidden = true;
            loginMessage('請在系統瀏覽器中完成 Google 登入。');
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
        const pointX = x / 900 * chart.clientWidth;
        const left = pointX + tooltip.offsetWidth + 16 < chart.clientWidth ? pointX + 16 : pointX - tooltip.offsetWidth - 16;
        tooltip.style.left = Math.max(0,left) + 'px';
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
    let releaseNotesKey;
    let librarySelection = 'neoncard', libraryArtwork = '', libraryFeedKey = '', libraryNoteKey = '';
    const libraryGames = {
        neoncard: {title:'霓虹牌', english:'NEON CARD', genre:'卡牌策略', art:'storeCover', newsArt:'promoClash', line:'每一手，都能翻盤。', introduction:'挑選角色，搭配技能與備戰陣容，在戰鬥區與備戰區之間調度。從教學、人機練習到真人對戰，再翻開漫畫編年史，讓每一場都有自己的故事。'},
        rpg: {title:'無盡RPG', english:'ENDLESS RPG', genre:'角色扮演', art:'rpg', newsArt:'rpgCamp', line:'下一段路，還在地圖之外。', status:'內部測試中', introduction:'從破舊行囊與一張不完整的地圖出發，走向遺跡、岔路與篝火。以旅人探索、角色成長與營地相遇為方向的奇幻冒險構想，完整內容與概念圖可於商店頁查看。', notes:['目前處於內部測試階段，尚未開放下載。','商店頁已提供高塔、遺跡與營地概念插畫。','世界觀與玩法為開發構想，發行日期待公布。']},
        fps: {title:'槍林彈嶼', english:'TAIWAN / FPS', genre:'第一人稱射擊', line:'熟悉街道，全新戰場。', status:'開發中', introduction:'在通訊中斷的虛構台灣城市裡，穿越熟悉又陌生的巷弄，尋找失聯訊號與接應人員。這是以觀察、掩護和移動判斷為方向的寫實FPS開發構想，目前尚未開放下載。', notes:['作品仍在開發中，尚未開放下載。','商店頁提供台灣街區概念主視覺與世界觀介紹。','任務與玩法為開發構想，發行日期待公布。']}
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
        if ($('releaseReader').open) reveal($('releaseReaderSheet'));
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
            const patchIcon = () => {
                const icon = document.createElement('span');
                icon.className = 'collection-patch-icon';
                paintIcon(icon, 'news');
                return icon;
            };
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
            copy.append(category,title,date,excerpt);card.append(art,copy);entry.append(card);container.append(entry);
        }
        requestAnimationFrame(updateStoryPaging);
    }

    function filterLibrary() {
        const query = $('librarySearch').value.trim().toLowerCase(), filter = $('libraryFilter').value;
        const visible = [];
        document.querySelectorAll('[data-library-game]').forEach(button => {
            const id = button.dataset.libraryGame, game = libraryGames[id];
            const matches = (game.title+' '+game.english).toLowerCase().includes(query) && (filter === 'all' || id === 'neoncard' && (filter === 'installed' ? !!state?.installed : !!state?.games.some(item=>item.id==='neoncard')));
            button.hidden = !matches;
            if (matches) visible.push(id);
        });
        $('libraryEmpty').hidden = visible.length > 0;
        const detail = document.querySelector('.collection-detail');
        detail.hidden = !visible.length;
        if (visible.length && !visible.includes(librarySelection)) {
            librarySelection = visible[0];
            detail.scrollTo(0,0);
            reveal(detail);
        }
    }
    function renderLibrary() {
        filterLibrary();
        const id = librarySelection, selected = libraryGames[id], neon = id === 'neoncard';
        const game = state?.games.find(item=>item.id === 'neoncard');
        const progress = state?.progress, phase = progress?.phase;
        const downloading = ['downloading','verifying'].includes(phase);
        const hasUpdate = !!(game && state?.installed && newer(game.version, state.installed.version));
        const status = !neon ? selected.status : state?.running ? '遊戲執行中' : ({downloading:'下載中',verifying:'驗證檔案中',paused:'已暫停',error:'下載中斷',pending:'等待套用'})[phase] || (hasUpdate ? '有更新可下載' : state?.installed ? '已安裝' : '尚未安裝');
        if (libraryArtwork !== id) {
            libraryArtwork = id;
            libraryArt($('libraryHeroArt'), selected.art);
            if (neon) $('libraryHeroArt').firstElementChild.setAttribute('viewBox','0 0 900 320');
            libraryArt($('libraryNewsArt'), selected.newsArt);
            $('libraryGameTitle').textContent = selected.title;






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

        $('librarySelectedVersion').textContent = neon ? state?.installed ? 'v'+state.installed.version : game ? 'v'+game.version : '—' : '發行日期待公布';
        $('libraryFactStatusLabel').textContent = neon ? '安裝狀態' : '開發狀態';
        $('libraryFactStatus').textContent = status;
        const primary = $('libraryPrimary');
        primary.disabled = !neon || (!game && !state?.installed) || state?.integrity?.phase==='checking' || !!state?.launching;
        primary.querySelector('b').textContent = !neon ? '尚未開放' : state?.integrity?.phase==='checking' ? '檢查檔案中' : state?.launching ? '正在啟動' : state?.integrity?.phase==='repair-required' ? '修復遊戲' : downloading ? '查看下載' : state?.running ? '返回遊戲' : phase === 'pending' ? '啟動新版本' : hasUpdate ? '更新遊戲' : state?.installed ? '開始遊戲' : phase === 'paused' ? '繼續下載' : phase === 'error' ? '重試下載' : '下載遊戲';
        paintIcon(primary.firstElementChild, !neon ? 'clock' : gameActionIcon(downloading, hasUpdate, phase));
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
            updateStoryPaging();

            if (neon) renderLibraryTimeline(game);
            $('libraryFeedTitle').textContent = neon ? '最新動態' : '開發消息';
            $('libraryNewsLabel').textContent = neon ? '版本更新 / 更新紀錄' : '開發中 / 作品情報';
            $('libraryNewsTitle').textContent = neon ? game ? '霓虹牌 '+game.version+' 更新內容' : '暫時無法取得更新資訊' : selected.title+' · 下一段故事，正在準備中';
            $('libraryNewsNotes').replaceChildren();
            const notes = neon ? game?.notes?.length ? game.notes : [state?.catalogError || '連接更新站後，這裡會顯示最新版本內容。'] : selected.notes;
            notes.forEach(note=>{ const li=document.createElement('li');li.textContent=note;$('libraryNewsNotes').append(li); });
        }

    }
    function selectLibraryGame(id) {
        if (librarySelection !== id) {
            const games = Object.keys(libraryGames);
            const x = games.indexOf(id) > games.indexOf(librarySelection) ? 82 : -82;
            animateOnce(document.querySelector('.collection-detail'), [
                {opacity:0,transform:'translateX('+x+'px) scale(.96)'}, {opacity:1,transform:'none'}
            ],{duration:640,easing:spring});
        }
        librarySelection = id;
        renderLibrary();
        $('libraryView').scrollTo({top:0,behavior:'smooth'});
        updateStoryPaging();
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
        $('gameVersion').textContent = state.installed ? 'v' + state.installed.version : game ? 'v' + game.version : '—';
        $('gameStatus').textContent = state.running ? '遊戲執行中' : downloading ? progress.phase === 'verifying' ? '正在驗證遊戲檔案' : '正在下載遊戲' : pending ? '關閉遊戲後套用更新' : hasUpdate ? '新版本已就緒' : state.installed ? '已安裝 · 準備對決' : game ? sizes(game.size) + ' · 尚未安裝' : '更新站尚未連接';
        const primary = $('primaryAction');
        primary.disabled = !game && !state.installed || state.integrity?.phase==='checking' || !!state.launching;
        const label = state.integrity?.phase==='checking' ? '檢查遊戲檔案中' : state.launching ? '正在啟動' : state.integrity?.phase==='repair-required' ? '修復遊戲' : downloading ? '查看下載' : state.running ? '返回遊戲' : pending ? '啟動新版本' : hasUpdate ? '更新遊戲' : state.installed ? '啟動遊戲' : progress?.phase === 'paused' ? '繼續下載' : '下載遊戲';
        if (primary.lastElementChild.textContent !== label) primary.lastElementChild.textContent = label;
        paintIcon(primary.firstElementChild, gameActionIcon(downloading, hasUpdate, progress?.phase));
        const featured = $('featuredAction');
        featured.disabled = primary.disabled;
        if (featured.lastElementChild.textContent !== label) featured.lastElementChild.textContent = label;
        const playable = !downloading && state.integrity?.phase !== 'repair-required' && (state.running || (state.installed && (!hasUpdate || pending)));
        featured.querySelector('[data-icon="play"]').hidden = !playable;
        featured.querySelector('[data-icon="download"]').hidden = !!playable;
        $('replayIntro').disabled = !state.installed || primary.disabled || !!state.running;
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
        $('checkButton').lastElementChild.textContent = state.checking ? '檢查中…' : '檢查更新';
        $('releaseTitle').textContent = game ? `霓虹牌 ${game.version} / 更新紀錄` : '更新通信暫時無法取得';
        const notesKey = JSON.stringify([game?.version,game?.notes,state.catalogError]);
        if (notesKey !== releaseNotesKey) {
            releaseNotesKey = notesKey;
            $('releaseNotes').replaceChildren();
            for (const note of (game?.notes.length ? game.notes : [state.catalogError || '連接更新站後，這裡會顯示最新版本內容。'])) { const li = document.createElement('li'); li.textContent = note; $('releaseNotes').appendChild(li); }
        }
        const phase = progress?.phase;
        $('downloadsView').classList.toggle('has-transfer',!!progress);
        $('downloadHeroTitle').textContent = progress ? '霓虹牌' : '下載管理';
        $('downloadDescription').textContent = progress?.version ? '版本 ' + progress.version : 'Windows';
        $('summaryProgress').hidden = !progress;
        $('downloadIdle').hidden = !!progress;
        $('transferArc').style.strokeDashoffset = 100 - percent;
        $('timeRemaining').hidden = !['downloading','verifying'].includes(phase);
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
        const bars = downloadHistory.bars;
        if ($('downloadChartBars').getAttribute('d') !== bars) $('downloadChartBars').setAttribute('d', bars);
        showChartTooltip();
        $('downloadBottomStatus').textContent = progress ? '霓虹牌 · ' + phaseLabel : '目前沒有下載';
        $('downloadBottomPercent').textContent = progress ? Math.floor(percent) + '%' : '';
        $('downloadBottomBar').value = percent;
        $('miniTransfer').hidden = !progress;
        const actionText = phase === 'downloading' ? '暫停下載' : phase === 'paused' ? '繼續下載' : phase === 'error' ? '重試下載' : phase === 'ready' ? state.integrity?.phase==='repair-required' ? '修復遊戲' : state.integrity?.phase==='checking' ? '檢查檔案中' : state.launching ? '正在啟動' : state.running ? '返回遊戲' : '啟動遊戲' : '';
        const actions = $('downloadActions');
        if (actions.dataset.action !== actionText) {
            actions.dataset.action = actionText;
            actions.replaceChildren();
            if (actionText) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'download-control';
                const icon = document.createElement('i');
                paintIcon(icon, phase === 'downloading' ? 'pause' : phase === 'error' ? 'refresh' : state.integrity?.phase === 'repair-required' ? 'shield' : 'play');
                button.append(icon, actionText);
                button.onclick = () => action(() => {
                    if (phase === 'downloading') return bridge.pause();
                    if (phase === 'paused' || phase === 'error') return startInstall();
                    if (state.integrity?.phase === 'repair-required') return $('verifyButton').click();
                    return bridge.launch('neoncard');
                });
                actions.append(button);
            }
        }
        if (actions.firstElementChild) actions.firstElementChild.disabled = !!state.launching || state.integrity?.phase === 'checking';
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
    // Original 24-unit symbols. Selected controls crossfade to the solid silhouette.
    const gearTeeth = Array.from({length:10}, (_,i) =>
        '<path transform="rotate('+i*36+' 12 12)" d="M12 4.8V2.5" stroke-width="2.9"/>').join('');
    const pencil = '<path d="m8.7 15.3.8-3.6 9.1-9.1a2 2 0 0 1 2.8 2.8l-9.1 9.1Z" fill="currentColor" stroke-width=".9"/>';
    const icons = {
        compass:'<circle cx="12" cy="12" r="9.7"/><path fill="currentColor" stroke="none" d="M17.3 6.7 14 14l-7.3 3.3L10 10Z"/><path d="M12 2.7v1m0 16.6v1M2.7 12h1m16.6 0h1"/>',
        library:'<path d="M6.8 2.4h10.4M4.1 5.6h15.8"/><rect x="1.9" y="9" width="20.2" height="12.6" rx="3.3"/><path d="M5.3 15.3h4.6M7.6 13v4.6m7.3-1.3v.1m3-2.3v.1" stroke-width="2"/>',
        download:'<circle cx="12" cy="12" r="9.7"/><path d="M12 6.8v10.4m-4.3-4.3 4.3 4.3 4.3-4.3" stroke-width="2.1"/>',
        settings:gearTeeth+'<circle cx="12" cy="12" r="7.5" stroke-width="2.1"/><circle cx="12" cy="12" r="3.2"/>',
        news:'<rect x="2" y="3.8" width="20" height="16.4" rx="3.2"/><rect x="5.4" y="7.3" width="6.2" height="6" rx="1" fill="currentColor" stroke="none"/><path d="M14.8 8h3.6m-3.6 4h3.6m-12.3 4.5h12.3"/>',
        note:'<path d="M11.4 4H6.7Q3 4 3 7.7v9.6Q3 21 6.7 21h9.6q3.7 0 3.7-3.7v-4.7"/>'+pencil,
        shield:'<path d="M12 2.1Q8 4.3 3.9 4.8v6.6c0 4.9 3 8.1 8.1 10.6 5.1-2.5 8.1-5.7 8.1-10.6V4.8Q16 4.3 12 2.1Z"/><path d="m8.5 11.5 2.5 2.7 4.9-5.3" stroke-width="2.1"/>',
        folder:'<path d="M1.8 7q0-2.8 2.8-2.8h4.1q1 0 1.8.8l1.6 1.7h7.3q2.8 0 2.8 2.8V17q0 2.8-2.8 2.8H4.6q-2.8 0-2.8-2.8ZM2 9.6h20"/>',
        refresh:'<path d="M19.6 8A8.6 8.6 0 1 0 20 15.5M20 2.9v5.8h-5.8" stroke-width="2.25"/>',
        trash:'<path d="M3 5.5h18M9 5V3.7Q9 2 10.7 2h2.6Q15 2 15 3.7V5M5.4 6l.9 13q.2 2.5 2.6 2.5h6.2q2.4 0 2.6-2.5l.9-13M10 9.3l.3 8.2m3.7-8.2-.3 8.2"/>',
        clock:'<circle cx="12" cy="12" r="9.6"/><path d="M12 6.1v6.1l4 2.5" stroke-width="2"/>',
        heart:'<path d="M12 20.8C9.7 19.2 1.6 13.6 1.6 8.9A5.5 5.5 0 0 1 12 6.4a5.5 5.5 0 0 1 10.4 2.5c0 4.7-8.1 10.3-10.4 11.9Z"/>',
        check:'<path d="m4.5 12 5 5.3 10-11" stroke-width="2.7"/>',
        close:'<path d="m5.5 5.5 13 13m0-13-13 13" stroke-width="2.6"/>',
        more:'<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
        expand:'<path d="M14 4h6v6m0-6-6.8 6.8M10 20H4v-6m0 6 6.8-6.8" stroke-width="2.2"/>',
        filter:'<path d="M2 6.4h20M5.8 12h12.4M9.5 17.6h5" stroke-width="2.25"/>',
        cloud:'<path fill="currentColor" stroke="none" d="M5.8 19a5 5 0 0 1-.6-9.96 7 7 0 0 1 13.75 1A4.5 4.5 0 1 1 19 19Z"/>',
        arrow:'<path d="M12 4v16m-7-7 7 7 7-7" stroke-width="2.5"/>',
        right:'<path d="m8.5 4.8 7.2 7.2-7.2 7.2" stroke-width="2.55"/>',
        left:'<path d="m15.5 4.8-7.2 7.2 7.2 7.2" stroke-width="2.55"/>',
        down:'<path d="m4.8 8.5 7.2 7.2 7.2-7.2" stroke-width="2.55"/>',
        up:'<path d="m4.8 15.5 7.2-7.2 7.2 7.2" stroke-width="2.55"/>',
        search:'<circle cx="10.2" cy="10.2" r="7.3" stroke-width="2.2"/><path d="m15.7 15.7 5.5 5.5" stroke-width="2.7"/>',
        spark:'<path d="M10 4Q11 13 19 13Q11 14 10 22Q9 14 1 13Q9 13 10 4M19 1Q19 6 24 6Q19 6 19 11Q19 6 14 6Q19 6 19 1" fill="currentColor" stroke="none"/>',
        info:'<circle cx="12" cy="12" r="9.7"/><circle cx="12" cy="7.5" r="1.3" fill="currentColor" stroke="none"/><path d="M10.4 11.3H12v5.8m-1.7 0h3.4" stroke-width="2.05"/>',
        play:'<path fill="currentColor" stroke="none" d="M5 4.9q0-2.8 2.5-1.4l12 7q2.5 1.5 0 3l-12 7Q5 21.9 5 19.1Z"/>',
        pause:'<g fill="currentColor" stroke="none"><rect x="5" y="3" width="5.2" height="18" rx="1.5"/><rect x="13.8" y="3" width="5.2" height="18" rx="1.5"/></g>',
        people:'<circle cx="9.5" cy="7" r="3.7"/><path d="M2 20c0-8.4 15-8.4 15 0ZM16 4a3.6 3.6 0 0 1 0 7m1.5 2.5Q22 15 22 19h-2"/>',
        book:'<path d="M12 6C9 4 6 3.6 2 4.6v14c4-1 7-.6 10 1.4 3-2 6-2.4 10-1.4v-14C18 3.6 15 4 12 6v14"/>',
        target:'<circle cx="12" cy="12" r="9.6"/><circle cx="12" cy="12" r="5.6"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
        globe:'<circle cx="12" cy="12" r="9.7"/><ellipse cx="12" cy="12" rx="4.1" ry="9.7"/><path d="M3 8.8h18M3 15h18" stroke-width="1.5"/>'
    };
    const solidIcons = {
        compass:'<path d="M1.4 12a10.6 10.6 0 1 0 21.2 0 10.6 10.6 0 1 0-21.2 0M18 6l-3.8 8.2L6 18l3.8-8.2ZM10.2 10.2 13.8 13.8 6 18Z"/>',
        library:'<path stroke="currentColor" stroke-width="2" d="M6.8 2.5h10.4M4.1 5.7h15.8"/><path d="M5 8.1h14q4 0 4 4v6.4q0 4-4 4H5q-4 0-4-4v-6.4q0-4 4-4M6.5 12v2.3H4.2v2h2.3v2.3h2v-2.3h2.3v-2H8.5V12ZM13.4 16.5a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0M16.6 14a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0"/>',
        download:'<path d="M1.4 12a10.6 10.6 0 1 0 21.2 0 10.6 10.6 0 1 0-21.2 0M10.9 6.5a1.1 1.1 0 0 1 2.2 0v8.1l2.6-2.7a1.05 1.05 0 0 1 1.5 1.5l-4.5 4.7q-.7.7-1.4 0l-4.5-4.7a1.05 1.05 0 0 1 1.5-1.5l2.6 2.7Z"/>',
        settings:'<g stroke="currentColor">'+gearTeeth+'</g><path d="M3.4 12a8.6 8.6 0 1 0 17.2 0 8.6 8.6 0 1 0-17.2 0M8.6 12a3.4 3.4 0 1 0 6.8 0 3.4 3.4 0 1 0-6.8 0"/>',
        news:'<path d="M5 2.9h14q4 0 4 4v10.2q0 4-4 4H5q-4 0-4-4V6.9q0-4 4-4M5 7v6h6V7Zm9 0v1.8h5V7Zm0 4v1.8h5V11Zm-9 4.6v1.8h14v-1.8Z"/>',
        note:'<path d="M11.5 3H6Q2 3 2 7v11q0 4 4 4h11q4 0 4-4v-6l-6.5 6-9 1 1.6-8 6-6.5Z"/>'+pencil,
        heart:icons.heart,
        folder:'<path d="M1 8V6q0-2.6 3-2.6h4.5q1.3 0 2.2 1L12 5.8h8q3 0 3 2.2ZM1 9.5h22v8.1q0 3-3 3H4q-3 0-3-3Z"/>'
    };
    function gameActionIcon(downloading, hasUpdate, phase) {
        if (['repair-required','checking'].includes(state?.integrity?.phase)) return 'shield';
        if (downloading) return 'download';
        if (state?.running || phase === 'pending') return 'play';
        if (hasUpdate || phase === 'error') return 'refresh';
        return state?.installed || phase === 'paused' ? 'play' : 'download';
    }
    function paintIcon(node, name) {
        if (node.dataset.icon === name && node.firstElementChild) return;
        node.dataset.icon = name;
        const solid = solidIcons[name];
        const body = solid ? '<g class="outline">'+icons[name]+'</g><g class="solid" fill="currentColor" fill-rule="evenodd" stroke="none">'+solid+'</g>' : icons[name];
        node.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
    }
    document.querySelectorAll('[data-icon]').forEach(node => paintIcon(node, node.dataset.icon));
    const easing = 'cubic-bezier(.2,.78,.2,1)';
    const activeMotions = new WeakMap();
    function reveal(node, transform = 'translateY(10px)', duration = 340) {
        activeMotions.get(node)?.cancel();
        const animation = node.animate([{ opacity:0, transform }, { opacity:1, transform:'none' }], {duration,easing});
        activeMotions.set(node, animation);
    }
    // Sample a damped spring once. The compositor interpolates between samples.
    const spring = 'linear(' + Array.from({length:49}, (_,i) => {
        if (i === 48) return 1;
        const t = i / 48 * .72;
        return (1 - Math.exp(-10*t) * (Math.cos(14*t) + 10/14 * Math.sin(14*t))).toFixed(5);
    }).join(',') + ')';

    function animateOnce(node, frames, options) {
        activeMotions.get(node)?.cancel();
        const motion = node.animate(frames, options);
        activeMotions.set(node, motion);
        return motion;
    }

    // Capture the visible pose before cancelling an animation, including a reversal.
    function pose(node) {
        const style = getComputedStyle(node);
        return { opacity:Number(style.opacity), transform:style.transform };
    }

    function switchPane(from, to, direction, shared) {
        if (from === to) return;
        const returning = to.classList.contains('leaving') ? pose(to) : null;
        for (const pane of to.parentElement.querySelectorAll(':scope > .leaving')) {
            activeMotions.get(pane)?.cancel();
            pane.classList.remove('leaving');
            pane.hidden = pane !== to;
        }
        const slide = to.hasAttribute('data-store-slide');
        const travel = Math.min(245, innerWidth * (slide ? .15 : .12)) * direction;
        if (from) {
            from.classList.add('leaving');
            from.inert = true;
            // Continue in the swipe direction even if a long pull already passed the exit point.
            const pulled = slide && from.style.transform ? Math.abs(new DOMMatrixReadOnly(from.style.transform).m41) : 0;
            const exit = shared ? 'scale(.965)' : 'translate3d('+ (-travel * .66 - pulled * direction) +'px,0,0) scale(.945)';
            const fade = animateOnce(from, [pose(from), {opacity:0,transform:exit}], {duration:225,easing:'cubic-bezier(.28,.05,.36,1)'});
            fade.onfinish = () => {
                if (activeMotions.get(from) !== fade) return;
                from.hidden = true;
                from.classList.remove('leaving');
            };
        }
        to.hidden = to.inert = false;
        if (to.classList.contains('product-page')) to.scrollTo(0,0);
        if (shared && !returning) expandFromCover(to, shared);
        const start = shared ? 'translateY(14px)' : 'translate3d('+travel+'px,0,0) scale(.935)';
        animateOnce(to, [
            returning || {opacity:0, transform:start},
            {opacity:1, transform:'none'}
        ], {duration:slide ? 635 : 680, easing:spring});
        if (returning || shared) return;
        // The foreground settles slightly after the page, like separate layers of glass.
        const layer = to.querySelector(slide ? '.feature-copy' :
            '[data-store-slide]:not([hidden]) .feature-copy, .game-switcher, .product-summary, .account-row, .downloads-overview');
        if (layer) animateOnce(layer, [
            {transform:'translate3d('+ travel * .3 +'px,18px,0) scale(.978)'},
            {transform:'none'}
        ], {duration:715,delay:30,fill:'backwards',easing:spring});
    }

    function expandFromCover(page, {origin, destination}) {
        const node = page.querySelector(destination);
        if (!node) return;
        activeMotions.get(node)?.cancel();
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = origin.left - rect.left, y = origin.top - rect.top - 14;
        const transform = 'translate3d('+x+'px,'+y+'px,0) scale('+origin.width/rect.width+','+origin.height/rect.height+')';
        animateOnce(node, [
            {transformOrigin:'top left',transform},
            {transformOrigin:'top left',transform:'none'}
        ], {duration:690,easing:spring});
    }

    // The bevel bends the backdrop only. Keep labels and icons outside the filter.
    function installGlass() {
        let shineFrame = 0, x, y, surface;
        document.addEventListener('pointermove', event => {
            surface = event.target.closest('.glass') || event.target.closest('[data-store-product]')?.querySelector('.glass');
            if (!surface) return;
            x = event.clientX;
            y = event.clientY;
            if (shineFrame) return;
            shineFrame = requestAnimationFrame(() => {
                shineFrame = 0;
                if (!surface) return;
                const bounds = surface.getBoundingClientRect();
                surface.style.setProperty('--light-x', (x - bounds.left) + 'px');
                surface.style.setProperty('--light-y', (y - bounds.top) + 'px');
            });
        }, { passive:true });

        if (!CSS.supports('backdrop-filter','url("#glass") blur(1px)')) return;
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns,'svg');
        svg.setAttribute('aria-hidden','true');
        svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
        document.body.prepend(svg);

        // Pack inward sampling offsets into red and green. A flat centre has zero offset.
        function displacement(width, height, radius) {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            const map = ctx.createImageData(width, height);
            const bevel = Math.min(16, radius * .78);
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const dx = x + .5 - width / 2, dy = y + .5 - height / 2;
                    const nx = Math.max(0, Math.abs(dx) - width / 2 + radius);
                    const ny = Math.max(0, Math.abs(dy) - height / 2 + radius);
                    const length = Math.sqrt(nx * nx + ny * ny);
                    const t = Math.max(0, (length - radius + bevel) / bevel);
                    const offset = length ? 125 * Math.sin(Math.min(1,t) * 1.9) / length : 0;
                    const i = (y * width + x) * 4;
                    map.data[i] = 128 - Math.sign(dx) * nx * offset;
                    map.data[i+1] = 128 - Math.sign(dy) * ny * offset;
                    map.data[i+3] = 255;
                }
            }
            ctx.putImageData(map,0,0);
            return canvas.toDataURL();
        }

        // Construct maps only for visible controls and only when their size changes.
        const observer = new ResizeObserver(entries => {
            const maps = new Map();
            for (const {target, borderBoxSize} of entries) {
                const width = Math.round(borderBoxSize[0].inlineSize);
                const height = Math.round(borderBoxSize[0].blockSize);
                if (!width || !height) continue;
                const radius = Math.min(parseFloat(getComputedStyle(target).borderTopLeftRadius), height/2, width/2);
                const key = [width,height,radius].join('/');
                const filter = filters.get(target);
                if (filter.dataset.size === key) continue;
                if (!maps.has(key)) maps.set(key, displacement(width,height,radius));
                filter.dataset.size = key;
                filter.firstElementChild.setAttribute('href',maps.get(key));
                target.style.setProperty('--refraction','url("#'+filter.id+'")');
            }
        });
        const filters = new Map();
        document.querySelectorAll('.lens').forEach((node,index) => {
            const filter = document.createElementNS(ns, 'filter');
            filter.id = 'bevel-' + index;
            filter.setAttribute('color-interpolation-filters','sRGB');
            filter.setAttribute('x','0%');
            filter.setAttribute('y','0%');
            filter.setAttribute('width','100%');
            filter.setAttribute('height','100%');
            filter.innerHTML = '<feImage width="100%" height="100%" preserveAspectRatio="none" result="map"/>' +
                '<feDisplacementMap in="SourceGraphic" in2="map" scale="29" xChannelSelector="R" yChannelSelector="G"/>';
            svg.append(filter);
            filters.set(node,filter);
            observer.observe(node, {box:'border-box'});
        });
    }
    installGlass();

    const nav = document.querySelector('.masthead nav');
    const navItems = [...nav.querySelectorAll('button')];
    const selection = $('selection');
    let selectedIndex = 0, drag;
    function moveSelection(index) {
        selection.style.opacity = index < 0 ? 0 : 1;
        if (index < 0) return;
        const current = getComputedStyle(selection).transform;
        const start = current === 'none' ? 0 : new DOMMatrixReadOnly(current).m41;
        const width = parseFloat(getComputedStyle(selection).width);
        const end = index * width;
        const span = Math.min(1, Math.abs(end - start) / Math.max(1, width));
        selection.style.transform = 'translateX('+index*100+'%)';
        if (span > .002) {
            animateOnce(selection, [
                { transform:'translateX('+start+'px)' },
                { transform:'translateX('+(start + (end-start)*.48)+'px) scale('+(1 + span*.23)+','+(1 - span*.09)+')', offset:.48 },
                { transform:selection.style.transform }
            ], {duration:625,easing:spring});
        }
        selectedIndex = index;
    }
    // A click still uses the native button. Capture the pointer only after a real drag.
    nav.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary || !event.target.closest('button.selected')) return;
        drag = { id:event.pointerId, start:event.clientX, width:selection.offsetWidth, index:selectedIndex };
    });
    nav.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId || !(event.buttons & 1)) return;
        const distance = event.clientX - drag.start;
        if (!nav.hasPointerCapture(event.pointerId)) {
            if (Math.abs(distance) < 4) return;
            activeMotions.get(selection)?.cancel();
            nav.setPointerCapture(event.pointerId);
            nav.classList.add('dragging');
        }
        const position = selectedIndex + distance / drag.width;
        drag.index = Math.max(0, Math.min(navItems.length-1, position));
        const stretch = .16 * Math.tanh((position - drag.index) * 2.25);
        selection.style.transform = 'translateX('+ (drag.index + stretch) * 100 +'%)';
        const nearest = Math.round(drag.index);
        if (nearest !== drag.target) {
            drag.target = nearest;
            navItems.forEach((button,i) => button.classList.toggle('grab-target', i === nearest));
        }
    });
    function endDrag(event) {
        if (drag?.id !== event.pointerId) return;
        const index = event.type === 'pointerup' ? Math.round(drag.index) : selectedIndex;
        drag = null;
        nav.classList.remove('dragging');
        navItems.forEach(button => button.classList.remove('grab-target'));
        if (index !== selectedIndex) view(navItems[index].dataset.view);
        else moveSelection(selectedIndex);
    }
    nav.addEventListener('lostpointercapture', endDrag);
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);

    const pages = { store:'探索', library:'遊戲庫', neoncard:'霓虹牌', rpg:'無盡RPG', fps:'槍林彈嶼', downloads:'下載管理', settings:'設定' };
    let productOrigin = 'store', productOpener;
    function view(name, back = false) {
        const shell = $('launcherShell'), previous = shell.dataset.view;
        const product = Object.hasOwn(libraryGames, name);
        if (name !== 'downloads') { chartPointer = chartSampleTime = null; hideChartTooltip(); }
        if (product && !Object.hasOwn(libraryGames, previous)) {
            productOrigin = previous || 'store';
            productOpener = document.activeElement;
        }
        if (name === 'library') {
            renderLibrary();
            requestAnimationFrame(updateStoryPaging);
        }
        const page = $(name+'View');
        shell.dataset.view = name;
        $('storeSearch').parentElement.hidden = name === 'library';
        $('librarySearch').parentElement.hidden = name !== 'library';
        const lastPage = previous && $(previous+'View');
        const order = ['store','library','downloads','settings'];
        const direction = back ? -1 : product ? 1 : Math.sign(order.indexOf(name) - order.indexOf(previous)) || 1;
        let shared;
        if (productOpener?.matches('[data-store-product]')) {
            const opening = product && previous === 'store';
            const closing = back && name === 'store';
            const tile = '[data-store-product][data-game-view="'+(opening ? name : previous)+'"] .cover';
            const source = opening ? tile : '.product-thumb.selected';
            const origin = (opening || closing) && lastPage?.querySelector(source)?.getBoundingClientRect();
            if (origin?.width && origin.bottom > nav.offsetHeight && origin.top < innerHeight) {
                shared = {origin, destination:opening ? '.product-thumb.selected' : tile};
            }
        }
        switchPane(lastPage, page, direction, shared);
        if (previous === name || name === 'downloads') page.scrollTo(0,0);
        const section = product ? 'store' : name;
        document.querySelectorAll('button[data-view]').forEach(button => {
            const selected = button.dataset.view === section;
            button.classList.toggle('selected',selected);
            if (selected) button.setAttribute('aria-current','page');
            else button.removeAttribute('aria-current');
        });
        moveSelection(navItems.findIndex(item => item.dataset.view === section));
        $('pageTitle').textContent = pages[name];
        closeMenu();
        const target = back && productOpener?.getClientRects().length ? productOpener : $('pageTitle');
        target.focus({preventScroll:true});
    }
    function closeMenu() {
        $('gameMenu').hidden = true;
        $('gameMenuButton').setAttribute('aria-expanded','false');
    }
    document.addEventListener('click', e => {
        if (!e.target.closest('#gameMenuButton')) closeMenu();
    });
    document.addEventListener('keydown', e => {
        if (!user || document.querySelector('dialog[open]')) return;
        const name = $('launcherShell').dataset.view;
        if (e.key === 'Escape' && !$('gameMenu').hidden) { closeMenu(); $('gameMenuButton').focus(); }
        else if (e.key === 'Escape' && Object.hasOwn(libraryGames,name)) view(productOrigin,true);
        else if (e.ctrlKey && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            if (name !== 'store' && name !== 'library') view('store');
            const input = $(name === 'library' ? 'librarySearch' : 'storeSearch');
            input.focus();
            input.select();
        }
    });

    function filterStore() {
        const query = $('storeSearch').value.trim().toLowerCase();
        const filter = $('storeFilter').value;
        let count = 0;
        const featured = $('storeFeatured');
        if (featured.hidden !== !!query) {
            const browse = $('storeBrowse');
            const top = browse.offsetTop;
            featured.hidden = !!query;
            reveal(browse,'translateY(' + (top - browse.offsetTop) + 'px)',390);
        }
        $('browseTitle').textContent = query ? '搜尋結果' : filter === 'wishlist' ? '願望清單' : '所有遊戲';
        document.querySelectorAll('[data-store-product]').forEach(card => {
            const category = filter === 'wishlist' ? wishlist.includes(card.dataset.gameView) :
                filter === 'all' || card.dataset.categories.split(' ').includes(filter);
            const oldLeft = card.offsetLeft;
            card.hidden = !category || !card.dataset.storeProduct.toLowerCase().includes(query);
            if (!card.hidden) {
                count++;
                if (oldLeft && oldLeft !== card.offsetLeft) reveal(card,'translateX('+(oldLeft-card.offsetLeft)+'px)');
            }
        });
        $('storeResultCount').textContent = count + ' 款作品';
        $('storeEmpty').hidden = count !== 0;
    }
    const slides = [...document.querySelectorAll('[data-store-slide]')];
    let storeSlide = 0;
    function selectSlide(index) {
        const next = (index + slides.length) % slides.length;
        if (next !== storeSlide) switchPane(slides[storeSlide], slides[next], index > storeSlide ? 1 : -1);
        storeSlide = next;
        document.querySelectorAll('[data-store-index]').forEach(button => {
            const selected = Number(button.dataset.storeIndex) === storeSlide;
            button.classList.toggle('selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
    }
    $('welcomeArt').append($('storeMainArt').firstElementChild.cloneNode(true));
    $('featuredAction').onclick = () => $('primaryAction').click();
    document.querySelectorAll('[data-store-art]').forEach(node => {
        node.insertAdjacentHTML('afterbegin', MangaArt[node.dataset.storeArt]());
        if (node.classList.contains('challenger')) node.firstElementChild.setAttribute('viewBox','44 0 370 506');
        if (node.classList.contains('opponent')) node.firstElementChild.setAttribute('viewBox','486 0 370 506');
    });
    document.querySelectorAll('[data-store-index]').forEach(button => button.onclick = () => selectSlide(Number(button.dataset.storeIndex)));
    $('storeNext').onclick = () => selectSlide(storeSlide + 1);
    $('storePrevious').onclick = () => selectSlide(storeSlide - 1);
    // Pull the hero directly. Short drags snap back, a flick advances one game.
    const stage = $('storeFeatured');
    let swipe;
    stage.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || event.target.closest('button,.slide-controls')) return;
        stage.setPointerCapture(event.pointerId);
        swipe = {id:event.pointerId, x:event.clientX, time:event.timeStamp, pane:slides[storeSlide]};
    });
    stage.addEventListener('pointermove', event => {
        if (swipe?.id !== event.pointerId) return;
        const dx = event.clientX - swipe.x;
        if (!swipe.active) {
            if (Math.abs(dx) < 4) return;
            swipe.active = true;
            activeMotions.get(swipe.pane)?.cancel();
        }
        const distance = dx / (1 + Math.abs(dx) / (stage.clientWidth * .38));
        swipe.pane.style.transform = 'translateX('+distance+'px)';
    });
    function releaseSwipe(event) {
        if (swipe?.id !== event.pointerId) return;
        const {pane, x, time, active} = swipe;
        swipe = null;
        if (!active) return;
        const distance = event.clientX - x;
        const speed = Math.abs(distance) / Math.max(1, event.timeStamp - time);
        if (event.type === 'pointerup' && pane === slides[storeSlide] &&
            (Math.abs(distance) > stage.clientWidth * .1 || (Math.abs(distance) > 30 && speed > .55))) {
            selectSlide(storeSlide - Math.sign(distance));
        } else if (pane === slides[storeSlide]) {
            animateOnce(pane, [pose(pane), {transform:'none',opacity:1}], {duration:615,easing:spring});
        }
        pane.style.removeProperty('transform');
    }
    stage.addEventListener('pointerup', releaseSwipe);
    stage.addEventListener('lostpointercapture', releaseSwipe);
    $('storeFeatured').onkeydown = event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            selectSlide(storeSlide + (event.key === 'ArrowLeft' ? -1 : 1));
            if (event.target.closest('[data-store-slide]')) slides[storeSlide].querySelector('button:enabled').focus();
        }
    };
    $('storeSearch').onfocus = () => {
        if ($('launcherShell').dataset.view !== 'store') {
            view('store');
            $('storeSearch').focus();
        }
    };
    $('storeSearch').oninput = filterStore;
    $('storeFilter').onchange = filterStore;
    $('storeReset').onclick = () => {
        $('storeFilter').value = 'all';
        $('storeSearch').value = '';
        filterStore();
        $('storeSearch').focus();
    };
    selectSlide(0);
    document.querySelectorAll('[data-game-view]').forEach(button => button.onclick = () => view(button.dataset.gameView));
    document.querySelectorAll('[data-product-art]').forEach(node => {
        const artwork = MangaArt[node.dataset.productArt]();
        node.insertAdjacentHTML('afterbegin', node.closest('.product-thumb') ? artwork : artwork.replace('xMidYMid slice', 'xMidYMid meet'));
    });

    // Keep just the current picture and its neighbours in the visual stack.
    function setupAlbum(album) {
        const stage = album.querySelector('.gallery-stage');
        const cards = [...stage.querySelectorAll('.product-thumb')];
        const dots = album.querySelectorAll('.album-dots span');
        const caption = $(album.dataset.album + 'GalleryCaption');
        const expand = album.querySelector('.gallery-expand');
        let current = 0, gesture;
        const wrap = n => (n + cards.length) % cards.length;
        function place(index, animate = true) {
            const previous = current;
            current = wrap(index);
            const direction = current === previous ? 0 : current === wrap(previous + 1) ? 1 : -1;
            cards.forEach((card,i) => {
                const slot = wrap(i-current);
                const offset = slot === cards.length-1 ? -1 : slot;
                const centered = offset === 0;
                const visible = Math.abs(offset) <= 1;
                card.classList.toggle('selected',centered);
                card.setAttribute('aria-pressed',String(centered));
                card.tabIndex = centered ? 0 : -1;
                card.inert = !visible;
                card.style.zIndex = centered ? 2 : visible ? 1 : 0;
                dots[i].classList.toggle('selected',centered);
                const transform = centered ? 'none' : 'translateX('+(Math.sign(offset)*100)+'%) scale(.91)';
                if (visible && animate) {
                    const incoming = offset !== 0 && offset === direction;
                    const start = incoming ? {transform:'translateX('+(offset*132)+'%) scale(.84)',opacity:0} : pose(card);
                    animateOnce(card,[start,{transform,opacity:centered ? 1 : .68}],{duration:620,easing:spring});
                } else activeMotions.get(card)?.cancel();
                card.style.transform = transform;
                card.style.opacity = centered ? 1 : visible ? .68 : 0;
            });
            const item = cards[current].dataset;
            caption.textContent = item.galleryCaption || item.comingCaption;
        }
        cards.forEach((card,index) => card.onclick = () => {
            if (current === index) expand.click();
            else place(index);
        });
        stage.querySelectorAll('[data-gallery-step]').forEach(button =>
            button.onclick = () => place(current + Number(button.dataset.galleryStep)));
        album.onkeydown = event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            place(current + (event.key === 'ArrowLeft' ? -1 : 1));
            if (event.target.closest('.product-thumb')) cards[current].focus({preventScroll:true});
        };
        stage.onpointerdown = event => {
            if (event.isPrimary && event.button === 0 && event.target.closest('.product-thumb')) {
                gesture = {id:event.pointerId,x:event.clientX};
            }
        };
        stage.onpointermove = event => {
            if (gesture?.id !== event.pointerId || !(event.buttons & 1)) return;
            const dx = event.clientX - gesture.x;
            if (!gesture.moved) {
                if (Math.abs(dx) < 6) return;
                gesture.moved = true;
                stage.setPointerCapture(event.pointerId);
                activeMotions.get(cards[current])?.cancel();
            }
            cards[current].style.transform = 'translateX('+dx*.55+'px) scale(.98)';
        };
        function settle(event) {
            if (gesture?.id !== event.pointerId) return;
            const {x,moved} = gesture;
            gesture = null;
            const dx = event.clientX - x;
            if (moved) place(current - (event.type === 'pointerup' && Math.abs(dx)>48 ? Math.sign(dx) : 0));
        }
        window.addEventListener('pointerup',settle);
        stage.addEventListener('lostpointercapture',settle);
        place(0,false);
    }
    document.querySelectorAll('[data-album]').forEach(setupAlbum);
    document.querySelectorAll('[data-product-nav]').forEach(button => button.onclick = () => {
        const name = $('launcherShell').dataset.view;
        view(button.dataset.productNav);
        if (button.dataset.productNav === 'library') {
            $('librarySearch').value = '';
            $('libraryFilter').value = 'all';
            selectLibraryGame(name);
        }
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
    document.querySelectorAll('[data-coming-about]').forEach(button=>button.onclick=()=>$(button.dataset.comingAbout+'About').scrollIntoView({behavior:'smooth',block:'start'}));
    const wishlistKey = 'uptoyou:store:wishlist:v1';
    let wishlist = [];
    try { const saved = JSON.parse(localStorage.getItem(wishlistKey)||'[]'); if (Array.isArray(saved)) wishlist = saved.filter(id=>Object.hasOwn(comingTitles,id)); } catch {}
    function renderWishlist() {
        document.querySelectorAll('[data-wishlist]').forEach(button => {
            const selected = wishlist.includes(button.dataset.wishlist);
            button.lastElementChild.textContent = selected ? '已加入願望清單' : '加入願望清單';
            button.setAttribute('aria-pressed', String(selected));
        });
    }
    document.querySelectorAll('[data-wishlist]').forEach(button=>button.onclick=()=>{
        const id=button.dataset.wishlist, next=wishlist.includes(id)?wishlist.filter(value=>value!==id):[...wishlist,id];
        try {localStorage.setItem(wishlistKey,JSON.stringify(next));wishlist=next;renderWishlist();filterStore();reveal(button,'scale(.95)',240);} catch {toast('此裝置目前無法儲存願望清單，請稍後再試。');}
    });
    renderWishlist();
    filterStore();
    document.querySelectorAll('[data-gallery-expand]').forEach(button => button.onclick = () => {
        const id = button.dataset.galleryExpand, neon = id === 'neoncard';
        const frame = button.closest('.product-gallery').querySelector('.product-thumb.selected');
        $('productArtTitle').textContent = neon ? '霓虹牌宣傳插畫' : comingTitles[id]+'概念圖';
        $('productArtCaption').textContent = neon ? $('neoncardGalleryCaption').textContent+' / 宣傳插畫' : $(id+'GalleryCaption').textContent+' / 開發概念圖';
        const large = $('productArtLarge');
        if (id === 'fps') large.replaceChildren(frame.querySelector('img').cloneNode(true));
        else {
            const key = frame.dataset.galleryArt || frame.dataset.comingKey;
            large.innerHTML = MangaArt[key]().replace('xMidYMid slice','xMidYMid meet');
        }
        $('productArtDialog').showModal();
    });
    document.querySelectorAll('[data-library-game]').forEach(button => button.onclick = () => selectLibraryGame(button.dataset.libraryGame));
    $('libraryPersonalNote').oninput = () => {
        try { localStorage.setItem(libraryNoteKey, $('libraryPersonalNote').value); $('libraryNoteStatus').textContent = '已儲存在此裝置'; }
        catch { $('libraryNoteStatus').textContent = '無法儲存筆記，請先保留文字'; }
    };
    $('librarySearch').oninput = renderLibrary;
    $('libraryFilter').onchange = renderLibrary;
    $('libraryReset').onclick = () => { $('librarySearch').value=''; $('libraryFilter').value='all'; renderLibrary(); $('librarySearch').focus(); };
    const openLibraryStore = () => view(librarySelection);
    for (const id of ['libraryInfo','libraryNewsStore','libraryDevelopmentStore']) $(id).onclick = openLibraryStore;
    $('libraryAboutLink').onclick = () => {
        const id=librarySelection; view(id);
        (id === 'neoncard' ? document.querySelector('#neoncardView .product-about') : $(id+'About')).scrollIntoView({behavior:'smooth',block:'start'});
    };

    const panelButtons = [...document.querySelectorAll('[data-panel]')];
    const stories = $('libraryTimeline');
    function updateStoryPaging() {
        const row = $('libraryTimeline');
        $('storyPaging').hidden = row.hidden || $('libraryNews').hidden || row.scrollWidth <= row.clientWidth + 1;
        $('storyPrev').disabled = row.scrollLeft < 2;
        $('storyNext').disabled = row.scrollLeft >= row.scrollWidth - row.clientWidth - 2;
    }
    function scrollStories(direction) {
        const start = stories.children[0], next = stories.children[1];
        if (next) stories.scrollBy({left:direction * (next.offsetLeft - start.offsetLeft),behavior:'smooth'});
    }
    $('storyPrev').onclick = () => scrollStories(-1);
    $('storyNext').onclick = () => scrollStories(1);
    stories.addEventListener('scroll',updateStoryPaging,{passive:true});
    new ResizeObserver(updateStoryPaging).observe(stories);
    let panelIndex = 0;
    panelButtons.forEach((button, index) => button.onclick = () => {
        if (index === panelIndex) return;
        const direction = Math.sign(index - panelIndex);
        panelIndex = index;
        document.querySelector('.segment-slider').style.transform = 'translateX('+ index * 100 +'%)';
        panelButtons.forEach(item => {
            const selected = item === button;
            item.setAttribute('aria-pressed',String(selected));
            $(item.dataset.panel).hidden = !selected;
        });
        const panel = $(button.dataset.panel);
        animateOnce(panel, [{opacity:0,transform:'translateX('+direction*65+'px) scale(.98)'},{opacity:1,transform:'none'}], {duration:570,easing:spring});
        updateStoryPaging();
        panel.scrollIntoView({block:'nearest',behavior:'smooth'});
    });
    $('libraryCheck').onclick = () => $('checkButton').click();
    $('libraryFolder').onclick = () => $('folderButton').click();
    $('libraryVerify').onclick = () => $('verifyButton').click();
    $('libraryPrimary').onclick = () => { if (librarySelection === 'neoncard') $('primaryAction').click(); };
    renderLibrary();
    document.querySelectorAll('.back-library').forEach(button => button.onclick = () => view(productOrigin,true));
    document.querySelector('.brand').onclick = event => { event.preventDefault(); view('store'); };
    document.querySelectorAll('button[data-view]').forEach(button => button.addEventListener('click', () => view(button.dataset.view)));
    $('backToGame').onclick = () => view('neoncard');

    $('downloadSettings').onclick = () => {
        view('settings');
        $('locationRow').scrollIntoView({block:'nearest'});
        $('locationRow').animate([{backgroundColor:'#0b7aff00'},{backgroundColor:'#0b7aff22'},{backgroundColor:'#0b7aff00'}],{duration:1200});
    };
    $('studioInfo').ontoggle = () => {
        if (!$('studioInfo').open) return;
        reveal($('studioInfo').querySelector('p'));
        $('studioInfo').scrollIntoView({block:'nearest',behavior:'smooth'});
    };
    $('downloadStoreLink').onclick = () => view('store');
    $('downloadLibraryLink').onclick = () => view('library');
    $('gameMenu').addEventListener('focusout', event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== $('gameMenuButton')) closeMenu();
    });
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
        loginMessage('正在等待瀏覽器完成 Google 登入…');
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