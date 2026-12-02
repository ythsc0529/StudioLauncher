(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const bridge = window.DesktopBridge;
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
        if (current) view('library');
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
    const newer = (remote, local) => {
        const r = remote.split('.').map(Number), l = local.split('.').map(Number);
        for (let i = 0; i < 3; i++) if (r[i] !== l[i]) return r[i] > l[i];
        return false;
    };
    function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 5500); }
    async function action(callback) { try { return await callback(); } catch (error) { toast(error.message || '操作失敗，請再試一次。'); } }
    function render(next) {
        state = next;
        const game = state.games.find(g => g.id === 'neoncard');
        const progress = state.progress;
        const downloading = ['downloading', 'verifying'].includes(progress?.phase);
        const pending = progress?.phase === 'pending';
        const hasUpdate = game && state.installed && newer(game.version, state.installed.version);
        $('neoncardLibraryStatus').textContent = state.running ? '遊戲執行中' : downloading ? '下載中' : hasUpdate ? '有更新' : state.installed ? '已安裝' : game ? '可下載' : '更新站離線';
        $('gameVersion').textContent = state.installed ? 'v' + state.installed.version : game ? 'v' + game.version : '—';
        $('gameStatus').textContent = state.running ? '遊戲執行中' : downloading ? progress.phase === 'verifying' ? '正在驗證遊戲檔案' : '正在下載遊戲' : pending ? '關閉遊戲後套用更新' : hasUpdate ? '新版本已就緒' : state.installed ? '已安裝 · 準備對決' : game ? sizes(game.size) + ' · 尚未安裝' : '更新站尚未連接';
        const primary = $('primaryAction');
        primary.disabled = downloading || !game && !state.installed;
        const label = downloading ? progress.phase === 'verifying' ? '驗證中' : '下載中' : state.running ? '返回遊戲' : pending ? '啟動新版本' : hasUpdate ? '更新遊戲' : state.installed ? '啟動遊戲' : progress?.phase === 'paused' ? '繼續下載' : '下載遊戲';
        primary.replaceChildren(document.createTextNode(label));
        const sub = document.createElement('span');
        sub.textContent = state.running ? hasUpdate ? '可在下載管理中下載更新' : '對決正在進行' : state.installed && !hasUpdate ? '下一場，打成名場面。' : '安裝與更新都在這裡完成';
        primary.appendChild(sub);
        $('inlineProgress').hidden = !progress || ['ready'].includes(progress.phase);
        $('downloadBadge').hidden = !downloading && !pending;
        const percent = progress?.total ? Math.max(0, Math.min(100, progress.completed / progress.total * 100)) : 0;
        const phaseLabel = ({ downloading: '下載中', verifying: '驗證檔案中', paused: '已暫停', error: '下載中斷', pending: '等待套用', ready: '下載完成' })[progress?.phase] || '準備下載';
        for (const prefix of ['inline', 'summary']) {
            $(prefix + 'Progress').dataset.phase = progress?.phase || 'idle';
            $(prefix + 'Bar').value = percent;
            $(prefix + 'Bar').setAttribute('aria-valuetext', phaseLabel + '，' + Math.floor(percent) + '%');
            $(prefix + 'State').textContent = phaseLabel;
            $(prefix + 'Percent').firstChild.textContent = Math.floor(percent);
            $(prefix + 'Text').textContent = progress?.phase === 'error' ? progress.error || '請重試下載' : sizes(progress?.completed || 0) + ' / ' + sizes(progress?.total || 0);
            $(prefix + 'Speed').textContent = progress?.phase === 'downloading' ? sizes(progress.speed || 0) + '/s' : ({ paused: '可繼續下載', verifying: '確認檔案完整', pending: '關閉遊戲後套用', ready: '準備就緒' })[progress?.phase] || '';
        }
        $('pauseButton').hidden = progress?.phase !== 'downloading';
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
        $('downloadDescription').textContent = progress ? `霓虹牌 ${progress.version}` : '目前沒有進行中的下載。';
        $('summaryProgress').hidden = !progress;
        $('downloadActions').replaceChildren();
        if (game && (!downloading && (hasUpdate || !state.installed || progress?.phase === 'paused' || progress?.phase === 'error'))) {
            const button = document.createElement('button'); button.className = 'secondary-action'; button.textContent = state.running ? '下載更新，關閉遊戲後安裝' : '繼續下載／安裝'; button.onclick = () => action(() => bridge.install('neoncard')); $('downloadActions').append(button);
        }
        if (progress?.phase === 'downloading') { const pause = document.createElement('button'); pause.textContent = '暫停下載'; pause.className = 'secondary-action'; pause.onclick = () => action(() => bridge.pause()); $('downloadActions').append(pause); }
        const update = state.launcherUpdate;
        window.LauncherUpdateGate.render(update, { running: state.running, downloading: downloading || !!state.progress && state.progress.phase === 'verifying' });
        $('launcherUpdateStatus').textContent = ({ idle: '每次開啟啟動器都會檢查版本。', development: '本機開發版不安裝啟動器更新。', installing: '正在安裝新版啟動器…', checking: '正在檢查啟動器更新…', current: '啟動器已是最新版本。', downloaded: '新版已下載完成，可重新啟動安裝。', downloading: `正在下載新版 ${update.version || ''} · ${Math.floor(update.percent || 0)}%`, error: update.message })[update.phase] || '遊戲更新與啟動器更新分開管理。';
        $('launcherUpdateButton').textContent = update.phase === 'downloaded' ? '重新啟動並更新' : '檢查啟動器更新';
        $('launcherUpdateButton').disabled = ['checking','downloading','installing'].includes(update.phase) || update.phase === 'downloaded' && (state.running || downloading);
    }
    function view(name) {
        for (const key of ['library', 'neoncard', 'rpg', 'fps', 'downloads', 'settings']) $(key + 'View').hidden = key !== name;
        const section = ['neoncard', 'rpg', 'fps'].includes(name) ? 'library' : name;
        document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('selected', button.dataset.view === section));
        $('pageTitle').textContent = { library: '遊戲庫', neoncard: '霓虹牌', rpg: '無盡RPG', fps: '槍林彈嶼', downloads: '下載管理', settings: '設定' }[name];
        if (name === 'library') { const count = document.createElement('span'); count.className = 'count'; count.textContent = String(document.querySelectorAll('.library-entry').length).padStart(2, '0'); $('pageTitle').append(count); }
        $('gameMenu').hidden = true;
        $('gameMenuButton').setAttribute('aria-expanded', 'false');
        window.scrollTo(0, 0);
        $('pageTitle').focus({ preventScroll: true });
    }
    $('heroArt').insertAdjacentHTML('afterbegin', MangaArt.cover());
    $('welcomeArt').insertAdjacentHTML('afterbegin', MangaArt.standoff());
    $('neoncardCover').insertAdjacentHTML('afterbegin', MangaArt.cover());
    $('rpgCover').insertAdjacentHTML('afterbegin', MangaArt.rpg());
    $('rpgHero').insertAdjacentHTML('afterbegin', MangaArt.rpg());
    $('openNeoncard').onclick = () => view('neoncard');
    $('openRpg').onclick = () => view('rpg');
    $('openFps').onclick = () => view('fps');
    document.querySelectorAll('.back-library').forEach(button => button.onclick = () => view('library'));
    document.querySelector('.brand').onclick = event => { event.preventDefault(); view('library'); };
    document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => view(button.dataset.view)));
    $('backToGame').onclick = () => view('neoncard');
    $('gameMenuButton').onclick = () => { $('gameMenu').hidden = !$('gameMenu').hidden; $('gameMenuButton').setAttribute('aria-expanded', String(!$('gameMenu').hidden)); };
    $('primaryAction').onclick = () => action(async () => {
        if (!state) return;
        const game = state.games.find(item => item.id === 'neoncard');
        if (state.running || state.installed && (!game || !newer(game.version, state.installed.version) || state.progress?.phase === 'pending')) return bridge.launch('neoncard');
        const next = await bridge.install('neoncard'); if (next) render(next);
    });
    $('checkButton').onclick = () => action(async () => { render(await bridge.checkUpdates()); if (state.catalogError) toast(state.catalogError); });
    $('pauseButton').onclick = () => action(() => bridge.pause());
    $('chooseLibrary').onclick = () => action(async () => render(await bridge.chooseLibrary()));
    $('verifyButton').onclick = () => action(async () => { const result = await bridge.verify('neoncard'); toast(result.damaged ? `發現 ${result.damaged} 個檔案需要修復，已開始下載。` : '遊戲檔案完整，準備好開戰。'); });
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
