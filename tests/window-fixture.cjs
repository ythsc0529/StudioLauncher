'use strict';
const screen = { getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }) };
function addWindowGeometry(Window) {
    Object.assign(Window.prototype, {
        getBounds() { const [width,height]=this.getSize(); return { x: this.position?.[0] || 0, y: this.position?.[1] || 0, width, height }; },
        getSize() { const s = this.contentSize || [1280, 720]; return [s[0] + 16, s[1] + 39]; },
        getContentSize() { return this.contentSize || [1280, 720]; },
        setContentSize(width, height) { this.contentSize = [width, height]; },
        setMinimumSize(width, height) { this.minimumSize = [width, height]; },
        setBounds(value) { this.bounds = value; this.contentSize = [value.width - 16, value.height - 39]; },
        setPosition(x, y) { this.position = [x, y]; }
    });
}
module.exports = { screen, addWindowGeometry };
