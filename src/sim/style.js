export default `
.fs{--bg:#0f172b;--bg2:#162140;--ln:#2a3860;--tx:#eef2fa;--mu:#a9b5d0;--ye:#fad117;--cy:#23c4e4;--ok:#3ecf7a;--bad:#ff6a57;--wa:#ffb340;position:relative;display:grid;grid-template-columns:372px minmax(0,1fr);grid-template-rows:52px minmax(0,1fr);height:100%;min-height:0;background:var(--bg);color:var(--tx);font:15px/1.45 'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;overflow:hidden;-webkit-tap-highlight-color:transparent}
.fs *{box-sizing:border-box}
.fs button,.fs select,.fs input{font:inherit;color:inherit}
.fs button{cursor:pointer}
.fs :focus-visible{outline:2px solid var(--ye);outline-offset:2px}
.fs h2,.fs h3{font-family:'Archivo',system-ui,sans-serif;font-stretch:88%;margin:0;letter-spacing:-.005em;color:var(--tx)}
.fs h2{font-size:1.25rem;line-height:1.2}.fs h3{font-size:1rem}
.fs p{margin:0 0 .6rem}
.fs-top{grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:0 10px;border-bottom:1px solid var(--ln);min-width:0}
.fs-scene{flex:0 1 auto;min-width:0;max-width:340px;height:38px;border-radius:9px;border:1px solid var(--ln);background:var(--bg2);padding:0 10px;font-weight:650;text-overflow:ellipsis}
.fs-read{display:flex;gap:14px;margin-left:auto;font:600 14px 'JetBrains Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums;white-space:nowrap}
.fs-read b{font-weight:700}.fs-read i{font-style:normal;color:var(--mu)}
.fs-ic{width:40px;height:40px;display:grid;place-items:center;border:1px solid transparent;background:none;border-radius:9px;flex:none}
.fs-ic:hover{background:var(--bg2)}.fs-ic svg,.fs-tool svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.fs-panel{display:flex;flex-direction:column;border-right:1px solid var(--ln);min-height:0;background:var(--bg)}
.fs-tabs{display:flex;border-bottom:1px solid var(--ln);flex:none}
.fs-tabs button{flex:1;height:46px;background:none;border:0;border-bottom:3px solid transparent;color:var(--mu);font-weight:650;font-size:14px;padding:0 4px;position:relative}
.fs-tabs button[aria-selected=true]{color:var(--tx);border-color:var(--ye)}
.fs-badge{display:inline-block;min-width:18px;height:18px;border-radius:9px;background:var(--bad);color:#1c0603;font:700 11px/18px system-ui;padding:0 5px;margin-left:5px}
.fs-body{overflow:auto;padding:16px;flex:1;overscroll-behavior:contain}
.fs-stage{position:relative;min-width:0;min-height:0;z-index:2;background:#363d49}
.fs-gl{position:absolute;inset:0}
.fs-tools{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:2px;background:var(--bg);border:1px solid var(--ln);border-radius:12px;padding:4px}
.fs-tool{width:56px;min-height:50px;border:0;border-radius:9px;background:none;color:var(--mu);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:11.5px;font-weight:600}
.fs-tool:hover{color:var(--tx)}.fs-tool[aria-pressed=true]{background:var(--ye);color:#1b1a08}
.fs-drive{position:absolute;left:10px;right:86px;bottom:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;pointer-events:none}
.fs-drive>*{pointer-events:auto}
.fs-sw{height:48px;padding:0 16px;border-radius:11px;border:1px solid var(--ln);background:var(--bg);font-weight:700;display:flex;align-items:center;gap:9px}
.fs-sw .d{width:12px;height:12px;border-radius:50%;background:#4a5570}
.fs-sw.on .d{background:var(--ok)}.fs-sw.main.on{border-color:var(--ok)}
.fs-sw.en.on{background:var(--ok);color:#04210f;border-color:var(--ok)}.fs-sw.en.on .d{background:#04210f}
.fs-sl{height:48px;display:flex;align-items:center;gap:9px;background:var(--bg);border:1px solid var(--ln);border-radius:11px;padding:0 12px;font-weight:600;font-size:13.5px}
.fs-sl input{width:112px;accent-color:var(--ye);height:32px}
.fs-sl output{font:600 12.5px 'JetBrains Mono',monospace;width:4.6ch;text-align:right;color:var(--mu)}
.fs-tray{position:absolute;left:10px;top:10px;right:86px;max-width:560px;background:var(--bg);border:1px solid var(--ln);border-radius:12px;padding:10px 12px}
.fs-tray .r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.fs-tray select,.fs-body select,.fs-body input[type=number]{height:40px;border-radius:8px;border:1px solid var(--ln);background:var(--bg2);padding:0 8px;max-width:100%}
.fs-tray b{color:var(--ye)}
.fs-btn{min-height:42px;padding:0 14px;border-radius:9px;border:1px solid var(--ln);background:var(--bg2);font-weight:650}
.fs-btn:hover{border-color:var(--cy)}.fs-btn:disabled{opacity:.45;cursor:default}
.fs-btn.p{background:var(--ye);border-color:var(--ye);color:#1b1a08}.fs-btn.x{color:var(--bad)}
.fs-row{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.fs-links a{padding:7px 10px;border:1px solid var(--ln);border-radius:8px;color:inherit;text-decoration:none;font-weight:600;font-size:13px}
.fs-links a:hover,.fs-links a:focus-visible{background:rgba(127,140,160,.16)}
.fs-mu{color:var(--mu)}.fs-sm{font-size:13.5px}
.fs-step{border-top:1px solid var(--ln);padding:12px 0}
.fs-step>button{display:flex;gap:10px;width:100%;text-align:left;background:none;border:0;padding:0;align-items:flex-start;font-weight:650}
.fs-tick{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--ln);display:grid;place-items:center;font-size:12px;margin-top:0}
.fs-tick.ok{background:var(--ok);border-color:var(--ok);color:#04210f}.fs-tick.no{border-color:var(--bad);color:var(--bad)}
.fs-step .in{padding:8px 0 0 32px}
.fs-links{list-style:none;padding:0;margin:0 0 6px}
.fs-links li{display:flex;gap:9px;align-items:flex-start;padding:7px 0;margin:0;font-size:14px;border-top:1px dashed var(--ln)}
.fs-links li:first-child{border-top:0}
.fs-links .fs-tick{width:18px;height:18px;font-size:10px;margin-top:2px}
.fs-links button{background:none;border:0;padding:0;text-align:left;flex:1}
.fs-links em{display:block;font-style:normal;color:var(--mu);font-size:13px}.fs-links em.w{color:var(--wa)}
.fs-kv{display:grid;grid-template-columns:auto 1fr;gap:5px 14px;margin:10px 0;font-size:14px}
.fs-kv dt{color:var(--mu)}.fs-kv dd{margin:0;font-variant-numeric:tabular-nums;font-weight:600}
.fs-list{list-style:none;margin:8px 0;padding:0}
.fs-list li{margin:0;border-top:1px solid var(--ln)}
.fs-list li>button,.fs-list li>div{display:block;width:100%;text-align:left;background:none;border:0;padding:10px 0}
.fs-list li>button:hover{color:var(--ye)}
.fs-s{font-weight:650;display:block}.fs-s.bad::before,.fs-s.warn::before,.fs-s.todo::before,.fs-s.ok::before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:var(--bad)}
.fs-s.warn::before{background:var(--wa)}.fs-s.todo::before{background:none;border:2px solid var(--mu)}.fs-s.ok::before{background:var(--ok)}
.fs-tag{font-size:12px;color:var(--mu);font-weight:600;margin-left:6px}
.fs-fuses{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:7px;margin:8px 0 14px}
.fs .fs-fuse{height:46px;border-radius:8px;border:2px solid transparent;font-weight:800;color:#121212}
.fs-fuse[aria-pressed=true]{border-color:#fff;box-shadow:0 0 0 2px var(--ye)}
.fs-chk{display:flex;gap:10px;align-items:center;min-height:42px;cursor:pointer}.fs-chk input{width:20px;height:20px;accent-color:var(--ye);flex:none}
.fs-toasts{position:absolute;left:10px;bottom:70px;width:min(400px,calc(100% - 96px));display:flex;flex-direction:column;gap:8px;pointer-events:none}
.fs-toast{pointer-events:auto;background:#2b1320;border:1px solid #7c2c33;border-radius:12px;padding:11px 13px;position:relative}
.fs-toast.warn{background:#2a2313;border-color:#7a5b1f}.fs-toast.info{background:var(--bg2);border-color:var(--ln)}
.fs-toast b{display:block;padding-right:30px}.fs-toast p{margin:4px 0 0;font-size:13.5px;color:#e4d9dc}
.fs-toast .x{position:absolute;right:4px;top:4px;width:34px;height:34px;background:none;border:0;font-size:18px}
.fs-time{position:relative;height:38px;margin:8px 0}
.fs-time input{width:100%;accent-color:var(--ye);position:absolute;top:14px;margin:0}
.fs-time i{position:absolute;top:0;width:4px;height:12px;border-radius:2px;background:var(--bad);transform:translateX(-2px)}.fs-time i.warn{background:var(--wa)}
.fs-lab{position:absolute;transform:translate(-50%,-100%);background:rgba(15,23,43,.9);border-radius:6px;padding:2px 7px;font-size:12px;font-weight:650;white-space:nowrap;pointer-events:none;left:0;top:0}
.fs-lab.on{background:var(--ye);color:#1b1a08}
.fs-heat{position:absolute;left:10px;bottom:70px;background:var(--bg);border:1px solid var(--ln);border-radius:9px;padding:8px 10px;font-size:12px;width:220px}
.fs-heat div{height:9px;border-radius:5px;background:linear-gradient(90deg,#14306b,#1c7fb8 15%,#2fbf71 32%,#f4d03f 55%,#ff7a1a 76%,#ff2415);margin-bottom:4px}
.fs-heat span{display:flex;justify-content:space-between}
.fs-replay{position:absolute;inset:0;border:4px solid var(--cy);pointer-events:none}
.fs-replay span{position:absolute;top:10px;left:10px;background:var(--cy);color:#04222a;font-weight:750;border-radius:7px;padding:4px 10px}
.fs-pad{position:absolute;right:100%;bottom:0;width:372px;height:330px;background:linear-gradient(#1a2338,#0b101d);border-top:1px solid var(--ln);z-index:3}.fs-pad[hidden]{display:none}
.fs-padv{position:absolute;inset:0 0 58px;filter:drop-shadow(0 18px 22px rgba(0,0,0,.5))}
.fs-padtx{position:absolute;left:0;right:0;bottom:6px;padding:0 12px;font-size:12.5px;text-align:center;line-height:1.35}.fs-padtx b{display:block}.fs-padtx span{color:var(--mu)}
.fs-padx{position:absolute;right:6px;top:6px;width:42px;height:42px;padding:0;font-size:20px;z-index:1}
.fs-sw svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}.fs-gl{overflow:hidden}.fs-sl .spd{width:8ch}.fs-sw.pad.on{border-color:var(--ye);color:var(--ye)}
.fs-tags{position:absolute;inset:0;pointer-events:none;overflow:hidden}.fs-tags svg{position:absolute;inset:0;width:100%;height:100%}
.fs-tags path{fill:none;stroke:#dfe7f7;stroke-width:1.2;opacity:.75}.fs-tags circle{fill:var(--ye);stroke:#14181f;stroke-width:1}
.fs-tags span{position:absolute;left:0;top:0;height:24px;padding:0 9px;border-radius:7px;background:rgba(15,23,43,.92);font:650 12.5px/24px system-ui,sans-serif;white-space:nowrap}
.fs-ins{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;width:max-content}.fs-ins[hidden]{display:none}.fs-apart{display:flex;align-items:center;gap:9px;font-weight:600;font-size:14px}.fs-apart input{width:150px;height:32px;accent-color:var(--ye)}
.fs-mod>.fs-btn{margin-top:10px;width:100%}
.fs-mod{border:1px solid var(--ln);border-radius:12px;padding:10px 12px;margin:12px 0}.fs-opt{display:grid;grid-template-columns:96px minmax(0,1fr);align-items:center;gap:8px;margin-bottom:6px;font-size:14px}.fs-mod p{margin:6px 0 0}
.fs-grip{display:none}
.fs-cat{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:8px 0 14px}.fs-cat button{min-height:46px;text-align:left;font-size:13.5px;padding:6px 10px;line-height:1.25}
@media (max-width:860px){
.fs{grid-template-columns:minmax(0,1fr);grid-template-rows:50px minmax(0,1fr) var(--sheet,44%)}
.fs-stage{grid-row:2}.fs-panel{grid-row:3;border-right:0;border-top:1px solid var(--ln)}
.fs.min{grid-template-rows:50px minmax(0,1fr) 47px}.fs.min .fs-body{display:none}
.fs-grip{display:grid}.fs-read{gap:9px;font-size:13px}.fs-read .c{display:none}.fs-scene{max-width:44vw}
.fs-tools{top:6px;right:6px;padding:3px}.fs-tool{width:46px;min-height:44px;font-size:10.5px}
.fs-drive{left:0;right:60px;bottom:0;padding:6px;gap:6px;flex-wrap:nowrap;overflow-x:auto;pointer-events:auto;scrollbar-width:none}.fs-drive>*{flex:none}.fs-sw,.fs-sl{height:44px;padding:0 11px;font-size:13.5px}.fs-sl input{width:84px}
.fs-tray{left:6px;right:62px;top:6px;padding:8px 10px;font-size:13.5px}.fs-toasts{left:8px;right:8px;top:calc(100% + 56px);bottom:auto;width:auto;z-index:6}.fs.min .fs-toasts{top:auto;bottom:60px;right:62px}.fs-key{display:none}.fs-tray .r select{display:none}.fs-tray .r{margin-top:4px}.fs-heat{left:6px;bottom:60px;width:180px}
.fs-body{padding:12px 14px}
.fs-tags span{font-size:11px;padding:0 6px;height:22px;line-height:22px}.fs-ins{width:auto;gap:4px 10px}.fs-ins .fs-btn{min-height:38px;margin-left:auto}.fs-ins b{flex:1 0 60%}.fs-apart input{width:112px}
.fs-pad{top:100%;bottom:auto;left:0;right:0;width:100%;height:calc((100dvh - var(--ifm-navbar-height,0px))*.44);z-index:5}.fs-padv{inset:0 0 44px}.fs-padtx{font-size:11.5px}.fs.min.padon{grid-template-rows:50px minmax(0,1fr) var(--sheet,44%)}
}
@media (max-width:860px) and (orientation:landscape),(max-height:520px){.fs{grid-template-columns:300px minmax(0,1fr);grid-template-rows:46px minmax(0,1fr)}.fs-stage{grid-row:2;grid-column:2}.fs-panel{grid-row:2;grid-column:1;border-right:1px solid var(--ln)}.fs-tool{min-height:34px}.fs-tool svg{display:none}.fs-grip{display:none}.fs-pad{top:auto;left:auto;right:100%;bottom:0;width:300px;height:100%}.fs-padv{inset:0 0 58px}}
@media (prefers-reduced-motion:reduce){.fs *{transition:none!important}}
`;
