const AuthManager = (() => {
    let auth;
    function init() {
        if (auth) return;
        if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
        auth = firebase.auth();
    }
    function onAuthChanged(callback, onError) { init(); return auth.onAuthStateChanged(callback, onError); }
    function getCurrentUser() { init(); return auth.currentUser; }
    async function signInWithGoogle() {
        init();
        if (window.DesktopBridge?.isDesktop) {
            const result = await window.DesktopBridge.signInWithGoogle();
            if (!result?.idToken) throw new Error('桌面登入尚未完成，請重新登入。');
            return auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(result.idToken));
        }
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        return auth.signInWithPopup(provider);
    }
    async function signOut() { init(); await auth.signOut(); }
    return { init, onAuthChanged, getCurrentUser, signInWithGoogle, signOut };
})();
window.AuthManager = AuthManager;
