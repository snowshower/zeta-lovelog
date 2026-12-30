globalThis.SJ = Object.assign(globalThis.SJ || {}, {
  panelCss: `
:host { all: initial; }
* { box-sizing: border-box; }
.dock { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); pointer-events: none; }
.dock button, .panel { pointer-events: auto; }
.view { display: flex; min-height: 0; }
.dock { font-family: '맑은 고딕', 'Malgun Gothic', system-ui, sans-serif; color: #302826; }
.panel { width: min(304px, calc(100vw - 32px)); max-height: min(680px, calc(100dvh - 32px)); overflow-y: auto; padding: 16px; background: #FCF9F3; border: 1px solid #E6DAD0; border-radius: 14px; font-size: 14px; line-height: 1.55; box-shadow: 0 6px 24px rgba(48, 40, 38, .14); }
.heart { width: 48px; height: 48px; border-radius: 50%; border: 1px solid #E6DAD0; background: #FCF9F3; color: #B7466D; font-size: 22px; cursor: pointer; position: relative; }
.heart .dot { position: absolute; top: 6px; right: 6px; }
header { position: sticky; top: -16px; margin: -16px -16px 0; padding: 16px 16px 12px; background: #FCF9F3; display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E6DAD0; }
h1, h2, h3, p, ul { margin: 0; padding: 0; }
h1 { font-size: 18px; font-weight: 700; line-height: 1.3; }
h2 { font-size: 14px; font-weight: 700; }
h3 { font-size: 16px; font-weight: 700; margin: 4px 0 8px; }
section { margin-top: 16px; }
.who, .meta, .empty { font-size: 12px; color: #695A55; }
.empty { padding: 8px 0; }
button { font: inherit; color: inherit; cursor: pointer; }
select.who { font-family: inherit; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 6px; padding: 2px 4px; }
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
.glow { color: #E0709A; }
.first { animation: beat 650ms ease-in-out var(--since, 0ms) 1; }
.unlock.pulse { animation: beat 270ms ease-in-out var(--since, 0ms) 2; }
@keyframes beat { 50% { transform: scale(1.22); } }
.toast { display: block; width: min(304px, calc(100vw - 32px)); min-height: 44px; padding: 10px 12px; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 10px; text-align: left; box-shadow: 0 6px 24px rgba(48, 40, 38, .14); animation: rise 180ms ease-out; }
.toast span { display: block; }
.toast.unlock { background: #FFF1F6; border-color: #D994AC; }
.toast.unlock .meta { color: #78233F; }
.toast-title { font-size: 14px; font-weight: 700; }
.toast.unlock .toast-title { font-family: '바탕', Batang, Georgia, serif; font-size: 18px; color: #78233F; }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } }
.card.unlocked { position: relative; background: #FFF1F6; border: 3px double #D994AC; }
.unlocked > .meta, .later { color: #78233F; }
.unlocked h3 { font-family: '바탕', Batang, Georgia, serif; font-size: 22px; line-height: 1.35; color: #78233F; word-break: keep-all; }
.row.special { margin: 8px 0; padding: 10px 12px; background: #FFF1F6; border: 3px double #D994AC; border-radius: 10px; font-family: '바탕', Batang, Georgia, serif; font-size: 17px; font-weight: 700; line-height: 1.4; color: #78233F; word-break: keep-all; }
.row.scenes { min-height: 48px; padding: 8px 12px; font-size: 16px; }
.row.scenes > .meta { font-family: '맑은 고딕', 'Malgun Gothic', system-ui, sans-serif; font-weight: 400; white-space: nowrap; }
.logs { max-height: 176px; overflow-y: auto; }
.logs .row { height: 44px; }
.logs .row:focus-visible { outline-offset: -2px; }
.row.special:hover { border-color: #B7466D; }
.row.special .meta { color: #78233F; }
.row.special span > .meta { display: block; font-family: '맑은 고딕', 'Malgun Gothic', system-ui, sans-serif; font-weight: 400; }
.cut { padding: 14px 12px 8px; background: #FFFDFA; border: 1px solid #D994AC; }
.cut-title { margin-bottom: 8px; font-family: '바탕', Batang, Georgia, serif; font-size: 16px; font-weight: 700; color: #78233F; }
.later { display: flex; justify-content: center; gap: 8px; padding: 8px 0; font-size: 12px; }
.unlocked .cut + .meta { margin-top: 8px; }
.spark { position: absolute; font-style: normal; color: #B7466D; opacity: 0; animation: spark 600ms ease-out var(--since, 0ms) 1; }
.spark:nth-of-type(1) { top: 4px; right: 10px; font-size: 18px; }
.spark:nth-of-type(2) { bottom: 4px; left: 8px; font-size: 14px; }
@keyframes spark { 40% { opacity: 1; transform: scale(1.2); } }
@media (prefers-reduced-motion: reduce) { .pulse, .toast, .spark { animation: none !important; } }
.scan { padding: 6px 0; }
.scan .save { margin-top: 4px; }
.my-name { padding-top: 10px; overflow-wrap: anywhere; }
`,
});
