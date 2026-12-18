'use strict';
const test = require('node:test');
const { EventEmitter } = require('node:events');
const assert = require('node:assert/strict');
const { launcherContentSize, configureLauncherWindow } = require('../lib/window-layout.cjs');
const { addWindowGeometry } = require('./window-fixture.cjs');
test('16:9 content fits laptop, high-DPI and small work areas including native chrome', () => {
    for (const area of [{width:1920,height:1040},{width:1366,height:728},{width:1280,height:680},{width:1024,height:720},{width:800,height:560}]) {
        const frame = {width:16,height:39};
        const size = launcherContentSize(area, frame);
        assert.equal(size.width * 9, size.height * 16);
        assert.ok(size.width + frame.width + 32 <= area.width);
        assert.ok(size.height + frame.height + 32 <= area.height);
        assert.ok(size.width <= 1920);
    }
    assert.deepEqual(launcherContentSize({width:1920,height:1040},{width:16,height:39}), {width:1712,height:963});
    assert.deepEqual(launcherContentSize({width:2560,height:1400},{width:16,height:39}), {width:1920,height:1080});
});
test('native setup uses the actual frame and centers on the selected monitor', () => {
    class Window extends EventEmitter {} addWindowGeometry(Window);
    const window = new Window();
    const area = {x:-1366,y:80,width:1366,height:728};
    configureLauncherWindow(window, {getDisplayMatching: () => ({workArea:area})});
    assert.deepEqual(window.contentSize, [1168,657]);
    assert.equal(window.listenerCount('will-resize'), 1);
    const [w,h] = window.getSize();
    assert.ok(window.position[0] >= area.x && window.position[0]+w <= area.x+area.width);
    assert.ok(window.position[1] >= area.y && window.position[1]+h <= area.y+area.height);
    assert.ok(window.minimumSize[0] <= w && window.minimumSize[1] <= h);
});

test('manual resizing constrains content and anchors the opposite corner', () => {
    class Window extends EventEmitter {} addWindowGeometry(Window);
    const window = new Window(); const area={x:0,y:0,width:1920,height:1040};
    configureLauncherWindow(window,{getDisplayMatching:()=>({workArea:area})});
    const before = window.getBounds();
    let prevented = false;
    window.emit('will-resize',{preventDefault(){prevented=true;}},{x:0,y:0,width:1600,height:900},{edge:'top-left'});
    assert.equal(prevented,true);
    assert.equal(window.contentSize[0]*9,window.contentSize[1]*16);
    assert.equal(window.bounds.x + window.bounds.width,before.x + before.width);
    assert.equal(window.bounds.y + window.bounds.height,before.y + before.height);
});

test('fractional Windows display scaling keeps both dimensions on physical pixels', () => {
    for (const scale of [1,1.25,1.5,1.75,2]) {
        const size=launcherContentSize({width:1536,height:840},{width:16,height:39},120,scale);
        assert.equal(size.width*9,size.height*16);
        assert.equal(Number.isInteger(size.width*scale),true);
        assert.equal(Number.isInteger(size.height*scale),true);
        assert.ok(size.height+39+32<=840);
    }
});
