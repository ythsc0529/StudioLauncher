(() => {
    'use strict';
    const parameters = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname);
    const status = document.getElementById('status');
    const login = document.getElementById('login');
    const cancel = document.getElementById('cancel');
    let callback;
    try {
        callback = new URL(parameters.get('callback'));
        if (callback.protocol !== 'http:' || callback.hostname !== '127.0.0.1' || !callback.port || callback.pathname !== '/complete' || callback.search || callback.hash || callback.username || callback.password || !/^[a-zA-Z0-9_-]{43}$/.test(parameters.get('state'))) throw new Error();
    } catch {
        status.textContent = '請從 Windows 啟動器按下登入，以建立有效的登入連線。';
        login.disabled = true; cancel.hidden = true; return;
    }
    async function send(data) {
        const response = await fetch(callback.href, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: parameters.get('state'), ...data }), signal: AbortSignal.timeout(15000), credentials: 'omit', redirect: 'error' });
        if (!response.ok) throw new Error('啟動器未接受登入，請回啟動器重新嘗試。');
    }
    login.addEventListener('click', async () => {
        login.disabled = true;
        status.textContent = '正在等待 Google 帳號驗證…';
        try {
            const result = await AuthManager.signInWithGoogle();
            // Firebase compat signInWithPopup returns its OAuth credential directly.
            const credential = result?.credential;
            // Log shape only, never OAuth tokens or user identifiers.
            console.info('[StudioLauncher login 20261201-compat2]', { hasCredential: Boolean(credential), hasGoogleIdToken: Boolean(credential?.idToken), hasGoogleAccessToken: Boolean(credential?.accessToken) });
            if (!credential?.idToken) throw new Error('未取得登入憑證，請重新選擇帳號。');
            await send({ idToken: credential.idToken });
            status.textContent = '帳號驗證完成！請回到隨便你工作室啟動器，可以關閉此分頁。';
            login.hidden = true; cancel.hidden = true;
        } catch (error) {
            status.textContent = error.message || '登入未完成，請再試一次。';
            login.disabled = false;
        }
    });
    cancel.addEventListener('click', async () => {
        try { await send({ cancelled: true }); } catch {}
        status.textContent = '已取消登入，請回到啟動器。';
        login.disabled = true; cancel.hidden = true;
    });
})();
