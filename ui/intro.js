(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const animations = [];
    let timers = [], completed = false, context = null, contextError = null, generation = 0;
    let audio;
    for (const name of ['standoff', 'pressure', 'grip', 'draw', 'impact']) $(name).querySelector('.art').innerHTML = MangaArt[name]();
    function animate(element, frames, options) {
        if (element.matches('.panel,.impact,.title-reveal')) element.style.visibility = 'visible';
        if (!element.animate) return;
        const animation = element.animate(frames, { fill: 'both', easing: 'cubic-bezier(.18,.8,.2,1)', ...options });
        animations.push(animation); return animation;
    }
    function cue(delay, fn) { timers.push(setTimeout(fn, delay)); }
    function sound(kind) {
        try {
            audio ||= new (window.AudioContext || window.webkitAudioContext)();
            if (audio.state === 'suspended') { void audio.resume(); return; }
            const now = audio.currentTime;
            const gain = audio.createGain(); gain.connect(audio.destination);
            gain.gain.setValueAtTime(kind === 'impact' ? .22 : .07, now);
            gain.gain.exponentialRampToValueAtTime(.001, now + (kind === 'impact' ? .7 : .2));
            const oscillator = audio.createOscillator(); oscillator.type = kind === 'draw' ? 'sawtooth' : 'triangle';
            oscillator.frequency.setValueAtTime(kind === 'impact' ? 125 : kind === 'draw' ? 740 : 185, now);
            oscillator.frequency.exponentialRampToValueAtTime(kind === 'impact' ? 38 : 100, now + .19);
            oscillator.connect(gain); oscillator.start(); oscillator.stop(now + .75);
        } catch {}
    }
    async function finish() {
        completed = true;
        const bridge = window.DesktopBridge;
        if (window.STUDIO_PREVIEW) { $('introStatus').textContent = '本機試映完成 · 可重播／暫停檢查分鏡'; return; }
        if (!bridge) { $('introStatus').textContent = '請從 Windows 啟動器開啟霓虹牌'; return; }
        if (!context && !contextError) { $('introStatus').textContent = '漫畫序章已就緒 · 正在準備遊戲'; return; }
        if (contextError) { $('introErrorMessage').textContent = contextError; $('introError').hidden = false; return; }
        $('introStatus').textContent = '正在進入霓虹牌…';
        animate(document.querySelector('.title-card'), [{ transform: 'rotate(-5deg) scale(1)', opacity: 1 }, { transform: 'rotate(-5deg) scale(2.6)', opacity: 0 }], { duration: 450 });
        cue(420, () => location.replace(context.entry));
    }
    function play() {
        generation++;
        for (const timer of timers) clearTimeout(timer); timers = [];
        for (const animation of animations) animation.cancel(); animations.length = 0;
        completed = false; $('introError').hidden = true;
        document.querySelectorAll('.panel,.impact,.title-reveal,.fracture').forEach(element => element.style.visibility = 'hidden');
        $('introStatus').textContent = '對決序章 / 正在啟動霓虹牌';
        cue(100, () => {
            animate($('standoff'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 430 });
            animate($('standoff').querySelector('.art'), [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }], { duration: 1900, easing: 'linear' });
        });
        cue(1350, () => { sound('pressure'); animate($('pressure'), [{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 180 }); });
        cue(1900, () => { sound('pressure'); animate($('grip'), [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 170 }); });
        cue(2800, () => {
            sound('draw');
            animate($('draw'), [{ transform: 'translate(-80px,50px) rotate(-7deg)', opacity: 0 }, { transform: 'translate(0,0) rotate(-7deg)', opacity: 1 }], { duration: 180 });
            animate($('draw').querySelector('.art'), [{ transform: 'translate(-50px,28px) scale(1.1)' }, { transform: 'translate(20px,-12px) scale(1.1)' }], { duration: 600, easing: 'cubic-bezier(.1,.9,.2,1)' });
        });
        cue(4100, () => {
            sound('impact');
            $('draw').style.visibility = 'hidden';
            animate($('impact'), [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 100 });
            animate($('intro'), [{ transform: 'translate(0)' }, { transform: 'translate(-7px,5px)' }, { transform: 'translate(6px,-4px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(0)' }], { duration: 260, easing: 'linear' });
            document.querySelector('.fracture').style.visibility = 'visible';
            document.querySelectorAll('.fracture span').forEach((element, index) => animate(element, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${index % 2 ? 120 : -120}%,${index < 2 ? -100 : 100}%) rotate(${index % 2 ? 22 : -22}deg)`, opacity: 0 }], { duration: 500 }));
        });
        cue(5400, () => {
            sound('impact');
            animate(document.querySelector('.title-reveal'), [{ clipPath: 'inset(47% 0 47% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 260 });
            animate(document.querySelector('.title-card'), [{ transform: 'rotate(-9deg) scale(.7)', opacity: 0 }, { transform: 'rotate(-5deg) scale(1)', opacity: 1 }], { duration: 330 });
        });
        cue(7600, finish);
    }
    // Exposed only to the local preview; production has no playback controls.
    if (window.STUDIO_PREVIEW) window.IntroPreview = { play, pause() { for (const animation of animations) animation.pause(); }, seek(time) {
        play(); const current = generation;
        cue(time + 20, () => { if (generation !== current) return; for (const timer of timers) clearTimeout(timer); for (const animation of animations) animation.pause(); $('introStatus').textContent = `分鏡檢查 / ${(time / 1000).toFixed(1)} 秒`; });
    } };
    $('returnLauncher').onclick = () => window.DesktopBridge?.showLauncher();
    $('retryIntro').onclick = play;
    if (!window.STUDIO_PREVIEW && window.DesktopBridge) window.DesktopBridge.getLaunchContext().then(value => { context = value; if (completed) void finish(); }).catch(error => { contextError = error.message; if (completed) void finish(); });
    play();
})();
