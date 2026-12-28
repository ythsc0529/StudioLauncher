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
    function storeCover() {
        return svg(`<path d="M0 0H900V420H0Z" fill="#e0e4d8"/><path d="M0 0H900V420H0Z" fill="HALFTONE"/>
        <g transform="translate(15 12) scale(.85)">${rival(145, 110)}${rival(535, 110, -1)}</g>
        <path d="M0 265 305 168 620 265V420H0Z" fill="#8e9d8d"/><path d="M0 265 305 168 620 265M305 168V420" fill="none" stroke-width="3"/>
        ${card(305, 267, -8, .53)}${hand(140, 285, -10, .74)}${hand(490, 292, 170, .74)}
        <path d="M653-5 532 425H905V-5Z" fill="#ee533c"/><path d="M663-5 542 425" stroke="#171717" stroke-width="11"/>
        <path d="M680 27 822 0M645 363 895 277M704 420 900 347" fill="none" stroke-width="3"/>
        ${card(744, 223, 19, 1.25)}${card(846, 103, 33, .53, '#fffdf7')}
        <path d="M622 143 664 124M604 168 641 155M800 340 838 359" fill="none" stroke-width="5"/>`, '0 0 900 420', '霓虹牌商店橫幅：雙方在牌桌前對峙，右側卡牌跨越朱紅漫畫分格');
    }
    function promoClash() {
        return svg(`<path d="M0 0H900V506H0Z" fill="#fffdf7"/><path d="M0 0H900V506H0Z" fill="HALFTONE"/>
        <path d="M0 0H460L338 506H0Z" fill="#8fa99a"/><path d="M900 0H479L574 506H900Z" fill="#ee533c"/>
        <path d="M450 0 384 185 500 135 411 345 528 290 462 506" fill="none" stroke-width="15"/>
        <g transform="translate(60 85) scale(1.3)">${rival(153, 100)}${hand(190, 225, -24, 1.12)}</g>
        <g transform="translate(838 58) scale(-1.3 1.3)">${rival(153, 100)}${hand(190, 225, -24, 1.12)}</g>
        ${card(437, 251, -16, .88)}${card(534, 345, 24, .55, '#fffdf7')}
        <path d="M30 115 173 173M26 138 149 185M729 153 872 100M747 178 888 143M20 457 169 392M742 423 888 481" fill="none" stroke-width="6"/>`, '0 0 900 506', '霓虹牌宣傳插畫：兩位對手伸手出牌，中央閃電漫畫格裂開');
    }
    function promoDeck() {
        let cards='';
        for(let i=0;i<5;i++) cards+=card(280+i*93, 224+Math.abs(2-i)*23, -34+i*17, .98, i%2?'#fffdf7':'#f3c644');
        return svg(`<path d="M0 0H900V506H0Z" fill="#253b36"/><path d="M0 0H900V506H0Z" fill="HALFTONE"/>
        <path d="M0 458 900 68V171L0 506Z" fill="#ee533c" stroke="none"/>
        <path d="M34 44 242 158M860 28 688 160M40 260 170 249M748 269 877 281M130 451 286 343M748 455 664 370" stroke="#fffdf7" fill="none" stroke-width="4"/>
        ${cards}${hand(602, 381, 174, 1.6)}<path d="M353 84 376 53M397 72 398 33M423 80 441 51" stroke="#f3c644" stroke-width="6"/>
        <path d="M0 440 900 440V506H0Z" fill="#171717" stroke="none"/>`, '0 0 900 506', '霓虹牌宣傳插畫：五張黃白卡牌扇形展開，手掌握牌與紅色斜線構成動勢');
    }
    function promoPanels() {
        return svg(`<path d="M0 0H900V506H0Z" fill="#fffdf7"/><path d="M0 0H900V506H0Z" fill="HALFTONE"/>
        <path d="M20 20H352L261 273H20Z" fill="#b9c7b3"/><g transform="translate(23 35) scale(.72)">${rival(160, 105)}${card(300, 176, 18, .8)}</g>
        <path d="M379 20H880V196H316Z" fill="#f3c644"/>${card(601, 103, 79, .64)}${hand(471, 54, 3, .91)}
        <path d="M312 220H880V486H221Z" fill="#ee533c"/><path d="M354 243 698 391M402 226 716 366M867 250 771 367M322 480 686 426M880 480 788 423" fill="none" stroke-width="4"/>
        ${card(743, 362, 16, 1.03)}${hand(570, 283, -4, 1.02)}
        <path d="M20 299H228L168 486H20Z" fill="#171717"/><path d="M54 347 168 324M45 374 147 353M35 400 125 381M29 429 110 410" stroke="#fffdf7" stroke-width="4"/>`, '0 0 900 506', '霓虹牌宣傳插畫：對峙、壓牌與落牌以三個斜切漫畫分格連續呈現');
    }
    function rpg() {
        return svg(`<path d="M0 0H800V640H0Z" fill="#c6d0cf"/><path d="M0 0H800V640H0Z" fill="HALFTONE"/><circle cx="620" cy="153" r="83" fill="#fffdf7" stroke="none"/><path d="M0 349 152 181 286 338 409 126 604 341 750 227 800 285V640H0Z" fill="#94a5a0"/><path d="M340 353 361 192 387 192 387 156 408 156 408 192 435 192 451 353Z" fill="#323f3c"/><path d="M350 335H458L449 371H340Z" fill="#171717"/><path d="M385 296V247Q401 219 417 247V296Z" fill="#efb82d"/><path d="M0 475 202 360 326 448 509 341 800 416V640H0Z" fill="#526e61"/><path d="M800 640 503 367 429 387 588 640Z" fill="#e2dfce"/><path d="M0 509 245 458 367 531 800 494V640H0Z" fill="#303f39"/><path d="M117 443 146 385 182 385 209 476 166 504 111 477Z" fill="#fffdf7"/><path d="M123 380 126 357 160 338 185 361 182 387 153 399Z" fill="#171717"/><path d="M142 394 120 448 90 493 167 483 200 510 187 416 173 394Z" fill="#ee533c"/><path d="M187 427 218 449 226 495M147 482 130 531M173 487 183 531" fill="none" stroke-width="9"/><path d="M218 400V508M200 453H237M218 394 208 412 218 452 228 412Z" fill="#fffdf7"/><path d="M472 50 439 92M491 76 474 100M677 318 706 334" stroke="#fffdf7" stroke-width="4"/>`, '0 0 800 640', '無盡RPG開發中概念封面：披風冒險者、遠方高塔與重疊山巒');
    }
    function rpgRuins() {
        return svg(`<path d="M0 0H800V450H0Z" fill="#c6cbb3"/><path d="M0 0H800V450H0Z" fill="HALFTONE"/><circle cx="635" cy="90" r="56" fill="#fffdf7" stroke="none"/><path d="M0 241 147 102 268 231 394 93 578 246 800 146V450H0Z" fill="#83998e"/><path d="M0 319 206 248 380 316 552 228 800 282V450H0Z" fill="#4a6557"/><path d="M185 450 369 263H435L573 450Z" fill="#d9cba4"/><path d="M289 303 306 102 348 102 359 298M454 296 468 68 512 68 526 302" fill="#7c8275"/><path d="m302 120 43 0m-43 35h46m123-64h42m-43 44h45" stroke-width="3"/><path d="M306 102 332 69 348 102M468 68 485 36 512 68" fill="#b2b8a1"/><path d="M357 274 451 274 479 310H328Z" fill="#2a3b33"/><path d="M359 274 370 221H433L451 274Z" fill="#9da68c"/><path d="M382 225V163Q400 142 418 163V225Z" fill="#efc954"/><path d="M91 350 111 293 142 293 166 368 128 391 80 374Z" fill="#ee533c"/><circle cx="125" cy="280" r="21" fill="#171717"/><path d="M109 383 96 428M140 386 151 428M146 327 177 345M179 305V411" fill="none" stroke-width="8"/><path d="M164 298 179 269 194 298 180 311Z" fill="#f3c644"/><path d="M551 334 614 328M570 353 649 347M219 378 265 364" fill="none" stroke-width="3"/>`, '0 0 800 450', '無盡RPG概念插畫：紅披風旅人走向山間雙石柱與發光遺跡');
    }
    function rpgCamp() {
        return svg(`<path d="M0 0H800V450H0Z" fill="#263c3d"/><circle cx="634" cy="88" r="46" fill="#e2d7ae" stroke="none"/><path d="M0 285 133 165 264 267 429 127 623 260 800 170V450H0Z" fill="#445c56"/><path d="M0 347 192 285 416 354 609 267 800 340V450H0Z" fill="#1e302d"/><path d="M513 260 524 148 548 148 548 121 564 121 564 148 587 148 603 260Z" fill="#171f1e"/><path d="M548 219V182Q557 168 568 182V219Z" fill="#efc954"/><path d="M68 390 201 237 340 390Z" fill="#9a9477"/><path d="M201 237 177 390H273Z" fill="#d1c49a"/><path d="M188 390 206 307 240 390Z" fill="#172924"/><path d="M0 415Q400 342 800 415V450H0Z" fill="#5e6752"/><path d="m392 413 92-14m-84-6 76 31" stroke="#372b22" stroke-width="10"/><path d="M406 394Q394 369 421 350L427 317 448 354 469 338Q495 378 464 397Z" fill="#ee533c"/><path d="M426 395Q416 376 441 359Q459 382 451 399Z" fill="#f3c644"/><circle cx="582" cy="318" r="20" fill="#171717"/><path d="M565 336 540 394 603 401 618 359 592 337Z" fill="#ee533c"/><path d="M566 398 556 429M598 398 623 424M569 362 530 375" fill="none" stroke-width="8"/><path d="M94 78h3m89 34h3m121-60h3m83 42h3m99-64h3m218 111h3m-514 28h3" stroke="#fffdf7" stroke-width="4"/>`, '0 0 800 450', '無盡RPG概念插畫：旅人在月色下的營地與篝火旁休息，遠方高塔亮起');
    }
    function playingCard() {
        return svg(card(54, 77), '0 0 108 154', '霓虹牌');
    }
    window.MangaArt = { playingCard, standoff, pressure, grip, draw, impact, cover, storeCover, promoClash, promoDeck, promoPanels, rpg, rpgRuins, rpgCamp };
})();