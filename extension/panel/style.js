globalThis.SJ = Object.assign(globalThis.SJ || {}, {
  panelCss: `
:host { all: initial; }
* { box-sizing: border-box; }
.panel, .heart { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; font-family: '맑은 고딕', 'Malgun Gothic', system-ui, sans-serif; color: #302826; }
.panel { width: min(304px, calc(100vw - 32px)); max-height: min(680px, calc(100dvh - 32px)); overflow-y: auto; padding: 16px; background: #FCF9F3; border: 1px solid #E6DAD0; border-radius: 14px; font-size: 14px; line-height: 1.55; box-shadow: 0 6px 24px rgba(48, 40, 38, .14); }
.heart { width: 48px; height: 48px; border-radius: 50%; border: 1px solid #E6DAD0; background: #FCF9F3; color: #B7466D; font-size: 22px; cursor: pointer; }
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
.scan { padding: 6px 0; }
.scan .save { margin-top: 4px; }
.name { display: flex; gap: 8px; padding-top: 10px; }
.name input { flex: 1; min-width: 0; min-height: 32px; padding: 0 8px; font: inherit; color: inherit; background: #FFFDFA; border: 1px solid #E6DAD0; border-radius: 10px; }
`,
});
