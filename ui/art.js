/* Original vector artwork: one duel, composed into distinct comic shots. */
(() => {
    'use strict';
    let serial = 0;
    function svg(content, view = '0 0 800 480', label = '') {
        const id = 'ink' + serial++;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid slice"><defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#171717" opacity=".23"/></pattern></defs><g stroke="#171717" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${content.replaceAll('HALFTONE', `url(#${id})`)}</g></svg>`;
    }
    function card(x, y, angle = 0, scale = 1, fill = '#f3c644') {
        return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"><rect x="-49" y="-72" width="98" height="144" rx="3" fill="${fill}"/><rect x="-38" y="-60" width="76" height="120" rx="1" fill="none" stroke-width="2"/><path d="M0-43 27 0 0 43-27 0Z" fill="#171717"/><path d="M-7 21 12-15 2-4 12-23-10 4 0 0Z" fill="${fill}" stroke="none"/><path d="M-31-48h9m44 96h9" stroke-width="3"/></g>`;
    }
    function hand(x, y, angle = 0, scale = 1, color = '#fffdf7') {
        return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"><path d="M-160 45-75 32-35-8Q-22-18-8-13L52-4Q69 0 65 12T45 24L4 20 38 36 88 39Q105 41 101 54T82 66L34 65 76 76Q92 80 87 92T65 102L21 88 51 108Q64 117 56 127T33 131L-8 108-49 104-86 83-160 98Z" fill="${color}"/><path d="M-75 32-63 64-86 83M4 20-15 39M38 36 8 49M34 65 2 72M21 88-2 87" fill="none" stroke-width="3"/><path d="M-160 37-95 25-79 91-160 110" fill="#526e61"/><path d="M-110 29-94 96" stroke="#fffdf7" stroke-width="3"/></g>`;
    }
    function rival(x, y, flip = 1) {
        return `<g transform="translate(${x} ${y}) scale(${flip} 1)"><path d="M-102 174-87 57-37 28 37 28 94 65 118 177Z" fill="#272b2a"/><path d="M-39 31-7 111 37 31 16 20-19 20Z" fill="#fffdf7"/><path d="M-69 47-46 93-25 82-7 140M67 50 45 95 27 82" fill="none" stroke="#81877c" stroke-width="3"/><path d="M-32-58-45-16-30 17 0 35 34 16 43-23 26-64Z" fill="#fffdf7"/><path d="M-45-16-53-53-28-86-10-70 12-90 29-67 43-65 52-35 39-2 25-36-12-27-27-3Z" fill="#171717"/><path d="M-30-1-11 1M11 0 30-5M-7 20 11 17" stroke-width="3"/><path d="M-39-13 38-20 34-3-36 3Z" fill="#171717" stroke="none"/><path d="M-27-3-15-2M16-5 28-7" stroke="#fffdf7" stroke-width="2"/></g>`;
    }
    function table() {
        return `<path d="M0 280 400 176 800 280 800 480 0 480Z" fill="#87978a"/><path d="M0 280 400 176 800 280M400 176V480" fill="none" stroke-width="3"/><path d="M25 335 399 216 776 338M49 443 399 270 749 445" fill="none" stroke="#536b5f" stroke-width="2"/>`;
    }
    function standoff() {
        return svg(`<path d="M0 0H800V480H0Z" fill="#e3e5db"/><path d="M0 0H800V250H0Z" fill="HALFTONE"/><path d="M345 0H455L490 172H310Z" fill="#fffdf7" stroke="none"/><path d="M371 0 350 54H450L429 0" fill="#171717"/>${rival(150, 116)}${rival(650, 116, -1)}${table()}${card(400, 282, -7, .47)}${hand(190, 273, -8, .65)}${hand(619, 284, 168, .65)}<path d="M386 348H430M390 357H434" stroke-width="3"/>`, '0 0 800 480', '牌桌兩側的對手靜靜對峙，桌燈照亮中央牌堆');
    }
    function pressure() {
        return svg(`<path d="M0 0H800V480H0Z" fill="#dbdfd3"/><path d="M0 0H800V480H0Z" fill="HALFTONE"/>${card(421, 328, 81, 1.5)}<path d="M305 393 523 354 545 371 321 414Z" fill="#171717"/>${hand(290, 160, 18, 2.05)}<path d="M591 122 616 105M605 143 638 138M603 166 627 179" fill="none" stroke-width="4"/>`, '0 30 800 400', '指尖壓住牌堆，手腕蓄勢的近距離特寫');
    }
    function grip() {
        return svg(`<path d="M0 0H800V480H0Z" fill="#171717"/><path d="M0 480 800 0M150 480 800 100M0 355 650 0" stroke="#57665b" stroke-width="3"/>${card(390, 183, -25, 1.15, '#fffdf7')}${card(478, 174, 0, 1.15)}${card(566, 198, 22, 1.15, '#fffdf7')}${hand(600, 354, 172, 1.7)}<path d="M291 83 305 57M316 94 344 80" stroke="#fffdf7" stroke-width="3"/>`, '0 30 800 400', '另一側的手握緊三張卡牌，準備迎戰');
    }
    function draw() {
        let lines = '';
        for (let i = 0; i < 22; i++) lines += `<path d="M${-80 + i * 44} 540 ${180 + i * 44} -40" stroke-width="${i % 3 ? 2 : 6}"/>`;
        return svg(`<path d="M0 0H800V480H0Z" fill="#fffdf7"/>${lines}<path d="M0 480 800 0 800 175 240 480Z" fill="#f3c644" stroke="none"/><path d="M0 480 750 0" stroke-width="15"/>${card(516, 176, 31, 1.18)}${hand(278, 272, -28, 1.65)}<path d="M421 191 489 176 483 190 434 210Z" fill="#fffdf7" stroke-width="3"/>`, '0 0 800 480', '手臂沿斜線猛然抽牌，卡牌突破速度線');
    }
    function impact() {
        let rays = '';
        for (let i = 0; i < 26; i++) { const angle = i * Math.PI / 13; const x = 432 + Math.cos(angle) * 650, y = 325 + Math.sin(angle) * 450; rays += `<path d="M${x} ${y} ${432 + Math.cos(angle) * 160} ${325 + Math.sin(angle) * 95}" stroke-width="${i % 4 === 0 ? 10 : 3}"/>`; }
        return svg(`<path d="M0 0H800V480H0Z" fill="#ee533c"/>${rays}<path d="M56 480 431 116 766 480Z" fill="#f3c644"/><path d="M0 362 800 362V480H0Z" fill="#b0b29d"/><path d="m215 375 67-12-13 27 94-21m131 10 47 19-3-21 90 22" fill="none"/>${card(445, 245, -10, 1.65)}${hand(337, 199, 3, 1.45)}<path d="m320 356-38-29 58 6-6-40 45 42 35-18-10 41 64 24-68 7-7 33-37-33-49 12Z" fill="#fffdf7"/>`, '0 0 800 480', '卡牌重重落在桌面，衝擊擴散並撞開漫畫框線');
    }
    function cover() {
        return svg(`<path d="M0 0H800V640H0Z" fill="#e0e4d8"/><path d="M0 0H800V640H0Z" fill="HALFTONE"/>${rival(157, 130)}${rival(656, 130, -1)}<path d="M0 270 400 180 800 270V360H0Z" fill="#8e9d8d"/>${hand(177, 263, -10, .8)}${card(420, 271, -8, .55)}${hand(643, 279, 170, .8)}<path d="M-5 370 805 258V274L-5 386Z" fill="#171717" stroke="none"/><path d="M0 390 800 276V640H0Z" fill="#fffdf7"/><path d="M0 390 800 276 800 640 0 640Z" fill="HALFTONE"/><path d="M360 640 800 278V640Z" fill="#ee533c"/><path d="M442 640 800 360M500 640 800 413M587 640 800 476" stroke-width="3"/>${card(574, 451, 27, 1.48)}${card(697, 380, 42, .66, '#fffdf7')}<path d="M430 363 491 330M431 390 475 371M716 562 760 589" stroke-width="6"/>`, '0 0 800 640', '漫畫跨格封面：牌桌對峙與飛出的黃色卡牌');
    }
    function rpg() {
        return svg(`<path d="M0 0H800V640H0Z" fill="#c6d0cf"/><path d="M0 0H800V640H0Z" fill="HALFTONE"/><circle cx="620" cy="153" r="83" fill="#fffdf7" stroke="none"/><path d="M0 349 152 181 286 338 409 126 604 341 750 227 800 285V640H0Z" fill="#94a5a0"/><path d="M340 353 361 192 387 192 387 156 408 156 408 192 435 192 451 353Z" fill="#323f3c"/><path d="M350 335H458L449 371H340Z" fill="#171717"/><path d="M385 296V247Q401 219 417 247V296Z" fill="#efb82d"/><path d="M0 475 202 360 326 448 509 341 800 416V640H0Z" fill="#526e61"/><path d="M800 640 503 367 429 387 588 640Z" fill="#e2dfce"/><path d="M0 509 245 458 367 531 800 494V640H0Z" fill="#303f39"/><path d="M117 443 146 385 182 385 209 476 166 504 111 477Z" fill="#fffdf7"/><path d="M123 380 126 357 160 338 185 361 182 387 153 399Z" fill="#171717"/><path d="M142 394 120 448 90 493 167 483 200 510 187 416 173 394Z" fill="#ee533c"/><path d="M187 427 218 449 226 495M147 482 130 531M173 487 183 531" fill="none" stroke-width="9"/><path d="M218 400V508M200 453H237M218 394 208 412 218 452 228 412Z" fill="#fffdf7"/><path d="M472 50 439 92M491 76 474 100M677 318 706 334" stroke="#fffdf7" stroke-width="4"/>`, '0 0 800 640', '無盡RPG開發中概念封面：披風冒險者、遠方高塔與重疊山巒');
    }
    window.MangaArt = { standoff, pressure, grip, draw, impact, cover, rpg };
})();
