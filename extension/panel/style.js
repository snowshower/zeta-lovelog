globalThis.SJ = Object.assign(globalThis.SJ || {}, {
  panelCss: `
:host { all: initial; }
* { box-sizing: border-box; }
.dock { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); pointer-events: none; }
.dock button, .panel { pointer-events: auto; }
.view { display: flex; min-height: 0; }
.dock { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; color: #302826; }
.panel { width: min(304px, calc(100vw - 32px)); max-height: min(680px, calc(100dvh - 32px)); overflow-y: auto; padding: 16px; background: #FCF9F3; border: 1px solid #E6DAD0; border-radius: 14px; font-size: 14px; line-height: 1.55; box-shadow: 0 6px 24px rgba(48, 40, 38, .14); }
header { position: sticky; top: -16px; margin: -16px -16px 0; padding: 16px 16px 12px; background: #FCF9F3; display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E6DAD0; }
h1, h2, h3, p, ul { margin: 0; padding: 0; }
h1 { font-size: 18px; font-weight: 700; line-height: 1.3; }
h2 { font-size: 14px; font-weight: 700; }
h3 { font-size: 16px; font-weight: 700; margin: 4px 0 8px; }
section { margin-top: 16px; }
.who, .meta, .empty { font-size: 12px; color: #695A55; }
.empty { padding: 8px 0; }
button { font: inherit; color: inherit; cursor: pointer; }
select.who { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 6px; padding: 2px 4px; }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #963B57; outline-offset: 1px; }
.fold, .save { min-height: 32px; padding: 0 12px; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 10px; font-size: 12px; }
.row { display: flex; justify-content: space-between; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 0; background: none; border: 0; border-bottom: 1px solid #E6DAD0; text-align: left; }
.row[aria-expanded="true"] { color: #963B57; font-weight: 700; }
.count { font-variant-numeric: tabular-nums; white-space: nowrap; }
.count i { margin-left: 8px; font-style: normal; font-size: 12px; color: #695A55; }
.evidence { padding: 8px 0; border-bottom: 1px solid #E6DAD0; }
.evidence ul { list-style: none; max-height: 220px; overflow-y: auto; }
.evidence li { padding: 6px 0; }
.quote { display: block; width: 100%; padding: 4px 0; background: none; border: 0; text-align: left; font-style: italic; overflow-wrap: anywhere; }
.quote:hover { color: #963B57; text-decoration: underline; text-underline-offset: 3px; }
.speech { font-style: normal; }
.speech::before { content: '“'; }
.speech::after { content: '”'; }
.card { margin-top: 8px; padding: 12px; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 10px; }
.card .quote { margin-bottom: 8px; }
.link { padding: 10px 0; background: none; border: 0; font-size: 12px; color: #963B57; }
.bottom { position: sticky; bottom: -16px; margin: 16px -16px -16px; padding: 12px 16px; background: #FCF9F3; border-top: 1px solid #E6DAD0; }
.bottom .save { width: 100%; min-height: 40px; }
.dot { display: inline-block; width: 6px; height: 6px; margin-left: 6px; border-radius: 50%; background: #B7466D; vertical-align: middle; }
.beat { display: flex; align-items: center; gap: 6px; padding: 6px 0; border-bottom: 1px solid #E6DAD0; }
.beat .link { margin-left: auto; padding: 6px 0; }
.bpm { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.pulse { display: inline-block; color: #B7466D; }
.beat .pulse { font-size: 18px; line-height: 1; }
.stir { color: #E0709A; animation: beat 650ms ease-in-out var(--since, 0ms) 1; }
.first { animation: beat 650ms ease-in-out var(--since, 0ms) 1; }
.unlock.pulse { animation: beat 270ms ease-in-out var(--since, 0ms) 2; }
@keyframes beat { 50% { transform: scale(1.22); } }
.toast { display: block; width: min(304px, calc(100vw - 32px)); min-height: 44px; padding: 10px 12px; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 10px; text-align: left; box-shadow: 0 6px 24px rgba(48, 40, 38, .14); animation: rise 180ms ease-out; }
.toast span { display: block; }
.toast.unlock { background: #FFF1F6; border-color: #D994AC; }
.toast.unlock .meta { color: #78233F; }
.toast-title { font-size: 14px; font-weight: 700; }
.toast.unlock .toast-title { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 18px; color: #78233F; }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } }
.card.unlocked { position: relative; background: #FFF1F6; border: 3px double #D994AC; }
.unlocked > .meta, .later { color: #78233F; }
.unlocked h3 { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 22px; line-height: 1.35; color: #78233F; word-break: keep-all; }
.logs { max-height: 176px; overflow-y: auto; }
.logs .row { height: 44px; }
.logs .row:focus-visible { outline-offset: -2px; }
.cut { padding: 14px 12px 8px; background: #FFFDFA; border: 1px solid #D994AC; }
.cut-title { margin-bottom: 8px; font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 16px; font-weight: 700; color: #78233F; }
.later { display: flex; justify-content: center; gap: 8px; padding: 8px 0; font-size: 12px; }
.unlocked .cut + .meta { margin-top: 8px; }
.spark { position: absolute; font-style: normal; color: #B7466D; opacity: 0; animation: spark 600ms ease-out var(--since, 0ms) 1; }
.spark:nth-of-type(1) { top: 4px; right: 10px; font-size: 18px; }
.spark:nth-of-type(2) { bottom: 4px; left: 8px; font-size: 14px; }
@keyframes spark { 40% { opacity: 1; transform: scale(1.2); } }
@media (prefers-reduced-motion: reduce) { .pulse, .toast, .spark { animation: none !important; } }
.scan { padding: 6px 0; }
.scan .save { margin-top: 4px; }

/* 수첩: 인물 → 횟수 → 특별한 순간 순으로 읽힌다. */
.dock { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; color: #443b3d; }
.panel { padding: 18px 18px 22px 25px; border-radius: 12px 16px 16px 12px; background-color: #fcf9f1; background-image: linear-gradient(90deg, transparent 13px, #d4b3b32b 13px, #d4b3b32b 14px, transparent 14px), repeating-linear-gradient(0deg, transparent 0, transparent 23px, #b5a38b0b 23px, #b5a38b0b 24px); border-color: #dfd4c4; box-shadow: 0 12px 40px #29202026, inset 5px 0 8px #b6a38c0c; scrollbar-width: thin; scrollbar-color: #d6c7bf transparent; }
header { top: -18px; z-index: 2; margin: -18px -18px 0 -25px; padding: 11px 14px 10px 24px; align-items: center; justify-content: flex-start; gap: 4px; background: #fcf9f1f5; border: 0; }
h1 { font-size: 22px; letter-spacing: -.04em; color: #44353e; font-weight: 700; margin-right: auto; }
.fold { background: transparent; border: 0; min-width: 40px; min-height: 36px; padding: 4px; color: #75636d; }
.fold { font-size: 13px; }
.identity { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 11px; }
.who { font-size: 27px; font-weight: 700; color: #40363d; letter-spacing: -.06em; line-height: 1.4; }
select.who { max-width: 158px; font-size: 23px; border: 0; padding: 0; background: transparent; }
.beat { border: 0; padding: 0; gap: 4px; flex-wrap: wrap; justify-content: flex-end; max-width: 111px; }
.bpm { font-size: 21px; font-weight: 600; color: #98566f; }
.beat .pulse { font-size: 17px; }
.beat .meta { width: 100%; font-size: 12px; text-align: right; color: #6e5964; white-space: nowrap; }
.started { font-size: 12px; color: #75656d; margin-top: 5px; }
section { margin-top: 23px; }
h2 { font-size: 16px; color: #665361; letter-spacing: -.02em; }
.section-label { font-size: 14px; color: #75616d; margin-bottom: 10px; font-weight: 600; }
.counter-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.counter-grid .row { display: flex; flex-direction: column; justify-content: center; gap: 5px; min-height: 79px; padding: 10px 5px; background: #fffdf7ba; border: 1px solid #e9e0d3; border-radius: 2px 5px 3px 2px; box-shadow: 0 2px 3px #84675405; font-size: 14px; color: #705c68; }
.counter-grid .row:nth-child(2), .counter-grid .row:nth-child(3) { background: #f5f0edb0; }
.counter-grid .count { position: relative; color: #645064; font-size: 27px; line-height: 1.35; }
.counter-grid .count::after { content: ''; position: absolute; bottom: -1px; left: -3px; right: -3px; border-bottom: 2px solid #b999a16b; transform: rotate(-3deg); border-radius: 50%; }
.counter-grid .count i { display: none; }
.counter-grid .row:hover { background: #f7e8ed; border-color: #d7b8c1; }
.timeline h2 { margin-bottom: 12px; }
.timeline .row { position: relative; min-height: 49px; border: 0; padding: 10px 0 10px 19px; font-size: 14px; line-height: 1.65; }
.timeline .row::before { content: '♡'; position: absolute; left: 0; width: 12px; text-align: center; top: 13px; background: #fcf9f1; color: #a98b99; font-size: 13px; line-height: 20px; }
.timeline > .row, .logs { margin-left: 0; }
.logs { background-image: linear-gradient(90deg, transparent 5px, #d7c6ce 5px, #d7c6ce 6px, transparent 6px); }
.logs { max-height: 196px; }
.logs .row { height: auto; min-height: 49px; }
h3, .cut-title, .toast-title { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; }
.detail-page, .evidence-page { margin-top: 17px; }
.card { border: 0; background: none; border-radius: 0; padding: 10px 0; margin-top: 6px; }
h3 { font-size: 20px; line-height: 1.6; font-weight: 600; margin-bottom: 20px; color: #705065; word-break: keep-all; }
.evidence { border: 0; padding: 12px 0; }
.evidence ul { max-height: none; }
.evidence li { padding: 10px 0; border-bottom: 1px dashed #dfd2d5; }
.quote { font-style: normal; line-height: 1.9; font-size: 15px; padding: 6px 0; }
.speech::before, .speech::after { content: none; }
.speech .quote-text::before { content: '“'; }
.speech .quote-text::after { content: '”'; }
.quote:hover, .quote:focus-visible { text-decoration: none; color: #764659; }
.quote:hover .quote-text, .quote:focus-visible .quote-text { background: #f4d5e280; }
.card.unlocked { padding: 18px 2px 10px; background: radial-gradient(ellipse at 65% 28%, #fae7ed99, transparent 75%); border: 0; }
.unlocked > .meta { font-size: 10px; letter-spacing: .1em; color: #ab7089; }
.unlocked h3 { font-size: 26px; font-weight: 400; color: #84435f; margin: 8px 0 24px; line-height: 1.65; }
.cut { position: relative; width: 87%; padding: 15px 13px 12px; border: 1px solid #bda2ac; background: #fffdfa; box-shadow: 3px 4px 0 #e8d7de59; transform: rotate(-1deg); }
.cut-title { font-size: 15px; font-weight: 400; color: #8b5b73; }
.unlocked .cut ~ .cut { width: 96%; margin-left: auto; padding: 21px 15px 18px; transform: rotate(.7deg); }
.later { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 13px; color: #a47b91; padding: 20px 0; transform: rotate(-4deg); }
.scene-stamp { display: block; width: fit-content; margin: 18px 4px 15px auto; padding: 3px 8px; border: 1px solid #b98b9e; color: #a46b86; font-size: 10px; border-radius: 3px; transform: rotate(-8deg); }
.unlocked .cut ~ .cut .quote-text { background-image: linear-gradient(#f5cfdf, #f5cfdf); background-position: left 85%; background-repeat: no-repeat; background-size: 100% 32%; }
.unlocked:has(.spark) .cut ~ .cut .quote-text { animation: underline 1800ms ease-out var(--since, 0ms) both; }
.unlocked:has(.spark) h3 { animation: title-glow 1600ms ease-out var(--since, 0ms) both; }
.spark { z-index: 1; }
@keyframes underline { from { background-size: 0% 32%; } to { background-size: 100% 32%; } }
@keyframes title-glow { 40% { color: #d45b8d; text-shadow: 0 0 15px #efb3cf; } }
@media (prefers-reduced-motion: reduce) { .unlocked h3, .unlocked .quote-text { animation: none !important; } }
.detail-page > .link, .evidence-page > .link { font-size: 14px; }

/* 설치 여부와 무관하게 확장에 포함한 손글씨를 사용한다. */
.dock { font-synthesis: none; }
.panel { font-size: 18px; }
h1, h2, h3, .who, select.who, .cut-title, .toast-title, .toast.unlock .toast-title, .unlocked h3, .timeline .row, .section-label { font-family: 'SJ Jangmi', 'Malgun Gothic', sans-serif; font-weight: 400; letter-spacing: 0; }
h1 { font-size: 28px; }
.who { font-size: 32px; }
select.who { font-size: 27px; }
h2 { font-size: 23px; }
.section-label { font-size: 21px; }
h3 { font-size: 26px; }
.meta, .empty, .started, .beat .meta { font-size: 15px; }
.beat { max-width: 119px; }
.beat .meta { font-size: 14px; }
.bpm { font-size: 25px; font-weight: 400; }
.counter-grid .row { font-size: 18px; }
.counter-grid .count { font-size: 30px; }
.timeline .row { font-size: 21px; }
.quote { font-size: 19px; line-height: 1.75; }
.fold, .save, .link, .detail-page > .link, .evidence-page > .link { font-size: 17px; }
.cut-title { font-size: 22px; }
.unlocked h3 { font-size: 30px; }
.later { font-size: 18px; }
.unlocked > .meta, .scene-stamp { font-size: 15px; }

/* 스프링 다이어리와 안쪽에 붙여 둔 기록지. 장식은 클릭을 가리지 않는다. */
.view { position: relative; }
.panel { padding-left: 33px; background-color: #faf5e9; background-image: linear-gradient(90deg, #cfb9a363 0, #ede1cf8c 21px, #d8baa773 23px, transparent 24px), repeating-linear-gradient(0deg, transparent 0, transparent 27px, #b5a38b10 27px, #b5a38b10 28px); border-color: #d8c4b4; box-shadow: 0 12px 40px #29202026, inset 0 0 0 3px #fffdf480, inset -4px 0 0 #e9dece; }
header { margin-left: -33px; padding-left: 33px; background: #faf5e9fa; border-bottom: 1px solid #e7dbcc; }
.identity { margin-top: 17px; }
.observation, .timeline { position: relative; padding-top: 18px; margin-top: 22px; border-top: 1px dashed #cbb9b1; }
.observation > h2, .timeline > h2 { display: table; position: relative; padding: 3px 12px 5px; margin: -2px 0 16px; border-radius: 2px 8px 8px 2px; box-shadow: 1px 2px 0 #ac8c8312; }
.observation > h2 { background: #eaded0; color: #735b59; }
.timeline > h2 { background: #e8dbe3; color: #78556d; }
.counter-grid { gap: 12px 10px; }
.counter-grid .row { position: relative; min-height: 90px; padding: 15px 5px 9px; border: 0; border-radius: 1px 3px 2px 1px; background-color: #fffdf4; background-image: repeating-linear-gradient(0deg, transparent 0, transparent 23px, #c5b3a826 23px, #c5b3a826 24px); box-shadow: 0 2px 3px #755b4e17, inset 0 0 0 1px #e5d8c7; }
.counter-grid .row:nth-child(2), .counter-grid .row:nth-child(3) { background-color: #f7ede9; background-image: repeating-linear-gradient(0deg, transparent 0, transparent 23px, #cbb2b326 23px, #cbb2b326 24px); }
.counter-grid .row::before { content: ''; position: absolute; top: -4px; left: calc(50% - 17px); width: 34px; height: 11px; background: repeating-linear-gradient(90deg, #e5c7bd80 0 5px, #f4e2cd99 5px 10px); transform: rotate(-5deg); opacity: .85; pointer-events: none; }
.counter-grid .row:nth-child(even)::before { transform: rotate(5deg); background: #cfc4db80; }
.counter-grid .row:hover { background-color: #f9e3e9; }
.logs { margin-top: 12px; padding: 4px 4px 3px 19px; max-height: 250px; background-image: linear-gradient(90deg, transparent 5px, #c4aab9 5px, #c4aab9 6px, transparent 6px); }
.logs .row { min-height: 66px; margin-bottom: 10px; padding: 10px 8px 10px 11px; background-color: #fffdf5; background-image: repeating-linear-gradient(0deg, transparent 0, transparent 25px, #c8b6b01f 25px, #c8b6b01f 26px); border: 1px solid #e6dace; border-radius: 1px 4px 3px 1px; box-shadow: 1px 2px 2px #70594f0d; }
.logs .row::before { left: -19px; top: 17px; background-color: #faf5e9; }
.logs .row .dot { position: absolute; top: 6px; right: 7px; width: 5px; height: 5px; margin: 0; }
.evidence li { margin: 10px 0 15px; padding: 12px 10px; border: 1px solid #e7d9cb; background-color: #fffdf5; background-image: repeating-linear-gradient(0deg, transparent 0, transparent 27px, #c8b6b021 27px, #c8b6b021 28px); box-shadow: 1px 3px 0 #cdb8a51c; border-radius: 1px 5px 3px 1px; }
/* 찢어 붙인 두 장의 메모지: 체크 테이프와 종이 클립. */
.card.unlocked { background: none; padding: 12px 2px 10px; }
.unlocked h3 { margin-bottom: 30px; }
.cut { isolation: isolate; width: 90%; padding: 26px 14px 19px; background: none; border: 0; box-shadow: none; transform: rotate(-1.5deg); filter: drop-shadow(1px 2px 1px #96747538); }
.cut::after { content: ''; position: absolute; inset: 0; z-index: -1; background-color: #fff3ec; background-image: repeating-linear-gradient(0deg, transparent 0, transparent 27px, #c49b9c38 27px, #c49b9c38 28px); clip-path: polygon(0 2%, 8% 0, 15% 1%, 22% 0, 31% 2%, 43% 0, 53% 1%, 64% 0, 72% 2%, 83% 0, 94% 1%, 100% 0, 99% 17%, 100% 28%, 99% 41%, 100% 55%, 99% 69%, 100% 83%, 99% 99%, 91% 98%, 82% 100%, 73% 98%, 62% 100%, 52% 99%, 41% 100%, 32% 98%, 22% 100%, 12% 98%, 1% 100%, 0 85%, 1% 72%, 0 59%, 1% 43%, 0 28%, 1% 15%); }
.cut::before { content: ''; position: absolute; right: 19px; top: -9px; width: 70px; height: 24px; background-color: #e4b9bfba; background-image: repeating-linear-gradient(0deg, transparent 0 6px, #fff9ed80 6px 12px), repeating-linear-gradient(90deg, transparent 0 6px, #fff9ed80 6px 12px); transform: rotate(9deg); pointer-events: none; }
.unlocked .cut ~ .cut { width: 97%; padding: 27px 15px 20px; transform: rotate(1deg); }
.unlocked .cut ~ .cut::after { background-color: #f3e5ee; background-image: linear-gradient(110deg, #fff7f477, transparent 60%), repeating-linear-gradient(0deg, transparent 0, transparent 27px, #b58da92e 27px, #b58da92e 28px); }
.unlocked .cut ~ .cut::before { left: 17px; right: auto; top: -13px; width: 13px; height: 37px; background: transparent; border: 2px solid #9d8587; border-radius: 9px; transform: rotate(23deg); box-shadow: inset 1px 0 0 #fff8ef, 1px 0 0 #fff8ef, 1px 2px 1px #755f5b22; }
.later { padding: 23px 0; }
.scene-stamp { background: #fff5f1; }
@media (forced-colors: active) { .logs { border-left: 1px solid CanvasText; } .cut { border: 1px solid CanvasText; } }

/* 로그를 열면 다이어리에 붙여 둔 한 장의 기록이 된다. */
.detail-page > .card:not(.unlocked) { position: relative; isolation: isolate; margin: 20px 2px 15px; padding: 27px 17px 22px; background: #fffcf3; background-image: linear-gradient(90deg, transparent 11px, #d9b5b847 11px, #d9b5b847 12px, transparent 12px), repeating-linear-gradient(0deg, transparent 0, transparent 31px, #c8b5a72e 31px, #c8b5a72e 32px); border: 1px solid #e3d1c3; border-radius: 1px 4px 2px 1px; box-shadow: 2px 4px 0 #dac9b72b, 0 3px 8px #7154480c; }
.detail-page > .card:not(.unlocked)::before { content: ''; position: absolute; top: -10px; left: calc(50% - 31px); width: 62px; height: 22px; transform: rotate(-5deg); background-color: #d7c5d6a6; background-image: repeating-linear-gradient(90deg, transparent 0 6px, #fff8f266 6px 12px); pointer-events: none; }
.detail-page > .card:not(.unlocked)::after { content: '♡'; display: block; margin-top: 15px; text-align: right; color: #b38a9b; font-size: 20px; }
.detail-page > .card:not(.unlocked) h3 { padding-bottom: 13px; margin-bottom: 14px; border-bottom: 1px dashed #cdb5be; line-height: 1.5; }
.detail-page > .card:not(.unlocked) .quote { padding: 7px 0 15px; line-height: 1.8; }
.detail-page > .card:not(.unlocked) > .meta { margin-top: 15px; font-size: 15px; color: #8b707c; }
/* 두 장의 즉석사진: 장면은 색 바랜 사진창 안에, 캡션은 넓은 아래 여백에. */
.unlocked .cut { padding: 10px 10px 0; width: 91%; background: #fffdf8; border: 1px solid #e0d4c9; border-radius: 1px; box-shadow: 2px 4px 5px #81645a24; filter: none; transform: rotate(-2deg); }
.unlocked .cut::after, .unlocked .cut ~ .cut::after { content: none; }
.unlocked .cut ~ .cut { padding: 10px 10px 0; width: 97%; transform: rotate(2deg); }
.polaroid-window { position: relative; min-height: 150px; padding: 20px 12px 16px; background-color: #f6e5de; background-image: radial-gradient(ellipse at 25% 20%, #fff7ecab, transparent 80%), repeating-linear-gradient(0deg, transparent 0, transparent 29px, #bc929420 29px, #bc929420 30px); box-shadow: inset 0 0 12px #ab81821a; border: 1px solid #d9c4bf; }
.unlocked .cut ~ .cut .polaroid-window { min-height: 125px; background-color: #eadee8; background-image: radial-gradient(ellipse at 75% 25%, #fff2e999, transparent 75%), repeating-linear-gradient(0deg, transparent 0, transparent 29px, #a887a524 29px, #a887a524 30px); border-color: #cec0cf; }
.polaroid-window .quote { font-size: 18px; line-height: 1.8; color: #644e58; }
.polaroid-window .quote:last-child { margin-bottom: 0; }
.unlocked .cut .cut-title { padding: 14px 2px 18px; margin: 0; color: #885c73; font-size: 23px; line-height: 1.5; text-align: center; }
.unlocked .cut ~ .cut .cut-title { position: relative; padding-right: 16px; }
.unlocked .cut ~ .cut .cut-title::after { content: '♡'; position: absolute; right: 0; bottom: 10px; color: #bc7d98; transform: rotate(-12deg); }
.unlocked .cut::before { z-index: 1; }

/* 해금 화면은 글자 크기를 유지하고 두 사진 주변의 여백만 압축한다. */
.panel:has(.unlocked) .identity { margin-top: 6px; }
.detail-page:has(.unlocked) { margin-top: 5px; }
.detail-page:has(.unlocked) > .link { padding: 3px 0; }
.card.unlocked { margin-top: 2px; padding: 3px 2px 5px; }
.unlocked h3 { margin: 2px 0 15px; }
.unlocked .cut, .unlocked .cut ~ .cut { padding: 7px 7px 0; }
.polaroid-window, .unlocked .cut ~ .cut .polaroid-window { min-height: 0; padding: 7px 8px 6px; }
.polaroid-window .quote { padding: 2px 0; margin-bottom: 4px; }
.unlocked .cut .cut-title { padding: 5px 2px 8px; }
.unlocked .later { padding: 10px 0; }
.unlocked .scene-stamp { margin: 10px 4px 7px auto; }
.unlocked > .meta:last-child { margin-top: 5px; }
/* 제목과 기념 배지는 종이 장식보다 선명하게 읽히도록 한다. */
.unlocked h3 { color: #64213f; text-shadow: 0 .35px 0 currentColor; line-height: 1.45; }
.unlocked .scene-stamp { padding: 4px 10px; margin: 11px 4px 10px auto; transform: rotate(-7deg); background: #fff7f1; border: 1px solid #c795a7; border-radius: 2px; color: #82425e; font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 20px; font-weight: 400; line-height: 1.35; letter-spacing: 0; box-shadow: 1px 2px 2px #94716414; }
.jump-hint, .detail-page > .link, .evidence-page > .link, .fold, .beat .meta { font-family: 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; font-size: 12px; font-weight: 400; line-height: 1.6; letter-spacing: 0; }
.jump-hint, .beat .meta { color: #75616b; }
.bottom .save { font-family: 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; font-size: 12px; font-weight: 400; line-height: 1.6; letter-spacing: 0; }
.logs .row { font-size: 19px; }
.logs .row > span:first-child { min-width: 0; word-break: keep-all; overflow-wrap: anywhere; }
.logs .row > .meta { flex-shrink: 0; }
.jump-hint, .detail-page > .card:not(.unlocked) > .jump-hint, .unlocked > .jump-hint { font-size: 11px; }
.detail-page > .card:not(.unlocked) > .jump-hint { padding-right: 23px; min-height: 24px; display: flex; align-items: center; transform: translateY(-5px); }
.detail-page > .card:not(.unlocked)::after { position: absolute; right: 17px; bottom: 27px; margin: 0; height: 24px; line-height: 24px; }

/* 접힌 수첩: 작은 하트 표지, 스프링 제본과 겹친 속지. */
.view[data-effects="on"] > .panel { transform-origin: bottom right; animation: diary-open 240ms ease-out var(--reveal-since, 0ms) backwards; }
@keyframes diary-open { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: none; } }
/* 표지 밖으로 포개진 속지와 제본의 깊이. 읽는 면은 기울이지 않는다. */
.view:has(.panel) { isolation: isolate; }
@media (forced-colors: active) { .panel { box-shadow: none; } .tome { display: none; } }
@media (prefers-reduced-motion: reduce) { .view > .heart, .view > .heart .book, .view > .panel { animation: none !important; transition: none !important; } }

/* 바느질 표지와 단추 잠금띠가 있는 닫힌 다이어리. */
.heart { position: relative; width: 62px; height: 82px; margin: 6px 12px 12px 10px; padding: 0; border: 0; background: none; transform: rotate(8deg); }
.heart .dot { position: absolute; top: -4px; right: -5px; z-index: 5; width: 9px; height: 9px; margin: 0; border: 1px solid #fff7ed; background: #d64e82; }
.heart:focus-visible { outline-offset: 5px; border-radius: 6px; }
.view[data-effects="on"] > .heart { animation: diary-arrive 300ms ease-out var(--reveal-since, 0ms) backwards; }
.view[data-effects="on"] > .heart .book { transition: transform 180ms ease; }
.view[data-effects="on"] > .heart:hover .book, .view[data-effects="on"] > .heart:focus-visible .book { transform: translateY(-3px) rotate(-3deg); }
@keyframes diary-arrive { from { opacity: 0; transform: translateY(5px) rotate(0) scale(.92); } }
.view[data-transition] > .panel, .view[data-transition] > .heart { animation: none !important; }
.view[data-hidden] { opacity: 0; }
.view[data-hidden] * { pointer-events: none !important; }
.book-motion { position: absolute; z-index: 6; pointer-events: none; }
.book { position: absolute; inset: 0; display: block; container-type: size; perspective: 1400px; font-weight: 400; }
.book > span { position: absolute; display: block; }
.book-block { inset: 0; border-radius: 4cqw 7cqw 7cqw 5cqw; background: repeating-linear-gradient(#0000 0 27px, #d9c7b844 27px 28px), #FCF6EA; box-shadow: 1cqw 1cqw 0 #fffaf0, 2cqw 2cqw 0 #d8c6b8, 3cqw 3cqw 0 #fff6e8, 4cqw 4cqw 0 #cdb9ac, 5cqw 5cqw 0 #fffaf0, 6cqw 6cqw 0 #d8c6b8, 7cqw 7cqw 0 #fff6e8, 8.4cqw 8.4cqw 0 #a98089, 9.4cqw 9.4cqw 0 #8f6873, 10cqw 16cqw 12cqw #22151c40; }
.book-cover { inset: 0; border: max(1px, .6cqw) solid #a47b86; border-radius: 4cqw 7cqw 7cqw 5cqw; background: radial-gradient(ellipse at 30% 12%, #fff3ecaa, transparent 70%), linear-gradient(90deg, #c9a5aa 0, #dcbcc0 4cqw, #c9a5aa 7cqw, #ecd3d6 9cqw 100%); box-shadow: inset 1px 1px 1px #fff4ed; transform-origin: left center; backface-visibility: hidden; }
.book-cover::before { content: ''; position: absolute; inset: 4cqw 4cqw 4cqw 11cqw; border: max(1px, .5cqw) dashed #b08a94; border-radius: 1cqw 4cqw 4cqw 1cqw; }
.book-title { position: absolute; top: 24%; left: 11cqw; right: 4cqw; text-align: center; font-family: 'SJ Jangmi', 'Malgun Gothic', sans-serif; font-size: 22cqw; line-height: 1; color: #6f4257; white-space: nowrap; }
.book-line { position: absolute; top: calc(24% + 26cqw); left: 20cqw; right: 13cqw; display: flex; align-items: center; gap: 3cqw; font-size: 15cqw; line-height: 1; color: #a8436c; }
.book-line::before, .book-line::after { content: ''; flex: 1; height: max(1px, .5cqw); background: #a47b86; }
.book-strap { right: -10cqw; top: 60%; width: 47cqw; height: 21cqw; border: max(1px, .6cqw) solid #94697a; border-radius: 11cqw 5cqw 6cqw 11cqw; background: linear-gradient(90deg, #dcb9c3 0 72%, #c79fac 84%, #a97e8c 100%); box-shadow: inset 0 1px 0 #fbe9e4, 0 1.5cqw 2cqw #714d5c40; transform-origin: right center; }
.book-strap::before { content: ''; position: absolute; inset: 2.5cqw 11cqw 2.5cqw 2.5cqw; border: max(.5px, .4cqw) dashed #a47d89; border-right: 0; border-radius: 9cqw 0 0 9cqw; }
.book-button { position: absolute; left: 6cqw; top: calc(50% - 5cqw); width: 10cqw; height: 10cqw; border: max(1px, .6cqw) solid #8a6472; border-radius: 50%; background: radial-gradient(circle at 35% 28%, #fffaf2, #cdb0b8 75%); box-shadow: 0 .8cqw 1cqw #63485155; }
.tome { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.tome i { position: absolute; display: block; }
.tome-cover { inset: -4px -15px -14px -5px; border-radius: 9px 15px 16px 9px; background: linear-gradient(90deg, #b98f97, #dcb8be 14px, #e3c3c7 60%, #cfa5ae); box-shadow: inset 1px 1px 0 #fbe6e4, inset -1px -1px 0 #a47b86, 1px 1px 0 #9b707c, 2px 2px 0 #8b606d, 3px 3px 0 #7c5361, 5px 8px 10px #1d101466, 8px 18px 30px #1d101440; }
.tome-cover::after { content: ''; position: absolute; inset: 2px; border: 1px dashed #a6798680; border-radius: 7px 13px 14px 7px; }
.tome-side { top: 3px; bottom: -10px; right: -10px; width: 18px; border-radius: 0 9px 3px 0; background: linear-gradient(90deg, #7d62504d 0 8px, #7d625033 9px, transparent 13px), repeating-linear-gradient(90deg, #fbf4e6 0 1.4px, #cbb79f 1.4px 2px); clip-path: polygon(0 0, 8px 0, 100% 10px, 100% 100%, 8px calc(100% - 10px), 0 calc(100% - 10px)); }
.tome-foot { left: 6px; right: -10px; bottom: -10px; height: 18px; background: linear-gradient(#6b50404d 0 8px, #6b504040 9px, #6b50401a), repeating-linear-gradient(#f1e6d3 0 1.4px, #baa48b 1.4px 2px); clip-path: polygon(0 0, 0 8px, 9px 100%, 100% 100%, calc(100% - 10px) 8px, calc(100% - 10px) 0); }
.panel { border: 1px solid #c9b49d; border-radius: 5px 11px 11px 5px; background-color: #fbf6ea; background-image: linear-gradient(90deg, #6b4c384d 0, #7a5c4526 7px, #7a5c4514 17px, transparent 31px, #fffdf6b3 46px, transparent 96px), linear-gradient(270deg, #8c6d4f2b 0, #8c6d4f0f 9px, transparent 30px), linear-gradient(0deg, #8c6d4f1f 0, transparent 26px), repeating-linear-gradient(0deg, transparent 0, transparent 27px, #b5a38b12 27px, #b5a38b12 28px); box-shadow: inset 0 1px 0 #fffef8, inset -1px -1px 0 #fffdf5, 1px 1px 0 #a98f78; }
header { background: linear-gradient(90deg, #6b4c384d 0, #7a5c4526 7px, #7a5c4514 17px, transparent 31px, #fffdf6b3 46px, transparent 96px), linear-gradient(270deg, #8c6d4f2b 0, #8c6d4f0f 9px, transparent 30px), #fbf6ea; border-bottom-color: #e4d6c4; }
.view[data-effects="on"] > .tome, .view[data-effects="on"] > .rings { transform-origin: bottom right; animation: diary-open 240ms ease-out var(--reveal-since, 0ms) backwards; }
.view[data-transition] > .tome, .view[data-transition] > .rings { animation: none !important; }
.rings { position: absolute; z-index: 4; left: -11px; top: 16px; width: 36px; height: calc(100% - 32px); height: round(down, calc(100% - 26px), 34px); pointer-events: none; overflow: hidden; }
@media (prefers-reduced-motion: reduce) { .view > .tome, .view > .rings { animation: none !important; } }
.beat { max-width: 150px; gap: 2px; }
.beat .meta { overflow: hidden; text-overflow: ellipsis; }
.heart-switch { position: relative; display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; background: none; }
.beat .heart-switch .pulse { font-size: 26px; }
.heart-switch.warm .pulse { color: #E0709A; }
.heart-switch.off .pulse { color: #c9bab8; }
.heart-switch.off + .bpm { color: #a8999c; }
.panel { display: flex; flex-direction: column; width: min(304px, calc(100vw - 42px)); height: min(650px, calc(100dvh - 62px)); max-height: none; }
.counter-grid .row { min-height: 106px; }
.bottom { bottom: -22px; margin: auto -18px -22px -33px; padding: 12px 18px 14px 33px; background: #fbf6ea; border-color: #e4d6c4; }
.pager + .bottom { margin-top: 12px; }
.panel > * { flex-shrink: 0; }
.logs { max-height: none; overflow: visible; }
.page-2 > h2 { background: #f4d9e2; color: #7f3a57; }
.timeline > .empty { padding: 6px 2px; font-size: 17px; }
.pager { display: flex; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 14px; }
.pager .link { min-height: 32px; padding: 4px 2px; font: 12px/1.6 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; }
.tabs { position: absolute; z-index: -1; left: 30px; right: 14px; bottom: calc(100% - 8px); display: flex; align-items: flex-end; gap: 5px; }
.tab { position: relative; flex: 1; height: 33px; padding: 0 2px 8px; border: 1px solid #b9969c; border-bottom: 0; border-radius: 9px 9px 0 0; font-family: 'SJ Jangmi', 'Malgun Gothic', sans-serif; font-size: 16px; line-height: 1; white-space: nowrap; color: #7d6468; background: linear-gradient(0deg, #6b4c3840, transparent 14px), #e3d3c0; box-shadow: 1px -1px 3px #1d101426; transition: height 140ms ease; }
.tab-1, .book-tabs i:nth-child(2) { background: linear-gradient(0deg, #6b4c3840, transparent 14px), #dccbdb; }
.tab-2, .book-tabs i:nth-child(3) { background: linear-gradient(0deg, #6b4c3840, transparent 14px), #f0c6d4; }
.tab:hover, .tab[aria-current] { height: 37px; color: #5a2f45; }
.tab[aria-current] { filter: brightness(1.06) saturate(1.15); }
.book > .book-tabs { left: 10cqw; right: 4.6cqw; top: -9cqw; height: 14cqw; display: flex; gap: 1.6cqw; }
.book-tabs i { flex: 1; border: max(1px, .35cqw) solid #a9808a; border-bottom: 0; border-radius: 3cqw 3cqw 0 0; background: linear-gradient(0deg, #6b4c3840, transparent 40%), #e3d3c0; }
.tab .dot { position: absolute; top: 4px; right: 5px; width: 7px; height: 7px; margin: 0; }
.view[data-effects="on"] > .tabs { animation: diary-open 240ms ease-out var(--reveal-since, 0ms) backwards; }
.view[data-transition] > .tabs { animation: none !important; }
.leaf { position: absolute; z-index: 5; perspective: 1500px; }
.leaf, .leaf * { pointer-events: none !important; }
.leaf > .panel { position: absolute; inset: 0; width: 100%; height: 100%; transform-origin: left center; backface-visibility: hidden; isolation: isolate; z-index: 0; }
@media (prefers-reduced-motion: reduce) { .view > .tabs { animation: none !important; } .tab { transition: none; } }
.beat .meta { line-height: 1.4; }
.beat .whose { display: block; overflow: hidden; text-overflow: ellipsis; }
.unlocked .scene-stamp { position: absolute; z-index: 2; top: -1px; right: 0; margin: 0; padding: 1px 8px; font-size: 17px; line-height: 1.3; transform: rotate(4deg); }
.detail-page:has(.unlocked) { margin-top: 12px; }
.unlocked h3 { margin-bottom: 11px; }
.panel[data-fit] { padding-bottom: 12px; }
.panel[data-fit] header { padding-top: 6px; padding-bottom: 5px; }
.panel[data-fit] .identity { margin-top: 2px; }
.panel[data-fit] .detail-page { margin-top: 10px; }
.panel[data-fit] .bottom { bottom: -12px; margin-bottom: -12px; }
.panel[data-fit] .card.unlocked { padding-bottom: 0; }
.panel[data-fit] .unlocked h3 { margin-bottom: 6px; line-height: 1.3; }
.panel[data-fit] .unlocked .later { padding: 7px 0; line-height: 1.4; }
.panel[data-fit] .unlocked .cut .cut-title { padding: 2px 2px 4px; font-size: 21px; line-height: 1.4; }
.panel[data-fit] .unlocked .cut ~ .cut .cut-title::after { bottom: 4px; }
.panel[data-fit] .pager { padding-top: 2px; }
.panel:is([data-fit="2"], [data-fit="3"], [data-fit="4"]) .quote { font-size: 16px; line-height: 1.5; padding: 1px 0; margin-bottom: 2px; }
.panel:is([data-fit="2"], [data-fit="3"], [data-fit="4"]) .unlocked h3 { font-size: 26px; }
.panel:is([data-fit="3"], [data-fit="4"]) .quote { font-size: 14px; line-height: 1.4; }
.panel:is([data-fit="3"], [data-fit="4"]) .unlocked .cut .cut-title { font-size: 18px; line-height: 1.25; }
.panel[data-fit="4"] .quote-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.beat .meta, .fold, .pager .link, .detail-page > .link, .evidence-page > .link { font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 16px; line-height: 1.4; }
.beat .meta { line-height: 1.2; }
.fold { font-size: 17px; }
.heart-switch.off:hover .pulse, .heart-switch.off:focus-visible .pulse { color: #d99bb0; }
.fold { position: relative; min-width: 0; min-height: 0; margin-left: auto; margin-right: 4px; padding: 2px 4px 3px 20px; background: none; color: #5f4a69; border: 0; border-bottom: 2px solid #b99ac6; border-radius: 0 0 50% 40% / 0 0 6px 5px; transform: rotate(-2deg); transition: border-color 140ms ease, color 140ms ease; }
.fold::before { content: ''; position: absolute; inset: -12px -8px; }
.fold::after { content: '↶'; position: absolute; left: 0; top: -3px; font-size: 19px; color: #b99ac6; transition: transform 160ms ease, color 140ms ease; }
.fold:hover, .fold:focus-visible { background: none; color: #7a4a8c; border-color: #9a70ad; }
.fold:hover::after, .fold:focus-visible::after { color: #9a70ad; transform: translateX(-2px) rotate(-22deg); }
@media (prefers-reduced-motion: reduce) { .fold, .fold::after { transition: none; } }
.view h1 { position: relative; padding-right: 22px; }
.view h1::before { content: ''; position: absolute; left: -3px; right: 18px; bottom: -5px; height: 9px; border-bottom: 2.5px solid #dd8fab; border-radius: 50%; transform: rotate(-1.5deg); }
.view h1::after { content: '✦'; position: absolute; right: 0; top: -5px; font-size: 15px; color: #e0a13f; }
.beat { flex: none; width: 82px; max-width: none; justify-content: center; padding: 4px 8px 6px; border: 2.5px solid #fffefb; border-radius: 18px 15px 19px 14px; background: linear-gradient(160deg, #fdeff3, #f7d5e0); box-shadow: 0 0 0 .5px #cfb3b6, 1px 2px 3px #6b4c3838; transform: rotate(2deg); }
.beat .meta { text-align: center; }
.beat .heart-switch { width: 28px; height: 28px; min-width: 0; min-height: 0; }
.panel[data-fit] .beat { padding: 0 8px 2px; }
.identity p.who { position: relative; isolation: isolate; min-width: 0; margin-left: -3px; padding: 0 9px 0 5px; word-break: keep-all; overflow-wrap: anywhere; }
.identity p.who::before { content: ''; position: absolute; z-index: -1; left: 0; right: 0; bottom: 4px; height: 18px; background: #fbe08a; opacity: .62; clip-path: polygon(2% 30%, 25% 12%, 66% 22%, 98% 8%, 99.5% 45%, 98% 80%, 68% 78%, 33% 94%, 3% 86%, .5% 58%); }
@media (forced-colors: active) { .identity p.who::before { display: none; } }
.logs .row { transition: background-color 160ms ease, border-color 160ms ease; }
.logs .row::before { transition: color 160ms ease; }
.logs .row:hover, .logs .row:focus-visible { background-color: #fbdde5; border-color: #e6b3c1; }
.logs .row:hover::before, .logs .row:focus-visible::before { content: '♥'; color: #d9688a; }
@media (prefers-reduced-motion: reduce) { .logs .row, .logs .row::before { transition: none; } }
.beat .heart-switch { position: static; }
.heart-switch::before { content: ''; position: absolute; z-index: 1; inset: -2.5px; border-radius: 18px 15px 19px 14px; }
.heart-switch .pulse { position: relative; }
.heart-switch .pulse::after { content: ''; position: absolute; left: calc(50% - 15px); top: calc(50% - 1px); width: 30px; height: 2px; border-radius: 2px; background: #5a2f45; box-shadow: 0 0 0 1.5px #fbe3ea; transform: rotate(45deg) scaleX(0); transition: transform 160ms ease-out; }
.heart-switch:hover .pulse::after, .heart-switch:focus-visible .pulse::after, .heart-switch.off .pulse::after { transform: rotate(45deg) scaleX(1); }
.heart-switch.off:hover .pulse::after, .heart-switch.off:focus-visible .pulse::after { transform: rotate(45deg) scaleX(0); }
.beat { transition: transform 160ms ease, box-shadow 160ms ease; }
.beat:has(.heart-switch:hover) { transform: rotate(0deg) translateY(-1px); box-shadow: 0 0 0 .5px #cfb3b6, 2px 5px 6px #6b4c3838; }
.pager .link { position: relative; padding: 4px 6px; margin: 0 -4px; text-decoration: none; transition: color 160ms ease; }
.pager .link i { display: inline-block; font-style: normal; transition: transform 160ms ease; }
.pager .link::before { content: ''; position: absolute; z-index: -1; left: 2px; right: 2px; bottom: 6px; height: 11px; background: #f6b9cc; opacity: .6; clip-path: polygon(1% 28%, 40% 12%, 98% 6%, 99.5% 60%, 97% 84%, 45% 88%, 2% 94%, 0 60%); transform: scaleX(0); transform-origin: left; transition: transform 220ms ease-out; }
.pager .link { isolation: isolate; }
.pager .link[data-focus="prev"]::before { transform-origin: right; }
.pager .link:hover, .pager .link:focus-visible { color: #7f2f50; text-decoration: none; }
.pager .link:hover::before, .pager .link:focus-visible::before { transform: scaleX(1); }
.pager .link[data-focus="next"]:hover i, .pager .link[data-focus="next"]:focus-visible i { transform: translateX(4px); }
.pager .link[data-focus="prev"]:hover i, .pager .link[data-focus="prev"]:focus-visible i { transform: translateX(-4px); }
@media (prefers-reduced-motion: reduce) { .beat, .heart-switch .pulse::after, .pager .link, .pager .link i, .pager .link::before { transition: none; } }
.dock:has(.panel) > .toasts { position: absolute; z-index: 8; top: 7px; left: 38px; right: 12px; }
.dock:has(.panel) .toast { width: 100%; }
.toast { position: relative; padding: 11px 24px 14px 16px; background: linear-gradient(170deg, #fff4bf, #fbe7a0); border: 0; border-radius: 2px 3px 14px 2px; box-shadow: 2px 6px 12px #4a303a40; rotate: 1deg; }
.toast.unlock { background: linear-gradient(170deg, #fde3eb, #f6c3d3); border: 0; }
.toast::after { content: ''; position: absolute; right: 0; bottom: 0; width: 18px; height: 18px; background: linear-gradient(135deg, #0002, #fff9 45%, transparent 50%); border-radius: 0 0 14px; }
.toast:hover { box-shadow: 2px 9px 16px #4a303a4d; }
.panel > .empty { margin: auto; padding-bottom: 70px; text-align: center; font-size: 19px; line-height: 1.6; word-break: keep-all; }
.panel > .empty::before { content: '♡'; display: block; font-size: 52px; line-height: 1.2; color: #dd8fab; transform: rotate(-8deg); }
.tab .dot { top: -3px; right: -2px; box-shadow: 0 0 0 1.5px #fff8f2; }
@media (forced-colors: active) { .toast { border: 1px solid CanvasText; } }
.detail-page > .link + .card.unlocked .scene-stamp { top: -29px; }
.unlocked .cut ~ .cut .cut-title { padding-left: 14px; padding-right: 22px; font-size: 21px; }
.album { position: relative; height: 344px; margin-top: 4px; }
.photo { position: absolute; display: block; width: 116px; padding: 7px 7px 9px; background: #fffdf8; border: 1px solid #e0d4c9; border-radius: 1px; box-shadow: 2px 4px 6px #81645a2e; transform: rotate(var(--tilt)); transition: transform 180ms ease, box-shadow 180ms ease; }
.photo:nth-child(1) { --tilt: -4deg; left: 2px; top: 0; }
.photo:nth-child(2) { --tilt: 3.5deg; right: 2px; top: 14px; }
.photo:nth-child(3) { --tilt: -1.5deg; left: 58px; top: 172px; width: 134px; }
.of-1 .photo { --tilt: -3deg; left: calc(50% - 95px); top: 22px; width: 190px; padding: 10px 10px 13px; }
.of-1 .photo span { font-size: 25px; }
.of-1 .photo::before { left: calc(50% - 30px); width: 60px; height: 19px; top: -10px; }
.of-2 .photo { width: 138px; }
.of-2 .photo:nth-child(2) { top: 170px; }
.photo::before { content: ''; position: absolute; z-index: 1; top: -8px; left: calc(50% - 22px); width: 44px; height: 15px; background: repeating-linear-gradient(90deg, #e4b9bfcc 0 5px, #f3dadccc 5px 10px); transform: rotate(4deg); }
.photo:nth-child(2)::before { background: repeating-linear-gradient(90deg, #cfc4dbcc 0 5px, #e6deefcc 5px 10px); transform: rotate(-5deg); }
.photo:nth-child(3)::before { background: repeating-linear-gradient(90deg, #e5c7bdcc 0 5px, #f4e2cdcc 5px 10px); transform: rotate(3deg); }
.photo svg { display: block; width: 100%; background: #f8e6df; border: 1px solid #d9c4bf; }
.photo.blush svg { background: #f9dfe6; }
.photo.name svg { background: #e9e0f0; }
.photo span { display: block; margin-top: 7px; font-family: 'SJ Jangmi', 'Malgun Gothic', sans-serif; font-size: 20px; line-height: 1.3; text-align: center; color: #885c73; }
.photo .dot { position: absolute; top: -4px; right: -4px; width: 9px; height: 9px; margin: 0; background: #d64e82; box-shadow: 0 0 0 1.5px #fff8f2; }
.photo:hover, .photo:focus-visible { z-index: 2; transform: rotate(0deg) translateY(-3px) scale(1.04); box-shadow: 3px 9px 14px #81645a40; }
.speech .quote-text::before, .speech .quote-text::after { font-family: 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; font-size: .85em; }
@media (prefers-reduced-motion: reduce) { .photo { transition: none; } }
.photo small { display: block; margin: 1px -6px 0; font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-size: 11.5px; line-height: 1.35; text-align: center; white-space: nowrap; color: #93687c; }
.photo small b { font-weight: 400; color: #c0567f; }
.of-1 .photo small { font-size: 14px; }
.photo em { position: absolute; left: 10px; top: 10px; font-family: 'SJ Neuris', 'Malgun Gothic', sans-serif; font-style: normal; font-size: 11.5px; line-height: 1.2; color: #9c4a68; padding: 1px 4px; background: #fffdf8; border-radius: 2px; box-shadow: 0 1px 1.5px #81645a33; }
.of-1 .photo em { left: 16px; top: 16px; font-size: 16px; padding: 1px 6px; }
.of-2 .photo em { font-size: 13px; }
@media (max-height: 712px) { .photo small { font-size: 12.5px; } }
@media (max-height: 712px) { .album { zoom: .8; } }
.observation .ai-link { width: 100%; margin-top: 6px; padding: 6px 0; text-align: center; font-size: 16px; line-height: 1.4; }
.ai-page p { margin: 0 0 8px; font: 13px/1.65 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; color: #5b4650; word-break: keep-all; }
.ai-page .ai-note { color: #963B57; }
.ai-code { display: block; margin: 6px 0 8px; font: 700 13px/1.6 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; color: #5b4650; }
.ai-code input { display: block; box-sizing: border-box; width: 100%; min-height: 38px; margin-top: 4px; padding: 0 10px; font: 14px 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; color: #3d2b34; background: #fffdfa; border: 1px solid #bda3a8; border-radius: 8px; }
.ai-page .save { width: 100%; min-height: 40px; }
.ai-page .save:disabled { opacity: .55; }
.beat .bpm { font-size: 28px; line-height: 1.1; }
.beat { transition: transform 160ms ease, box-shadow 160ms ease, background-color 600ms ease; }
.beat.warm { background: linear-gradient(160deg, #fde3eb, #f3b9cd); }
.beat.warm .bpm { color: #a03a62; }
.beat.hot { background: linear-gradient(160deg, #fbcfdd, #ea8fb0); box-shadow: 0 0 0 .5px #cfb3b6, 0 0 12px #e8769f88, 1px 2px 3px #6b4c3838; }
.beat.hot .bpm, .beat.hot .meta { color: #7d1f45; }
.beat.hot .heart-switch .pulse { color: #c92f66; }
.pulse.live { animation: live var(--period, 800ms) ease-in-out var(--since, 0ms) infinite; }
@keyframes live { 0%, 45%, 100% { transform: scale(1); } 20% { transform: scale(1.16); } }
.change { position: absolute; z-index: 2; top: -13px; left: -14px; padding: 0 7px; border-radius: 11px; background: #8d7f88; color: #fff; font: 700 13px/22px 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif; pointer-events: none; animation: change 450ms ease-out var(--since, 0ms) both; }
.change.up { background: #c22f65; }
@keyframes change { 0% { opacity: 0; transform: translateY(8px) scale(.7); } 60% { opacity: 1; transform: translateY(-2px) scale(1.12); } }
@media (prefers-reduced-motion: reduce) { .change, .pulse.live { animation: none !important; } .beat { transition: none; } }
`,
});
