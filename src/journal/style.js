// The journal's look. --paper and --leather are set from art.js when the book is built.
const rule="url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='7' preserveAspectRatio='none'%3E%3Cpath d='M1 4C20 2 34 5 58 3.6S98 2.4 119 4.2 146 3 159 3.4' fill='none' stroke='%235a3a22' stroke-width='1.3' stroke-linecap='round' opacity='.75'/%3E%3C/svg%3E\")";
const corner="url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='46' height='46'%3E%3Cpath d='M3 43V3h40' fill='none' stroke='%23c49a5c' stroke-width='2' opacity='.8'/%3E%3Cpath d='M8 30C8 16 16 8 30 8M8 30c6 0 9-3 9-8s-7-5-6 0M30 8c0 6-3 9-8 9s-5-7 0-6' fill='none' stroke='%23c49a5c' stroke-width='1.3' opacity='.65'/%3E%3Ccircle cx='15' cy='15' r='2' fill='%23c49a5c' opacity='.75'/%3E%3C/svg%3E\")";

export const CSS=`
.journal{position:fixed;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;touch-action:none;
  background:radial-gradient(ellipse at center,rgba(20,12,8,.72),rgba(4,2,1,.93));font-family:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua","URW Palladio L",Georgia,serif;
  --ink:#2e2015;--soft:#57412b;--red:#8c2a22;--moss:#46592a;color:var(--ink)}
.journal[hidden]{display:none}
.journal button{letter-spacing:normal;margin:0;text-transform:none;box-shadow:none;border-radius:4px;width:auto;min-height:0}
.j-wrap{position:relative;display:flex;align-items:flex-start}
.j-book{position:relative;box-sizing:border-box;padding:18px;border-radius:14px;background:#3b2015 var(--leather);
  box-shadow:0 26px 60px rgba(0,0,0,.7),0 4px 10px rgba(0,0,0,.6),inset 0 0 0 1px #6b4228,inset 0 0 0 3px #1c0d07,inset 0 2px 8px rgba(255,205,150,.18),inset 0 -8px 18px rgba(0,0,0,.55);z-index:2}
.j-book:before{content:"";position:absolute;inset:7px;border:1px dashed rgba(214,170,112,.55);border-radius:9px;pointer-events:none}
.j-corner{position:absolute;width:46px;height:46px;background:${corner};pointer-events:none;z-index:5}
.j-corner.tl{left:2px;top:2px}.j-corner.tr{right:2px;top:2px;transform:scaleX(-1)}.j-corner.bl{left:2px;bottom:2px;transform:scaleY(-1)}.j-corner.br{right:2px;bottom:2px;transform:scale(-1)}
.j-spread{position:relative;display:flex;width:100%;height:100%;perspective:2200px;
  box-shadow:0 1px 0 #d8c59c,0 3px 0 #a98f66,0 4px 0 #e2d0a8,0 6px 0 #8d744f,0 8px 12px rgba(0,0,0,.45)}
.j-page{position:relative;flex:1;min-width:0;box-sizing:border-box;display:flex;flex-direction:column;padding:16px 30px 10px 34px;background:#efe2c2 var(--paper);border-radius:4px 0 0 4px;
  box-shadow:inset 0 0 40px rgba(126,86,38,.34),inset 0 0 8px rgba(92,60,26,.35)}
.j-page.right{padding:16px 34px 10px 30px;border-radius:0 4px 4px 0;background-position:-311px -97px}
.j-spread:not(.single) .j-page.left:after,.j-spread:not(.single) .j-page.right:before{content:"";position:absolute;top:0;bottom:0;width:38px;pointer-events:none}
.j-spread:not(.single) .j-page.left:after{right:0;background:linear-gradient(90deg,transparent,rgba(98,64,28,.14) 55%,rgba(66,40,16,.42))}
.j-spread:not(.single) .j-page.right:before{left:0;background:linear-gradient(270deg,transparent,rgba(98,64,28,.14) 55%,rgba(66,40,16,.42))}
.j-spread.single .j-page.right{display:none}
.j-spread.single .j-page.left{border-radius:4px;padding:14px 22px 10px 28px}
.j-stitch{position:absolute;left:50%;top:10px;bottom:10px;width:2px;margin-left:-1px;z-index:3;pointer-events:none;
  background:repeating-linear-gradient(180deg,#8a6a43 0 11px,transparent 11px 21px);box-shadow:1px 0 0 rgba(255,240,205,.5)}
.j-spread.single .j-stitch{left:12px}
.j-running{flex:none;height:20px;font-size:14px;letter-spacing:.22em;text-transform:uppercase;text-align:center;color:var(--soft)}
.j-body{flex:1;min-height:0;overflow:hidden;font-size:16px;line-height:1.42}
.j-foot{flex:none;height:26px;display:flex;align-items:flex-end;justify-content:center;font-size:14px;color:var(--soft);font-style:italic}
.j-cell{display:flow-root}
.j-cell.j-tall{overflow-y:auto;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#8a6a43 transparent}
.j-measure{position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;font-size:16px;line-height:1.42}
.journal p{margin:0 0 8px;overflow-wrap:anywhere}
.journal small{font-size:15px;color:var(--soft);font-style:italic}
.journal em{color:var(--soft)}
.j-h{margin:2px 0 10px;padding-bottom:8px;font-size:25px;font-weight:600;font-style:italic;line-height:1.15;color:var(--ink);background:${rule} left bottom/100% 7px no-repeat;overflow-wrap:anywhere}
.j-sub{margin:4px 0 4px;font-size:18px;font-weight:700;line-height:1.25;color:var(--red);overflow-wrap:anywhere}
.j-empty{margin:28px 12px!important;text-align:center;font-style:italic;font-size:17px;color:var(--soft)}
.j-empty:before{content:"❦";display:block;font-size:30px;font-style:normal;color:var(--red);margin-bottom:8px}
.j-facts{margin:0 0 10px}
.j-fact{display:flex;align-items:baseline;gap:8px;padding:2px 0}
.j-fact span{color:var(--soft)}
.j-fact:after{content:"";order:1;flex:1;min-width:14px;border-bottom:2px dotted rgba(87,65,43,.4)}
.j-fact b{order:2;text-align:right;max-width:68%}
.j-inset{margin:6px 0 12px;padding:8px 12px 6px;border:1.5px solid rgba(70,89,42,.65);border-radius:3px 9px 4px 8px;background:rgba(92,112,50,.09)}
.j-inset .j-sub{color:var(--moss);margin-top:0}
.j-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:2px 0 12px;text-align:center}
.j-stats div{display:flex;flex-direction:column;align-items:center;padding:5px 2px;border:1.5px solid rgba(87,65,43,.55);border-radius:45% 45% 8px 8px/22% 22% 8px 8px}
.j-stats b{font-size:21px;line-height:1.1}
.j-stats span{font-size:14px;letter-spacing:0;white-space:nowrap;overflow:hidden;max-width:100%}
.j-stats i{font-size:14px;color:var(--red)}
.j-entry{padding-bottom:6px;margin-bottom:8px!important;border-bottom:1px solid rgba(87,65,43,.22)}
.j-line{margin:0 0 3px!important;padding-left:18px;position:relative}
.j-line:before{content:"◆";position:absolute;left:2px;font-size:8px;top:7px;color:var(--moss)}
.j-ticks,.j-list{list-style:none;margin:0 0 8px;padding:0}
.j-ticks li{padding-left:22px;position:relative}
.j-ticks li>span:first-child{position:absolute;left:2px;font-weight:700}
.j-done{color:var(--moss)}
.j-row{display:flex;flex-wrap:wrap;column-gap:12px;font-size:15px}
.j-quest{margin-bottom:12px}
.j-quest.j-done{color:var(--soft)}
.j-quest.j-done .j-sub{color:var(--soft);text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:var(--red)}
.j-quest.j-done li{text-decoration:line-through;text-decoration-color:rgba(70,89,42,.7)}
.j-lead{margin-left:8px!important;padding-left:10px;border-left:3px solid var(--moss);font-style:italic}
.j-stamp{display:inline-block;padding:3px 10px;border:2px solid var(--red);border-radius:4px;color:var(--red);font-weight:700;transform:rotate(-1.2deg)}
.j-seal{display:inline-block;margin-left:6px;padding:0 8px;border-radius:10px;background:var(--red);color:#fbeccc;font-size:14px;letter-spacing:.08em;text-transform:uppercase;vertical-align:2px}
.j-person{margin-top:6px;border-top:1px solid rgba(87,65,43,.35);padding-top:4px}
.j-person p{margin-bottom:4px}
.j-mood{color:var(--ink)}.j-mood-low{color:var(--red)}.j-mood-high{color:var(--moss)}
.j-traits{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:15px}
.j-traits b{letter-spacing:1px;color:var(--moss);font-weight:400}
.j-secret{color:var(--red);font-style:italic}
.j-list li{margin-bottom:4px;padding-left:16px;position:relative}
.j-list li:before{content:"—";position:absolute;left:0;color:var(--soft)}
.j-list small{display:block}
.j-more{font-style:italic;color:var(--soft)}
.j-web{margin:0 0 8px;text-align:center}
.j-web svg{display:block;margin:0 auto;width:100%;max-width:300px;height:auto;max-height:min(270px,42vh);overflow:visible}
.j-web svg line{stroke:#6d4a2a}.j-web svg circle{fill:var(--red);stroke:#f3e6c6;stroke-width:1.5}.j-web svg text{fill:var(--ink);font-size:16px}
.j-web figcaption{font-size:15px;font-style:italic;color:var(--soft)}
.j-score{margin:0 0 11px}
.j-scorehead{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.j-scorehead i{font-style:normal;font-weight:700;margin-left:4px}
.j-bar{position:relative;height:11px;margin:3px 0 2px;border:1.5px solid rgba(62,44,26,.75);border-radius:6px 4px 7px 5px;background:rgba(87,65,43,.1)}
.j-bar:after{content:"";position:absolute;left:50%;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--ink)}
.j-bar span{position:absolute;top:0;bottom:0}
.j-bar .j-pos{background:var(--moss)}.j-bar .j-neg{background:var(--red)}
.j-poster{position:relative;margin:14px 14px 16px;padding:16px 14px 10px;text-align:center;background:#e2cb98;border:1px solid #8a6a3c;
  box-shadow:2px 4px 8px rgba(60,36,12,.42),inset 0 0 22px rgba(130,86,32,.45)}
.j-poster strong{display:block;font-size:27px;letter-spacing:.24em;line-height:1.1;border-bottom:3px double var(--ink);margin-bottom:6px}
.j-poster p{margin:6px 0}.j-poster small{display:block;font-size:14px}
.j-where{display:block;font-size:14px;letter-spacing:.14em;text-transform:uppercase}
.j-reward{display:block;color:var(--red);font-size:17px}
.j-tilt0{transform:rotate(-1.3deg)}.j-tilt1{transform:rotate(1.1deg)}.j-tilt2{transform:rotate(-.4deg)}
.j-pin{position:absolute;left:50%;top:-6px;width:13px;height:13px;margin-left:-6px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#e07862,#6f1a14 75%);box-shadow:2px 3px 3px rgba(0,0,0,.4)}
.j-deed span{display:inline-block;width:17px}.j-deed.j-good span{color:var(--moss)}.j-deed.j-bad span{color:var(--red)}
.j-compose{margin-bottom:12px}
.j-note{margin-bottom:10px}
.j-text{display:block;box-sizing:border-box;width:100%;resize:none;padding:0 8px;border:0;border-left:2px solid rgba(140,42,34,.5);border-radius:0;font-family:inherit;font-size:16px;line-height:24px;color:var(--ink);
  background:repeating-linear-gradient(180deg,transparent 0 23px,rgba(87,65,43,.3) 23px 24px) local,rgba(255,250,232,.3);user-select:text;-webkit-user-select:text;touch-action:pan-y}
.j-text::placeholder{color:#6d573d;font-style:italic}
.j-noterow{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:3px}
.journal .j-btn{font-family:inherit;font-weight:600;font-size:15px;line-height:1.2;padding:6px 14px;margin:5px 0 0;cursor:pointer;color:#fbeccc;background:var(--red);border:1px solid #5d1712;border-radius:3px 7px 4px 6px;box-shadow:0 2px 3px rgba(60,30,10,.35);text-shadow:none}
.journal .j-btn.j-quiet{margin:0;padding:3px 10px;background:transparent;color:var(--red);box-shadow:none;border-color:rgba(140,42,34,.6)}
.j-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.j-tabs{position:relative;display:flex;flex-direction:column;gap:7px;margin:42px 0 0 -12px;z-index:1;width:150px}
.journal .j-tab{display:block;width:132px;height:44px;box-sizing:border-box;padding:0 8px 0 22px;text-align:left;cursor:pointer;border:0;font-family:inherit;font-weight:600;font-size:15px;line-height:44px;color:#fbf0d6;text-shadow:0 1px 2px rgba(0,0,0,.55);
  background:linear-gradient(180deg,rgba(255,255,255,.16),transparent 30% 70%,rgba(0,0,0,.28)),repeating-linear-gradient(90deg,rgba(0,0,0,.08) 0 1px,transparent 1px 3px),repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 3px),var(--tab);
  clip-path:polygon(0 0,100% 0,calc(100% - 11px) 50%,100% 100%,0 100%);transition:width .15s}
.journal .j-tab[aria-selected="true"]{width:150px;color:#fff;font-weight:700}
.journal .j-tab[aria-selected="true"]:before{content:"◆ ";font-size:9px;vertical-align:2px}
.journal .j-nav{position:absolute;bottom:18px;width:46px;height:46px;padding:0;border:0;cursor:pointer;background:transparent;color:var(--soft);font-family:inherit;font-size:22px;line-height:1;z-index:4;text-shadow:none;box-shadow:none}
.journal .j-nav.prev{left:18px;background:linear-gradient(45deg,#c9ac78 0 42%,#f7ecd0 43% 50%,transparent 51%);text-align:left;padding:14px 0 0 7px}
.journal .j-nav.next{right:18px;background:linear-gradient(315deg,#c9ac78 0 42%,#f7ecd0 43% 50%,transparent 51%);text-align:right;padding:14px 7px 0 0}
.journal .j-nav:disabled{visibility:hidden}
.journal .j-close{position:absolute;right:-6px;top:-16px;width:40px;height:40px;padding:0;border-radius:50%;cursor:pointer;z-index:6;font:700 18px/36px Georgia,serif;color:#fbe6c2;border:2px solid #c49a5c;
  background:radial-gradient(circle at 36% 30%,#b84a3a,#5f140f 75%);box-shadow:0 3px 8px rgba(0,0,0,.6);text-shadow:none}
.journal button:focus-visible,.journal .j-text:focus-visible,.journal .j-tall:focus-visible{outline:3px solid #2c6fb0;outline-offset:1px}
.journal .j-tab:focus-visible{outline:3px solid #fff;outline-offset:-5px}
.journal .j-close:focus-visible{outline-color:#fff}
.j-hint{position:absolute;left:0;right:0;bottom:-24px;text-align:center;font-size:13px;color:#d9c49c;font-style:italic;white-space:nowrap}
body.touch .j-hint{display:none}
.j-leaf{position:absolute;top:0;bottom:0;width:50%;right:0;transform-origin:left center;background:#efe2c2 var(--paper);z-index:4;pointer-events:none;
  box-shadow:inset 0 0 40px rgba(126,86,38,.34),0 0 24px rgba(50,28,8,.4);animation:j-turn .3s ease-in-out forwards;backface-visibility:hidden}
.j-leaf.back{right:auto;left:0;transform-origin:right center;animation-name:j-turnback}
.j-spread.single .j-leaf{width:100%;left:0;right:auto;transform-origin:left center}
@keyframes j-turn{from{transform:rotateY(0);filter:brightness(1)}to{transform:rotateY(-105deg);filter:brightness(.72)}}
@keyframes j-turnback{from{transform:rotateY(0);filter:brightness(1)}to{transform:rotateY(105deg);filter:brightness(.72)}}
/* a tall narrow screen: one page, with the bookmarks standing on end down the side */
.journal.narrow .j-tabs{width:36px;margin-left:-6px;margin-top:30px;gap:5px}
.journal.narrow .j-tab{writing-mode:vertical-rl;width:32px;height:92px;padding:6px 0 12px;text-align:center;line-height:32px;font-size:14px;clip-path:polygon(0 0,100% 0,100% 100%,50% calc(100% - 9px),0 100%)}
.journal.narrow .j-tab[aria-selected="true"]{width:36px}
.journal.narrow .j-tab:before{display:none}
.journal.narrow .j-book{padding:10px}
.journal.narrow .j-nav{bottom:10px}.journal.narrow .j-nav.prev{left:10px}.journal.narrow .j-nav.next{right:10px}
.journal.narrow .j-corner{width:30px;height:30px;background-size:30px}
.journal.narrow .j-close{right:-12px}
.journal.narrow .j-hint{display:none}
.journal.narrow .j-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
/* a phone on its side */
.journal.short .j-book{padding:10px}
.journal.short .j-page{padding:8px 18px 4px 22px}
.journal.short .j-page.right{padding:8px 22px 4px 18px}
.journal.short .j-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.journal.short .j-poster{margin:10px 4px 12px;padding:12px 6px 8px}
.journal.short .j-poster strong{font-size:20px;letter-spacing:.08em}
.journal.short .j-where{letter-spacing:.04em}
/* the web is drawn 300 wide and shown at the page's width, so its names are set larger to stay readable */
.journal.short .j-web svg{max-height:none;max-width:180px}
.journal.short .j-web svg text{font-size:26px}
.journal.short .j-running{height:17px;font-size:14px}
.journal.short .j-foot{height:20px}
.journal.short .j-tabs{margin-top:42px;gap:4px;width:128px}
.journal.short .j-tab{height:40px;line-height:40px;width:112px;padding-left:18px}
.journal.short .j-tab[aria-selected="true"]{width:128px}
.journal.short .j-h{font-size:21px;margin-bottom:6px}
.journal.short .j-nav{bottom:10px}
.journal.short .j-hint{display:none}
.journal.short .j-corner{width:30px;height:30px;background-size:30px}
@media (prefers-reduced-motion:reduce){.j-leaf{display:none}.journal .j-tab{transition:none}}
`;
