(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const dialog = $('launcherUpdateDialog');
    let update = { phase: 'checking', blocking: true }, busy = false, activity = {};
    dialog.addEventListener('cancel', event => event.preventDefault());
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && update.blocking) { event.preventDefault(); event.stopPropagation(); }
    }, true);
    dialog.addEventListener('close', () => { if (update.blocking && !dialog.open) dialog.showModal(); });
    function render(next, nextActivity) {
        update = next;
        if (nextActivity) activity = nextActivity;
        const phase = update.phase;
        const blocked = !!update.blocking;
        $('launcherUpdateTitle').textContent = ({ checking: '先確認版本，再開戰。', downloading: '新版登場，正在更新。', downloaded: '更新就緒，重新出發。', installing: '正在安裝新版。', error: '更新還差最後一步。' })[phase] || '啟動器版本檢查';
        $('launcherUpdateMessage').textContent = ({ checking: '每次開啟都會自動檢查啟動器版本，請稍候。', downloading: '發現新版啟動器，已開始下載。更新完成前，暫時無法進入遊戲。', downloaded: activity.running ? '請先關閉目前執行中的遊戲，再安裝新版啟動器。' : activity.downloading ? '正在暫停遊戲下載，完成後即可安裝更新。' : '新版已下載並驗證完成。按下按鈕後，啟動器會關閉、安裝更新並重新開啟。', installing: '即將關閉啟動器並安裝更新，完成後會自動重新開啟。', error: update.message })[phase] || '';
        $('launcherUpdateVersion').textContent = update.version ? '新版 v' + update.version : '啟動器更新';
        $('launcherUpdateProgress').hidden = !['downloading', 'downloaded', 'installing'].includes(phase);
        $('launcherUpdateProgress').value = update.percent || 0;
        $('launcherUpdatePercent').textContent = phase === 'downloading' ? Math.floor(update.percent || 0) + '%' : '';
        $('launcherUpdateRetry').hidden = phase !== 'error';
        $('launcherUpdateRetry').disabled = busy;
        $('launcherUpdateInstall').hidden = phase !== 'downloaded';
        $('launcherUpdateInstall').disabled = busy || !!activity.running || !!activity.downloading;
        if (blocked && !dialog.open) {
            if ($('loginDialog').open) $('loginDialog').close();
            dialog.showModal();
        } else if (!blocked && dialog.open) dialog.close();
    }
    async function act(install) {
        if (busy) return;
        busy = true;
        $('launcherUpdateRetry').disabled = true;
        $('launcherUpdateInstall').disabled = true;
        try {
            const next = await (install ? window.DesktopBridge.installLauncherUpdate() : window.DesktopBridge.updateLauncher());
            if (next) render(next);
        } catch (error) { render({ ...update, phase: 'error', blocking: true, message: error.message || '更新未完成，請重試。' }); }
        finally { busy = false; render(update); }
    }
    $('launcherUpdateRetry').onclick = () => act(false);
    $('launcherUpdateInstall').onclick = () => act(true);
    window.LauncherUpdateGate = { render };
    render(update);
})();
