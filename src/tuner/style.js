// All styles for the walkthrough. `.tx` is the Tuner window, `.txa` everything around it.
export const css = `
.txa{--lime:#97d700;--bg:#0e1116;--card:#171b22;--line:#2a303a;--ink:#eef1f5;--dim:#a3abb8;position:relative;display:grid;grid-template-columns:minmax(330px,38%) minmax(0,1fr);height:100%;min-height:0;background:var(--bg);color:var(--ink);font:15px/1.5 "Open Sans","Segoe UI",system-ui,sans-serif;overflow:hidden}
.txa *{box-sizing:border-box}
.txa button,.txa input,.txa select{font:inherit;color:inherit}
.txa button{cursor:pointer;border:0;background:none;padding:0;text-align:inherit}
.txa :focus-visible{outline:2px solid #7cc4ff;outline-offset:1px}
.txa .sp{flex:1}
.txa .left{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line)}
.txa .scene{position:relative;flex:1;min-height:0;overflow:hidden;background:#1a1d22}
.txa .glb{position:absolute;inset:0}
.txa .tx-gl{display:block;width:100%;height:100%;touch-action:none}
.txa .labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.txa .tag{position:absolute;left:0;top:0;padding:2px 8px;border-radius:5px;background:rgba(12,15,20,.86);border:1px solid #47505e;font-size:12px;font-weight:600;white-space:nowrap}
.txa .tag.on{border-color:var(--lime)}.txa .tag.hot{background:#ff9412;border-color:#ff9412;color:#111}
.txa .wkey{position:absolute;left:10px;top:52px;padding:8px 11px;border-radius:7px;background:rgba(12,15,20,.86);font-size:12px;line-height:1.7}
.txa .wkey i{display:inline-block;width:20px;height:5px;border-radius:3px;margin-right:7px;vertical-align:middle;border:1px solid rgba(255,255,255,.35)}
.txa .tools3{position:absolute;left:10px;right:10px;top:10px;display:flex;gap:5px;pointer-events:none}
.txa .tools3 button{pointer-events:auto;background:rgba(12,15,20,.78);border:1px solid #3b4350;border-radius:6px;height:32px}
.txa .tools3 .vb{padding:0 10px;font-size:12.5px;font-weight:600}
.txa .tools3 .ic{width:32px;display:grid;place-items:center}.txa .tools3 .on{color:#111;background:var(--lime)}
.txa .hands{position:absolute;left:10px;right:10px;bottom:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px;border-radius:9px;background:rgba(12,15,20,.86);border:1px solid #4a5361;font-size:13px}
.txa .hands.off{display:none}
.txa .hl{display:flex;gap:5px;align-items:center;font-weight:700;color:#ffd48a}
.txa .hb{padding:6px 11px;border-radius:6px;background:#ffd48a;color:#1c1503;font-weight:650}.txa .hb.on{background:#ff9412}
@media(max-width:560px){.txa .tools3{flex-wrap:wrap}.txa .tools3 .sp{display:none}.txa.placing .hl{display:none}}
.txa .tools3 .vb.on{background:#ffd48a;color:#1c1503}
.txa .hg{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.txa .hr{display:flex;gap:9px;align-items:center;flex:1;min-width:220px}.txa .hr input{flex:1;accent-color:#ffd48a;min-width:80px}.txa .hr b{min-width:44px}
.txa .pad{width:88px;height:88px;border-radius:50%;background:radial-gradient(#2c333e,#171b22);border:2px solid #ffd48a;display:grid;place-items:center;touch-action:none;cursor:grab}
.txa .pad i{width:34px;height:34px;border-radius:50%;background:#ffd48a}
.txa .loading{position:absolute;inset:0;display:grid;place-content:center;gap:9px;text-align:center;background:#12151b;padding:24px}
.txa .prog{height:6px;border-radius:3px;background:#363b45;overflow:hidden;min-width:120px}.txa .prog i{display:block;height:100%;width:0;background:var(--lime)}
.txa .ds{display:flex;align-items:center;gap:9px;padding:8px 12px;background:#23272f;border-block:1px solid var(--line);font-size:13px;flex-wrap:wrap}
.txa .dsn{font-size:12.5px;color:var(--dim)}
.txa .de,.txa .dd2{padding:5px 14px;border-radius:5px;background:#363c47;font-weight:700}
.txa .de.on{background:#19b34a;color:#fff}.txa .dd2.on{background:#c62a22;color:#fff}
.txa .lamp{display:flex;gap:5px;align-items:center;color:var(--dim)}.txa .lamp i{width:12px;height:12px;border-radius:3px;background:#d3382e}.txa .lamp.ok i{background:#2bd45b}
.txa .volt{margin-left:auto;font-weight:700;font-variant-numeric:tabular-nums}
.txa .guide{padding:12px 16px;background:var(--card);display:flex;flex-direction:column;gap:9px;height:clamp(232px,30%,290px)}
.txa .guide header{display:flex;gap:10px;align-items:center;color:var(--dim);font-size:13px;white-space:nowrap}
.txa .guide select{flex:1;min-width:0;padding:6px 8px;border-radius:6px;background:#232934;border:1px solid #3b4350;font-weight:650;color:var(--ink)}
.txa .bar{height:4px;border-radius:2px;background:#2b323d;flex:none}.txa .bar i{display:block;height:100%;background:var(--lime);border-radius:2px;transition:width .3s}
.txa .say{flex:1;overflow:auto;min-height:0}.txa .guide p{margin:0 0 7px;font-size:16px}.txa .guide .goal{display:block;color:var(--lime);font-size:13px;font-weight:600;margin-bottom:3px}
.txa .guide .why{font-size:13.5px;color:var(--dim);border-left:3px solid #47505e;padding-left:9px}
.txa .okc{color:var(--lime);font-weight:700}
.txa .guide code{background:#262d38;padding:1px 5px;border-radius:4px;border:0;color:inherit}
.txa .guide footer{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.txa .gbn{padding:7px 14px;border-radius:7px;background:#2a313c;font-weight:650;font-size:14px}.txa .gbn.go{background:var(--lime);color:#111}.txa .gbn.on{background:#ffd48a;color:#1c1503}.txa .gbn.off{opacity:.35;pointer-events:none}
.txa .right{min-width:0;min-height:0;padding:10px;background:#0a0c10}
.txa .win{width:100%;height:100%;overflow:hidden;border-radius:9px;position:relative}
.txa .win.tight{overflow:auto}
.txa .win-in{transform-origin:0 0}
.txa .ring{position:absolute;display:none;border:3px solid var(--lime);border-radius:8px;pointer-events:none;z-index:8;box-shadow:0 0 0 3px rgba(151,215,0,.28),0 0 22px rgba(151,215,0,.5)}
.txa .ring.on{display:block;animation:txring 1.3s ease-in-out infinite}
@keyframes txring{50%{box-shadow:0 0 0 7px rgba(151,215,0,.12),0 0 30px rgba(151,215,0,.65)}}
.txa .cur{position:absolute;left:-3px;top:-2px;z-index:9;pointer-events:none;opacity:0;transition:opacity .2s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}.txa .cur.on{opacity:1}
.txa .cur svg{display:block;transition:transform .1s;transform-origin:3px 2px}.txa .cur.tap svg{transform:scale(.8)}
.txa.big{grid-template-columns:62% minmax(0,1fr)}
@media(prefers-reduced-motion:reduce){.txa .ring.on{animation:none}}
@media(max-width:1080px){.txa,.txa.big{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow:auto;height:100%;align-content:start}.txa .left{border:0;display:contents}.txa .scene{order:1;height:29vh;min-height:210px}.txa.big .scene,.txa.placing .scene{height:62vh}.txa .ds{order:2;padding:6px 10px}.txa .dsn{display:none}.txa .guide{height:auto;order:3;padding:9px 12px;gap:7px}.txa .guide p{font-size:15px}.txa .guide header{gap:7px;font-size:12px}.txa .right{order:4;height:auto;padding:5px}.txa .win{height:auto}.txa .tools3 .vb{padding:0 8px;font-size:12px}}

/* The guidebook's own stylesheet also has .row, .card, .tabs, .prose tables and lists */
.txa .row{margin:0;flex-wrap:nowrap}.txa .card{display:block;box-shadow:none;overflow:visible}.txa .tabs{overflow:visible;font-weight:inherit;color:inherit;margin:0}.txa ul,.txa ol{margin:6px 0 10px}.txa li+li{margin-top:0}.txa label{margin:0}.txa thead tr{border:0}.txa table{overflow:visible}.txa pre{box-shadow:none}.txa a{color:inherit}.txa .tx a.lk{color:#8fd0ff}

.tx{--g1:#1c1b1f;--g2:#141317;--g3:#2b2a30;--tl:#3d3c44;position:relative;width:100%;height:100%;display:flex;flex-direction:column;background:#000;color:#f1f1f3;font:14px/1.4 "Open Sans","Segoe UI",system-ui,sans-serif;overflow:hidden;user-select:none}
.tx.light{--g1:#f6f6f8;--g2:#e9e9ee;--g3:#dedee6;--tl:#b9b9c4;background:#cfcfd8;color:#17171b}
.tx svg{display:block;flex:none}
.tx h1,.tx h2,.tx h3,.tx h4,.tx p{margin:0;color:inherit;font-family:inherit}.tx h1{font-size:25px;font-weight:600}.tx h2{font-size:19px;margin:12px 0 4px}.tx h3{font-size:16.5px;margin:0 0 6px}.tx h4{font-size:14px;margin:8px 0 4px}.tx p{margin-bottom:6px}
.tx small{font-size:12px;color:#b9b9c2}.tx.light small{color:#55555f}
.tx table{display:table;border-collapse:collapse;margin:0;font-size:13px}.tx tr,.tx tr:nth-child(2n){background:none;border:0}.tx th,.tx td{border:1px solid var(--tl);padding:4px 9px;text-align:left}
.tx .row{display:flex;gap:8px;align-items:center}.tx .grow{flex:1;min-width:0}.tx .full{width:100%}
.tx .good{color:#8ee07a}.tx .warn{color:#ffc53d}.tx .dim{color:#a2a1ab}.tx .ctr{display:grid;place-items:center}.tx.light .good{color:#1d7a1d}.tx.light .warn{color:#8a5b00}
.tx .scroll{overflow:auto;min-height:0}
.tx .scroll::-webkit-scrollbar,.tx .tx-page::-webkit-scrollbar,.tx pre::-webkit-scrollbar{width:9px;height:9px}.tx ::-webkit-scrollbar-thumb{background:#55545e;border-radius:5px}
.tx-bar{display:flex;gap:11px;align-items:center;height:32px;padding:0 10px;background:var(--g1);font-size:12.5px}.tx-mark{font-size:10px;color:var(--lime);letter-spacing:.06em}.tx-win{letter-spacing:.2em;font-size:12px}
.tx-line{height:4px;background:#e0261b}.tx-line.ok{background:#2fd22b}
.tx-main{flex:1;display:flex;min-height:0}
.tx-foot{display:flex;gap:9px;align-items:center;height:25px;padding:0 12px;font-size:12.5px;background:#000;color:#f1f1f3}.tx-foot .good{color:#8ee07a}
.tx-rail{width:44px;flex:none;background:var(--g1);display:flex;flex-direction:column;padding-top:4px;overflow:hidden}.tx-rail.open{width:196px}
.tx .ri{display:flex;gap:13px;align-items:center;height:38px;padding:0 12px;width:100%;border-left:3px solid transparent;font-size:13.5px;white-space:nowrap}.tx .ri:hover{background:var(--g3)}.tx .ri.on{border-left-color:#ff6a42;background:var(--g3)}
.tx-net{margin-top:auto;padding:10px;display:flex;flex-direction:column;gap:6px;font-size:13px;border-top:1px solid var(--tl)}
.tx .ipbox{border:2px solid var(--lime);border-radius:5px;gap:0;padding-right:3px}.tx .ipbox .in{border:0;background:none;width:100%;min-width:0}
.tx-page{flex:1;min-width:0;overflow:auto;background:var(--g1);border-left:6px solid #000;position:relative}
.tx .ic{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:5px;flex:none}.tx .ic:hover{background:var(--g3)}.tx .ic.big{width:38px;height:38px}.tx .ic.big svg{width:25px;height:25px}.tx .ic.sm{width:22px;height:22px}.tx .ic.on{border-right:2px solid var(--lime);border-radius:0}.tx .ic.off{opacity:.35}.tx .ic.hot{background:#ffa52e;color:#111}
.tx .b{display:inline-flex;justify-content:center;align-items:center;gap:7px;padding:7px 14px;border-radius:5px;background:var(--g3);border:1px solid var(--tl);white-space:nowrap;text-align:center}.tx .b:hover{filter:brightness(1.18)}.tx .b.sm{padding:4px 9px;font-size:12.5px}.tx .b.full{display:flex}
.tx .b.lime{background:var(--lime);border-color:var(--lime);color:#111}.tx .b.red{background:#e81610;border-color:#e81610;color:#fff}.tx .b.gold{border:2px solid #ffd21f}.tx .b.hot{background:#ffa52e;color:#111}.tx .b.good{border-color:#2fd22b}.tx .b.warn{border-color:#ffc53d}
.tx .in{height:32px;padding:0 9px;background:var(--g3);border:0;border-bottom:1px solid #8b8a94;border-radius:4px;width:auto;display:inline-flex;align-items:center;user-select:text;min-width:0}
.tx .dd{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 9px;background:var(--g3);border:1px solid var(--tl);border-radius:4px;white-space:nowrap;min-width:0}.tx .dd span{flex:1;overflow:hidden;text-overflow:ellipsis}.tx .dd.full{display:flex;width:100%}
.tx-pop{position:absolute;z-index:6;overflow:auto;background:#2f2e35;border:1px solid #57565f;border-radius:6px;box-shadow:0 12px 34px rgba(0,0,0,.65);padding:4px;color:#f1f1f3}.tx-pop button{display:block;width:100%;padding:7px 11px;border-radius:4px;white-space:nowrap}.tx-pop button:hover{background:#45444d}.tx-pop .on{box-shadow:inset 3px 0 var(--lime)}
.tx .ck{display:inline-grid;place-items:center;width:18px;height:18px;border:1.5px solid #b9b9c2;border-radius:4px;flex:none}.tx .ck.on{background:#fff;color:#111;border-color:#fff}.tx.light .ck.on{background:#222;color:#fff}
.tx .tg{width:40px;height:20px;border-radius:10px;border:1.5px solid #b9b9c2;padding:2px;flex:none}.tx .tg i{display:block;width:13px;height:13px;border-radius:50%;background:#b9b9c2;transition:transform .15s}.tx .tg.on{background:var(--lime);border-color:var(--lime)}.tx .tg.on i{transform:translateX(20px);background:#111}
.tx .chip{font-size:11px;font-weight:800;padding:2px 6px;border-radius:4px;background:#fff;color:#555;border:2px solid #9a9aa3;letter-spacing:.03em}.tx .chip.pro{border-color:var(--lime);color:#223300}.tx .chip.fd{border-color:#2fd22b;color:#0b5d0b;font-style:italic}
.tx .lk{color:#8fd0ff;text-decoration:underline;text-underline-offset:2px}.tx.light .lk{color:#0b56a0}
.tx .tabs{display:flex;gap:2px;padding:0 6px;flex:none}.tx .tabs button{display:flex;gap:8px;align-items:center;justify-content:center;padding:10px 13px;border-bottom:2px solid transparent;font-weight:600}.tx .tabs .on{border-bottom-color:var(--lime)}
.tx .dbar{display:flex;align-items:center;gap:4px;padding:9px 14px;position:sticky;top:0;background:var(--g1);z-index:2}
.tx .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:10px;padding:6px 14px 16px}
.tx .card{border:2px solid #0d8a1c;border-radius:5px;padding:7px 9px;cursor:pointer;background:var(--g1);transition:background .12s}.tx .card:hover{background:var(--g3)}.tx .card.yellow{border-color:#f0c020}.tx .card.red{border-color:#ff2a1c}.tx .card.purple{border-color:#8f6be8}
.tx .card header,.tx .card footer{display:flex;gap:6px;align-items:center;font-size:12.5px}.tx .card .mid{display:flex;gap:11px;align-items:center;min-height:80px}.tx .card .mid b{display:block;font-size:17px;font-weight:600}.tx .card .mid span{display:block;font-size:13px}.tx .card.red .note{color:#ff8078}.tx img{background:none;object-fit:contain;max-width:100%}
.tx .dg{width:100%}.tx .dg tr{border-left:4px solid transparent}.tx .dg tr.green{border-left-color:#0d8a1c}.tx .dg tr.yellow{border-left-color:#f0c020}.tx .dg tr.red{border-left-color:#ff2a1c}.tx .dg th[data-t]{cursor:pointer}.tx .dg .prog{min-width:130px}.tx .dg .on{background:var(--g3)}
.tx .nodev{max-width:560px;margin:70px auto;padding:22px;border:1px solid var(--tl);border-radius:8px;display:flex;flex-direction:column;gap:15px}.tx .nodev h2{margin:0}.tx .st>i,.tx .nodev i{flex:none;width:14px;height:14px;border-radius:50%;margin-top:4px;background:#ff2a1c}.tx .nodev i.g{background:#2fd22b}.tx div.st{display:flex;gap:11px}.tx div.st b,.tx div.st small{display:block}
.tx .dev{position:absolute;inset:0;display:grid;grid-template-columns:clamp(268px,32%,330px) 1fr;grid-template-rows:minmax(0,1fr) 224px;column-gap:6px;row-gap:6px;background:#000}
.tx .dl,.tx .dr,.tx .low{background:var(--g1);min-height:0;min-width:0;display:flex;flex-direction:column}.tx .dl{grid-row:1/3}.tx .dl>.scroll,.tx .dr>.scroll{flex:1;padding:10px 12px}
.tx .dl .tabs button{padding:10px 9px}
.tx .low{flex-direction:row}.tx .lowwrap{display:flex;gap:6px;min-height:0;min-width:0}.tx .lowwrap .low{flex:1}.tx .mdevs{width:124px;background:var(--g1);padding:6px;flex:none}
.tx .lt{display:flex;flex-direction:column;gap:9px;padding:9px 6px}.tx .lt .ic{width:32px;height:32px}
.tx .info{display:flex;flex-direction:column;gap:9px}.tx .info .top{display:flex;gap:9px;align-items:center}.tx .info .top b{font-size:17px;display:block}.tx .info .top span{display:block;font-size:12.5px}.tx .info .top>div:nth-child(2){flex:1;min-width:0}.tx .qr{flex:none}.tx .lb{font-size:16px;min-width:54px}.tx .info .note{color:#ffc53d;margin:0}.tx .info .note.red{color:#ff8078}
.tx .facts{display:grid;gap:3px;font-size:12px;border-top:1px solid #8b8a94;padding-top:8px;overflow-wrap:anywhere}
.tx .stest h1{margin:9px 0;color:#c3c3cb;font-size:29px}.tx.light .stest h1{color:#333}.tx .row.lime-row{flex-wrap:wrap}.tx .shaftbox{width:66px;height:66px;border-radius:50%;background:#000;display:grid;place-items:center}.tx .shaft{width:42px;height:42px;background:#a7a7ad;clip-path:polygon(50% 0,60% 18%,79% 9%,78% 30%,100% 34%,86% 50%,100% 66%,78% 70%,79% 91%,60% 82%,50% 100%,40% 82%,21% 91%,22% 70%,0 66%,14% 50%,0 34%,22% 30%,21% 9%,40% 18%)}
.tx .leds{display:flex;gap:28px;padding:5px}.tx .led{width:21px;height:21px;border-radius:50%;background:#08080a;border:1px solid #555}
.tx .cal ol,.tx .dlg ol,.tx .tut ol{margin:6px 0 10px;padding-left:22px}
.tx .ctl{display:flex;flex-direction:column;gap:8px}.tx .ctl h3{border-bottom:1px solid var(--tl);padding:9px 0 5px;margin:0}.tx .ctl h3 small{display:block;font-weight:400}.tx .lock{display:flex;gap:7px;font-size:12px;color:#ffc53d;margin:0}.tx.light .lock{color:#8a5b00}
.tx .enable{width:100%;padding:11px;border-radius:5px;background:#f00;color:#fff;font-weight:800;text-align:center}.tx .enable.on{background:#1f9d2f}
.tx .desc{background:#4b3a93;color:#fff;border-radius:4px;padding:7px 9px;font-size:12.5px}.tx .fold{display:flex;align-items:center;gap:7px;border:1px solid var(--tl);border-radius:4px;padding:7px 9px;width:100%}
.tx .gen{border:1px solid var(--tl);border-radius:4px;padding:8px 9px;display:flex;flex-direction:column;gap:7px;font-size:13px}.tx .gen .in{height:27px;padding:0 5px}.tx input[type=range]{width:100%;accent-color:#e8e8ee;margin:3px 0}.tx.light input[type=range]{accent-color:#333}.tx .pre{gap:6px;align-items:flex-start}.tx .pre .row{gap:3px}.tx .pre .b{padding:4px 6px}.tx .pre .in{width:38px!important}
.tx input[type=color]{width:46px;height:25px;padding:1px;border:1px solid var(--tl);background:none;border-radius:4px}
.tx .strip{display:flex;gap:2px;background:#050506;padding:7px;border-radius:5px}.tx .strip i{flex:1;height:16px;border-radius:3px}
.tx pre{margin:0;padding:10px;background:#0d0d11;color:#d7e6c0;border-radius:5px;font:12px/1.5 ui-monospace,Consolas,monospace;white-space:pre;overflow:auto;user-select:text}.tx .code{max-height:330px}
.tx .srch{position:sticky;top:-10px;background:var(--g1);padding:2px 0 6px;z-index:1}.tx .sg{display:flex;gap:6px;align-items:center;min-height:27px;padding:2px;font-size:12.5px;width:100%}.tx .sg small{display:block;font-size:10.5px;line-height:1.1}.tx .sg.fold{border:0}.tx .deep{padding-left:18px}.tx .sg>div{min-width:0;overflow-wrap:anywhere}
.tx .plot{flex:1;display:flex;flex-direction:column;min-height:0}.tx .pbar{display:flex;gap:6px;align-items:center;padding:7px 8px;font-size:12px;flex-wrap:wrap}.tx .pbar .b{padding:5px 8px;font-size:12px}.tx .pbar .in{height:26px;padding:0 5px}.tx .plotcv{flex:1;min-height:0;width:100%;height:100%;touch-action:none;cursor:crosshair}.tx .plot .plotcv{height:0}
.tx .cfg{flex:1;display:grid;grid-template-columns:196px 1fr;gap:8px;min-width:0;min-height:0;padding:8px 8px 8px 0}.tx .cl{display:flex;flex-direction:column;border:1px solid var(--tl);border-radius:5px;padding:5px;min-height:0}.tx .cl .row{gap:2px}.tx .cl .in{height:27px}.tx .cl .ic{width:25px}.tx .cg{display:block;width:100%;padding:3px 7px;border-radius:3px;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tx .cg svg{display:inline;vertical-align:-2px}.tx .cg:hover,.tx .cg.on{background:var(--g3)}.tx .cg.on{box-shadow:inset 2px 0 var(--lime)}
.tx .cr{border:1px solid var(--tl);border-radius:5px;padding:7px}.tx .blue{background:#3f69d8;color:#fff;border-radius:4px;padding:5px 8px;margin-bottom:5px;font-size:12.5px}
.tx .fl{display:flex;gap:9px;align-items:center;position:relative;padding:3px 8px 3px 2px;font-size:13px}.tx .fl label{width:42%;margin:0}.tx .fl .in,.tx .fl .dd{height:28px}.tx .od{position:absolute;right:0;top:4px;width:7px;height:7px;border-radius:50%;background:#ffa52e}
.tx .ens{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0;min-height:0;padding:8px 8px 8px 0}.tx .elist,.tx .eopt{border:1px solid var(--tl);border-radius:5px;padding:5px 8px;min-height:0;min-width:0}.tx .eopt{display:flex;flex-direction:column}.tx .eopt.ctr{display:grid}.tx .eopt .tabs button{padding:5px 9px}.tx .eopt>.scroll{flex:1;padding-top:6px}.tx .grp{padding:3px 0;border-top:1px solid var(--tl);min-height:24px}.tx .es{display:flex;gap:7px;align-items:center;padding:3px 4px;border-radius:4px;font-size:12.5px;cursor:grab}.tx .es.on{background:var(--g3)}.tx .es>i{width:10px;height:10px;border-radius:3px;flex:none}.tx .es span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tx .ogrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;align-content:start}.tx .ogrid label{display:block;font-size:11.5px;margin:0}.tx .ogrid .in,.tx .ogrid .dd{height:26px;font-size:12.5px}
.tx-shade{position:absolute;inset:0;background:rgba(0,0,0,.55);display:grid;place-items:center;z-index:5}.tx .dlg{background:var(--g1);border:1px solid #57565f;border-radius:8px;padding:14px 17px;min-width:390px;max-width:760px;max-height:88%;overflow:auto;box-shadow:0 20px 60px #000;display:flex;flex-direction:column;gap:10px}.tx .dlg.wide{width:700px}.tx .dlg header{display:flex;align-items:center;gap:12px;font-size:17px}.tx .dlg header b{flex:1}.tx .dlg footer{display:flex;gap:8px;align-items:center}
.tx .two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.tx .two td{overflow-wrap:anywhere}.tx .two>div{display:flex;flex-direction:column;gap:8px}.tx .three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.tx .lrow{display:flex;gap:9px;padding:10px;border:1px solid var(--tl);border-radius:5px;width:100%}.tx .lrow.on{border-color:var(--lime)}.tx .warntext{color:#ffc53d}.tx.light .warntext{color:#8a5b00}
.tx .li{padding:4px 6px;border-bottom:1px solid var(--tl);font-size:13px}
.tx-toast{position:absolute;left:50%;bottom:38px;transform:translateX(-50%);z-index:7;background:#33323a;color:#fff;border:1px solid var(--lime);border-radius:6px;padding:9px 16px;max-width:76%;box-shadow:0 8px 26px #000;pointer-events:none}.tx-toast.bad{border-color:#ffa52e}
.tx .panel{border:1px solid var(--tl);border-radius:6px;padding:10px 12px;background:var(--g2)}.tx .goldbox{border:2px solid #ffd21f;color:#ffd21f;font-size:13px}.tx.light .goldbox{color:#6d5200}
.tx .mech{height:100%;display:flex;flex-direction:column}.tx .mtabs{display:flex;background:#000;flex:none}.tx .mtabs button{padding:9px 34px;color:#fff;font-weight:700}.tx .mtabs .on{background:#577d08}
.tx .swc{display:grid;grid-template-columns:240px minmax(340px,430px) 1fr;gap:12px;padding:14px;align-items:start}.tx .map{display:grid;place-items:center;min-height:220px}
.tx .typepic{width:min(100%,300px);max-height:250px;margin-bottom:10px}.tx .chs{position:relative;background:#3f5c08;border:4px solid var(--lime);border-radius:8px;color:#0b1000;display:grid;place-items:center;font-weight:800;letter-spacing:.14em;margin:4px auto}.tx .chs>span{position:absolute;top:8%;font-size:10px;color:#dff3a8}.tx .md{position:absolute;width:26%;height:26%;border-radius:6px;background:#0e0f12;display:grid;place-items:center;border:2px solid #ffd21f}.tx .md.ok{border-color:#2fd22b}.tx .md.on{box-shadow:0 0 0 3px #fff}.tx .FL{left:2%;top:2%}.tx .FR{right:2%;top:2%}.tx .BL{left:2%;bottom:2%}.tx .BR{right:2%;bottom:2%}
.tx .whl{display:block;width:30%;height:70%;background:#8b8d94;border-radius:3px;position:relative}.tx .whl u{position:absolute;right:-60%;top:28%;width:45%;height:44%;background:#ffd21f;border-radius:2px}
.tx .swm{display:grid;grid-template-columns:190px 1fr 208px;gap:12px;padding:12px;position:relative;flex:1;min-height:440px}.tx .corner{position:absolute;right:10px;top:4px;display:flex;gap:3px;z-index:1}.tx .c1,.tx .c3{display:flex;flex-direction:column;gap:10px}.tx .c3{padding-top:36px}.tx .c1 .panel,.tx .c3 .panel{display:flex;flex-direction:column;gap:5px;font-size:13px}
.tx .c2{position:relative;display:grid;place-items:center;min-width:0}.tx .modpic{width:min(100%,460px);max-height:400px}.tx .enc{position:absolute;left:0;top:0}.tx .mot{position:absolute;right:0;bottom:0}.tx .c2 .panel{z-index:1;display:flex;flex-direction:column;gap:5px}
.tx .swv{display:grid;grid-template-columns:auto 1fr;gap:26px;padding:16px;position:relative}.tx .vr{padding-top:26px;display:flex;flex-direction:column;gap:8px;min-width:0}
.tx .ev{padding:0 12px 12px;display:flex;flex-direction:column;flex:1;min-height:0}.tx .steps{padding:9px 0}.tx .steps button:not(.b){font-size:17px;font-weight:600}.tx .steps .on{text-decoration:underline;text-underline-offset:5px}
.tx .ev1{display:grid;grid-template-columns:230px 1fr;gap:12px;flex:1}.tx .evpic{max-height:440px}.tx .ev1>div:last-child,.tx .ev2>div,.tx .ev4>div:last-child{display:flex;flex-direction:column;gap:11px}.tx .gb{flex:1;padding:10px;border-radius:6px;border:1px solid transparent;text-align:center}.tx .gb.on{border-color:#ff6a42}.tx .gb>i{display:block;width:16px;height:16px;border-radius:50%;border:2px solid #aaa}.tx .gb.on>i{border:5px solid #ff6a42}.tx .gb div{display:flex;justify-content:center}.tx .nums{align-items:flex-end;gap:16px}.tx .nums label{display:block;font-size:13px}
.tx .ev2{display:grid;grid-template-columns:1fr 1.45fr;gap:12px}
.tx .ev3{display:grid;grid-template-columns:172px 196px 1fr;gap:8px;flex:1;min-height:0}.tx .ev3>.panel{display:flex;flex-direction:column;gap:3px;min-height:0;padding:8px}.tx .ev3 .fl label{flex:1;width:auto;font-size:12.5px;line-height:1.2}.tx .ev3 .fl .in{height:25px;padding:0 5px}.tx .sp1{gap:3px;border:1px solid var(--tl);border-radius:4px;padding:3px 5px;font-size:13px}.tx .sp1>span{flex:1}.tx .sp1 .in{height:25px;padding:0 5px}
.tx .trkbox{flex:1;display:grid;place-items:center;padding:14px;min-height:120px}.tx .trk{position:relative;width:26px;height:100%;cursor:pointer;background:linear-gradient(#000,#000) center/4px 100% no-repeat,linear-gradient(#000,#000) top/100% 3px no-repeat,linear-gradient(#000,#000) bottom/100% 3px no-repeat}.tx .trk i{position:absolute;left:50%;transform:translate(-50%,50%);border-radius:50%}.tx .hnd{width:17px;height:17px;background:#ffe81a}.tx .now{width:36px;height:9px;border-radius:3px!important;background:#97d700;opacity:.75}
.tx .evp{display:flex;flex-direction:column;gap:7px;min-width:0;min-height:0}.tx .evp .plot{background:var(--g1)}.tx .low.sub{height:158px;flex:none}.tx .low.sub .ens{padding:0}
.tx .ev4{display:grid;grid-template-columns:1fr 1.3fr;gap:12px;min-height:0;overflow:auto}.tx .ev4 .code{max-height:430px}.tx .ev4 .tabs{padding:0 0 6px}.tx .ev4 .tabs button{padding:6px 10px}
.tx .hist{display:grid;grid-template-columns:minmax(0,1fr) 262px;gap:12px;padding:0 14px 10px}.tx-page>div>h3,.tx-page>div>p{padding:0 14px}
.tx .ext{display:grid;grid-template-columns:330px 1fr;gap:10px;padding:12px}.tx .ext label,.tx .setp label{margin:0}.tx .ext>div>div{display:flex;flex-direction:column;gap:6px}.tx .names{height:104px;border:1px solid var(--tl);border-radius:4px;padding:6px;font-size:12.5px}
.tx .la{padding:10px 12px;display:flex;flex-direction:column;gap:9px;height:560px}.tx .lap{display:grid;grid-template-columns:250px 1fr;gap:9px;flex:1;min-height:0}
.tx .chirp{margin:14px;display:flex;flex-direction:column;gap:10px}.tx .roll{position:relative;height:120px;background:#0d0d11;border-radius:5px;overflow:hidden}.tx .roll i{position:absolute;height:11px;background:var(--lime);border-radius:3px}
.tx .prof,.tx .setp{display:grid;gap:10px;padding:14px;max-width:720px}.tx .setp .panel{display:flex;flex-direction:column;gap:5px}.tx .docp{display:grid;grid-template-columns:230px 1fr;gap:10px;padding:14px}.tx .docp a{color:#8fd0ff}
.tx .web{background:#fff;color:#111;color-scheme:light}.tx .web th,.tx .web td{border-color:#bbb}.tx .web .b{background:#e8e8ec;color:#111}.tx .url{flex:1;background:#ececf0;border-radius:14px;padding:5px 13px;font-size:13px}
`;
