'use strict';
// Design baseline: 1920×1080 (120 units of 16×9). Fit the page to the
// display work area in DIP; native borders, title bar and taskbar are additional.
function launcherContentSize(workArea, frame = { width: 0, height: 0 }, preferredUnits = 120, scaleFactor = 1) {
    // Choose dimensions that also land on whole physical pixels at fractional DPI.
    let step = 1;
    while (step < 16 && (Math.abs(16 * step * scaleFactor - Math.round(16 * step * scaleFactor)) > 1e-6 ||
        Math.abs(9 * step * scaleFactor - Math.round(9 * step * scaleFactor)) > 1e-6)) step++;
    const limit = Math.max(1, Math.min(preferredUnits,
        Math.floor((workArea.width - frame.width - 32) / 16),
        Math.floor((workArea.height - frame.height - 32) / 9)));
    const units = Math.max(1, Math.floor(limit / step) * step);
    return { width: units * 16, height: units * 9 };
}
function configureLauncherWindow(window, screen) {
    const display = screen.getDisplayMatching(window.getBounds());
    const { workArea } = display;
    const [width, height] = window.getSize();
    const [contentWidth, contentHeight] = window.getContentSize();
    const frame = { width: width - contentWidth, height: height - contentHeight };
    const size = launcherContentSize(workArea, frame, 120, display.scaleFactor);
    const minimum = launcherContentSize(workArea, frame, 60, display.scaleFactor);
    window.setMinimumSize(minimum.width + frame.width, minimum.height + frame.height);
    window.setContentSize(size.width, size.height);
    // On Windows setAspectRatio constrains the outer frame, distorting the page.
    // Apply the ratio to content dimensions and preserve the opposite dragged edge.
    window.on('will-resize', (event, next, details) => {
        event.preventDefault();
        const current = window.getBounds();
        const [cw, ch] = window.getContentSize();
        const chrome = { width: current.width - cw, height: current.height - ch };
        const display = screen.getDisplayMatching(next);
        const area = display.workArea;
        const edge = details.edge;
        const vertical = edge === 'top' || edge === 'bottom';
        const proposed = Math.round(vertical ? (next.height - chrome.height) / 9 : (next.width - chrome.width) / 16);
        const min = launcherContentSize(area, chrome, 60, display.scaleFactor);
        const size = launcherContentSize(area, chrome, Math.max(min.width / 16, proposed), display.scaleFactor);
        const width = size.width + chrome.width, height = size.height + chrome.height;
        window.setBounds({ x: edge.includes('left') ? current.x + current.width - width : current.x,
            y: edge.includes('top') ? current.y + current.height - height : current.y, width, height });
        window.setContentSize(size.width, size.height);
    });
    // Center within the same display's usable area, including non-primary monitors.
    const [outerWidth, outerHeight] = window.getSize();
    window.setPosition(Math.round(workArea.x + (workArea.width - outerWidth) / 2),
        Math.round(workArea.y + (workArea.height - outerHeight) / 2));
    // Moving a native window can round its client rectangle at fractional DPI.
    window.setContentSize(size.width, size.height);
}
module.exports = { launcherContentSize, configureLauncherWindow };
