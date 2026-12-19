(() => {
    'use strict';
    class DownloadHistory {
        constructor(limit = 50) { this.limit = limit; this.samples = []; this.key = null; this.lastTick = -Infinity; }
        record(progress, tick = performance.now(), time = Date.now()) {
            const key = progress ? progress.id + ':' + progress.version : null;
            const last = this.samples.at(-1);
            if (key !== this.key || last && progress?.completed < last.completed) {
                this.samples = []; this.lastTick = -Infinity; this.key = key;
            }
            if (progress?.phase !== 'downloading') return;
            const speed = Number.isFinite(progress.speed) ? Math.max(0, progress.speed) : 0;
            const previous = this.samples.at(-1);
            if (previous && (tick - this.lastTick < 250 || previous.completed === progress.completed && previous.speed === speed)) return;
            this.samples.push({ speed, time, completed: progress.completed });
            this.samples = this.samples.slice(-this.limit); this.lastTick = tick;
        }
        get peak() { return Math.max(0, ...this.samples.map(sample => sample.speed)); }
        x(index) { return (this.limit - this.samples.length + index + .5) / this.limit * 900; }
        y(index) { return 148 - this.samples[index].speed / Math.max(1, this.peak) * 124; }
        indexAt(ratio) {
            if (!this.samples.length || ratio < 0 || ratio > 1) return -1;
            return Math.min(this.limit - 1, Math.floor(ratio * this.limit)) - (this.limit - this.samples.length);
        }
        get bars() {
            return this.samples.map((sample, index) => {
                const x = this.x(index), y = this.y(index), half = 900 / this.limit * .34;
                return 'M' + (x-half).toFixed(2) + ' 150V' + y.toFixed(2) + 'H' + (x+half).toFixed(2) + 'V150Z';
            }).join(' ');
        }
    }
    if (typeof module === 'object' && module.exports) module.exports = DownloadHistory;
    else window.DownloadHistory = DownloadHistory;
})();
