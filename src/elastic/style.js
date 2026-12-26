// Everything around the Elastic window: the scene, the Driver Station, the guide and the practice laptop.
export const css = `
.exa{--hot:#ffc83d;--bg:#0e1116;--card:#171b22;--line:#2a303a;--ink:#eef1f5;--dim:#a3abb8;position:relative;display:grid;grid-template-columns:minmax(330px,37%) minmax(0,1fr);height:100%;min-height:0;background:var(--bg);color:var(--ink);font:15px/1.5 "Open Sans","Segoe UI",system-ui,sans-serif;overflow:hidden}
.exa.wide{grid-template-columns:minmax(300px,24%) minmax(0,1fr)}
.exa *{box-sizing:border-box}
.exa button,.exa input,.exa select{font:inherit;color:inherit}
.exa button{cursor:pointer;border:0;background:none;padding:0;text-align:inherit}
.exa :focus-visible{outline:2px solid #7cc4ff;outline-offset:1px}
.exa .sp{flex:1}
.exa p,.exa pre,.exa label,.exa ul{margin:0}
.exa a{color:#8fc7ff}
.exa .left{display:flex;flex-direction:column;min-height:0;min-width:0;border-right:1px solid var(--line)}
.exa .scene{position:relative;flex:1;min-height:0;overflow:hidden;background:#15181d}
.exa .glb{position:absolute;inset:0}.exa .glb canvas{display:block;width:100%;height:100%;touch-action:none}
.exa .loading{position:absolute;inset:0;display:grid;place-content:center;gap:9px;text-align:center;background:#12151b;padding:24px}
.exa .prog{height:6px;border-radius:3px;background:#363b45;overflow:hidden;min-width:120px}.exa .prog i{display:block;height:100%;width:0;background:var(--hot)}
.exa .views{position:absolute;left:10px;right:10px;top:10px;display:flex;gap:5px;flex-wrap:wrap;pointer-events:none}
.exa .views button{pointer-events:auto;padding:0 10px;height:30px;border-radius:6px;background:rgba(12,15,20,.8);border:1px solid #3b4350;font-size:12.5px;font-weight:600}.exa .views .on{background:var(--hot);border-color:var(--hot);color:#1c1503}
.exa .hands{position:absolute;left:10px;right:10px;bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;padding:7px 10px;border-radius:9px;background:rgba(12,15,20,.84);border:1px solid #3b4350}
.exa .hands button{padding:4px 10px;border-radius:5px;background:#2f3743;font-weight:600}.exa .hands .on{background:var(--hot);color:#1c1503}.exa .hands .bad{background:#c62a22;color:#fff}
.exa .pad{width:74px;height:74px;border-radius:50%;background:radial-gradient(#2c333e,#171b22);border:2px solid var(--hot);display:grid;place-items:center;touch-action:none;cursor:grab;flex:none}.exa .pad i{width:28px;height:28px;border-radius:50%;background:var(--hot)}
.exa .ds{display:flex;align-items:center;gap:7px 9px;padding:8px 12px;background:#23272f;border-block:1px solid var(--line);font-size:13px;flex-wrap:wrap}
.exa .ds>b{font-size:12.5px;color:var(--dim);font-weight:600}
.exa .seg{display:flex;border-radius:5px;overflow:hidden;background:#363c47}.exa .seg button{padding:5px 11px;font-weight:650}.exa .seg .on{background:#5a6373}.exa .seg .on.g{background:#19b34a}.exa .seg .on.r{background:#c62a22}.exa .seg .on.b{background:#2760c8}
.exa .lamp{display:flex;gap:5px;align-items:center;color:var(--dim)}.exa .lamp i{width:12px;height:12px;border-radius:3px;background:#d3382e}.exa .lamp.ok i{background:#2bd45b}
.exa .volt{margin-left:auto;font-weight:700;font-variant-numeric:tabular-nums}
.exa .guide{padding:12px 16px;background:var(--card);display:flex;flex-direction:column;gap:9px;height:clamp(262px,43%,440px)}
.exa .guide header{display:flex;gap:10px;align-items:center;color:var(--dim);font-size:13px;white-space:nowrap}
.exa .guide select{flex:1;min-width:0;padding:6px 8px;border-radius:6px;background:#232934;border:1px solid #3b4350;font-weight:650;color:var(--ink)}
.exa .bar{height:4px;border-radius:2px;background:#2b323d;flex:none}.exa .bar i{display:block;height:100%;background:var(--hot);border-radius:2px;transition:width .3s}
.exa .say{flex:1;overflow:auto;min-height:0;padding-right:4px}.exa .guide p{margin:0 0 8px;font-size:16px}
.exa .guide .goal{display:block;color:var(--hot);font-size:13px;font-weight:600;margin-bottom:3px}
.exa .guide .why{font-size:13.5px;color:var(--dim);border-left:3px solid #47505e;padding-left:9px}
.exa .guide pre{background:#0d1015;border:1px solid var(--line);border-radius:7px;padding:9px 11px;margin:0 0 8px;font:12.5px/1.5 ui-monospace,Consolas,monospace;overflow-x:auto;white-space:pre;color:#d9e1ec}
.exa pre i{font-style:normal}.exa .jc{color:#7f8b9b}.exa .js{color:#a9dc8b}.exa .jk{color:#ff9d7a}.exa .jt{color:#8fc7ff}.exa .jn{color:#f0c674}
.exa .okc{color:#7be08c;font-weight:700}
.exa .guide code{background:#262d38;padding:1px 5px;border-radius:4px;border:0;color:inherit;font-size:.92em}
.exa .guide footer{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.exa .gbn{padding:7px 14px;border-radius:7px;background:#2a313c;font-weight:650;font-size:14px}.exa .gbn.go{background:var(--hot);color:#1c1503}.exa .gbn.on{background:#d9e1ec;color:#111}.exa .gbn.off{opacity:.35;pointer-events:none}
.exa .kb{display:inline-flex;gap:5px;align-items:center;padding:6px 10px;margin:0 6px 8px 0;border-radius:8px;border:1px solid #4a5361;background:#232934;font-weight:650;font-size:13.5px}.exa .kb kbd{padding:1px 7px;border-radius:4px;border:1px solid #5d6776;border-bottom-width:3px;background:#12161c;color:inherit;font:600 12.5px ui-monospace,Consolas,monospace;box-shadow:none}
.exa .right{min-width:0;min-height:0;padding:10px;background:#0a0c10;overflow:hidden}
.exa .lap{position:relative;overflow:hidden;transform-origin:0 0;border-radius:10px;background:linear-gradient(160deg,#1d2b45,#0f1726 60%,#20304e);box-shadow:0 0 0 1px #2d3542}
.exa .app{position:absolute;left:0;top:0;overflow:hidden;background:#101418}.exa .app.small{box-shadow:0 14px 50px rgba(0,0,0,.65);outline:1px solid #46505f}.exa .app iframe{display:block;border:0;width:100%;height:100%}.exa .app.gone{display:none}
.exa .task{position:absolute;left:0;right:0;bottom:0;height:38px;background:#0b0f16;display:flex;align-items:center;gap:6px;padding:0 10px;font-size:14px}
.exa .task button{display:flex;gap:8px;align-items:center;height:30px;padding:0 12px;border-radius:5px;background:#1b222d;border-bottom:2px solid transparent;white-space:nowrap}.exa .task button.on{background:#2a3444;border-bottom-color:#6fb0ff}.exa .task button:disabled{opacity:.45;cursor:default}
.exa .task i.dot{width:10px;height:10px;border-radius:50%;background:#d3382e}.exa .task .on i.dot{background:#2bd45b}
.exa .dock{position:absolute;left:0;right:0;background:#2b2f37;border-top:2px solid #12151a;display:grid;grid-template-columns:auto auto 1fr auto;gap:0 26px;align-items:center;padding:12px 22px;font-size:15px}
.exa .dock .en{display:grid;gap:8px}.exa .dock .en button{width:120px;padding:9px;text-align:center;font-weight:750;border-radius:4px;background:#454b56}.exa .dock .en .on.g{background:#19b34a}.exa .dock .en .on.r{background:#c62a22}
.exa .dock .big{font-size:34px;font-weight:800;color:var(--hot);line-height:1}.exa .dock .st{font-size:21px;font-weight:700}.exa .dock small{color:var(--dim);display:block;font-size:13px}
.exa .closed{position:absolute;inset:0 0 38px;display:grid;place-content:center;justify-items:center;gap:12px;font-size:18px}
.exa .veil{position:absolute;inset:0;display:grid;place-content:center;gap:10px;background:#101418;font-size:18px;color:var(--dim);z-index:3;transition:opacity .25s}.exa .veil.off{opacity:0;pointer-events:none}
.exa .osw{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);width:560px;background:#f3f4f7;color:#171a20;border-radius:9px;box-shadow:0 24px 80px rgba(0,0,0,.7);z-index:4;font-size:15px;overflow:hidden}
.exa .osw h4{margin:0;padding:11px 16px;background:#e2e5ea;font-size:15px;color:inherit}.exa .osw .in{padding:14px 16px;display:grid;gap:10px}
.exa .osw .file{display:flex;gap:10px;padding:8px 10px;border-radius:5px;width:100%;border:1px solid #d3d7de;background:#fff}.exa .osw .file:hover,.exa .osw .file.on{background:#dcebff;border-color:#86b7ff}.exa .osw .file small{margin-left:auto;color:#5a6270}
.exa .osw input[type=text]{width:100%;padding:7px 9px;border:1px solid #9aa3b0;border-radius:4px;background:#fff;color:#111}
.exa .osw footer{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #d9dce2;align-items:center}.exa .osw footer button{padding:7px 18px;border-radius:5px;background:#dfe3e9;font-weight:600}.exa .osw footer .go{background:#1b6ce0;color:#fff}.exa .osw .lnk{background:none!important;color:#1558b8;padding:7px 0!important;text-decoration:underline}
.exa .ring{position:absolute;display:none;border:3px solid var(--hot);border-radius:8px;pointer-events:none;z-index:8;box-shadow:0 0 0 3px rgba(255,200,61,.28),0 0 22px rgba(255,200,61,.5)}
.exa .ring.on{display:block;animation:exring 1.3s ease-in-out infinite}
@keyframes exring{50%{box-shadow:0 0 0 7px rgba(255,200,61,.12),0 0 30px rgba(255,200,61,.65)}}
.exa .ring b{position:absolute;left:50%;top:calc(100% + 7px);transform:translateX(-50%);background:var(--hot);color:#1c1503;border-radius:5px;padding:2px 9px;font-size:13px;white-space:nowrap}.exa .ring.top b{top:auto;bottom:calc(100% + 7px)}.exa .ring b:empty{display:none}
.exa .cur{position:absolute;left:-3px;top:-2px;z-index:9;pointer-events:none;opacity:0;transition:opacity .2s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}.exa .cur.on{opacity:1}
.exa .cur svg{display:block;transition:transform .1s;transform-origin:3px 2px}.exa .cur.tap svg{transform:scale(.8)}.exa .cur.r::after{content:"right-click";position:absolute;left:22px;top:16px;background:var(--hot);color:#1c1503;font:700 12px system-ui;padding:2px 7px;border-radius:4px;white-space:nowrap}
@media(prefers-reduced-motion:reduce){.exa .ring.on{animation:none}}
@media(max-width:1080px){.exa,.exa.wide{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow:auto;align-content:start}.exa .left{border:0;display:contents}.exa .scene{order:4;height:42vh;min-height:230px}.exa .ds{order:2;padding:6px 10px}.exa .ds>b{display:none}.exa .guide{height:auto;order:1;padding:9px 12px;gap:7px;position:sticky;top:0;z-index:12;max-height:46vh}.exa .guide p{font-size:15px}.exa .guide header{font-size:12px}.exa .right{order:3;height:auto;padding:5px;overflow:auto}}
`;
