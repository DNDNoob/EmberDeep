// The journal's look. --paper-l/--paper-r and --leather come from art.js, the drawn rules, checks, seal, stamp and bookmark marks from
// ornament.js, and --hand/--title from fonts.js, all set when the book is built.
const corner="url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='46' height='46'%3E%3Cpath d='M3 43V3h40' fill='none' stroke='%23c49a5c' stroke-width='2' opacity='.8'/%3E%3Cpath d='M8 30C8 16 16 8 30 8M8 30c6 0 9-3 9-8s-7-5-6 0M30 8c0 6-3 9-8 9s-5-7 0-6' fill='none' stroke='%23c49a5c' stroke-width='1.3' opacity='.65'/%3E%3Ccircle cx='15' cy='15' r='2' fill='%23c49a5c' opacity='.75'/%3E%3C/svg%3E\")";

export const CSS=`
.journal{position:fixed;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;touch-action:none;
  background:radial-gradient(ellipse at center,rgba(20,12,8,.72),rgba(4,2,1,.93));font-family:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua","URW Palladio L",Georgia,serif;
  --ink:#2e2015;--soft:#57412b;--red:#8c2a22;--moss:#46592a;color:var(--ink)}
.journal[hidden]{display:none}
.journal button{letter-spacing:normal;margin:0;text-transform:none;box-shadow:none;border-radius:4px;width:auto;min-height:0}
.j-wrap{position:relative;display:flex;align-items:flex-start}
.j-book{position:relative;box-sizing:border-box;padding:18px;border-radius:14px;background:#3b2015 var(--leather);
  box-shadow:0 30px 70px rgba(0,0,0,.75),0 4px 10px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,214,166,.4),inset 0 0 0 1px #6b4228,inset 0 0 0 3px #1c0d07,inset 0 0 0 5px rgba(150,92,54,.35),inset 0 3px 12px rgba(255,205,150,.22),inset 0 -10px 20px rgba(0,0,0,.65),inset 12px 0 20px -8px rgba(0,0,0,.6),inset -12px 0 20px -8px rgba(0,0,0,.6);z-index:2}
.j-book:before{content:"";position:absolute;inset:7px;border:1px dashed rgba(214,170,112,.55);border-radius:9px;pointer-events:none}
.j-corner{position:absolute;width:46px;height:46px;background:${corner};pointer-events:none;z-index:5}
.j-corner.tl{left:2px;top:2px}.j-corner.tr{right:2px;top:2px;transform:scaleX(-1)}.j-corner.bl{left:2px;bottom:2px;transform:scaleY(-1)}.j-corner.br{right:2px;bottom:2px;transform:scale(-1)}
.j-spread{position:relative;display:flex;width:100%;height:100%;perspective:2200px;
  }
.j-spread:before,.j-spread:after{content:"";position:absolute;pointer-events:none;top:5px;bottom:-7px;width:50%;z-index:-1;border-radius:2px 2px 7px 7px;
  background:repeating-linear-gradient(180deg,#e6d5ac 0 1px,#b39a6c 1px 2px,#f1e3bf 2px 3.5px,#96794d 3.5px 4px);box-shadow:0 6px 10px rgba(0,0,0,.5)}
.j-spread:before{left:-6px}.j-spread:after{right:-6px}
.j-spread.single:before{width:100%;left:-5px}.j-spread.single:after{display:none}
.j-page{position:relative;flex:1;min-width:0;box-sizing:border-box;display:flex;flex-direction:column;padding:14px 30px 8px 40px;background:var(--paper-l) 0 0/100% 100% no-repeat;border-radius:4px 0 0 4px}
.j-page.right{padding:14px 36px 8px 32px;border-radius:0 4px 4px 0;background-image:var(--paper-r)}
.j-spread:not(.single) .j-page.left:after,.j-spread:not(.single) .j-page.right:before{content:"";position:absolute;top:0;bottom:0;width:38px;pointer-events:none}
.j-spread:not(.single) .j-page.left:after{right:0;background:linear-gradient(90deg,transparent,rgba(98,64,28,.14) 55%,rgba(66,40,16,.42))}
.j-spread:not(.single) .j-page.right:before{left:0;background:linear-gradient(270deg,transparent,rgba(98,64,28,.14) 55%,rgba(66,40,16,.42))}
.j-spread.single .j-page.right{display:none}
.j-spread.single .j-page.left{border-radius:4px;padding:12px 20px 8px 34px}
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
.journal small{font-family:var(--hand);font-size:17px;color:var(--soft)}
.journal em{color:var(--soft)}
.j-h{margin:2px 0 8px;padding-bottom:9px;font-family:var(--hand);font-size:26px;font-weight:400;line-height:1.2;color:var(--ink);background:var(--rule0) left bottom/100% 12px no-repeat;overflow-wrap:anywhere}
.j-v1 .j-h{background-image:var(--rule1)}.j-v2 .j-h{background-image:var(--rule2)}
.j-sub{margin:4px 0 4px;font-size:18px;font-weight:700;line-height:1.25;color:var(--red);overflow-wrap:anywhere}
.j-empty{margin:28px 12px!important;text-align:center;font-style:italic;font-size:17px;color:var(--soft)}
.j-empty{font-family:var(--hand);font-style:normal!important;font-size:21px!important;line-height:1.5}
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
.j-way p{margin-bottom:3px}.j-told small{display:block;line-height:1.3}
.j-talk{margin-top:10px!important}.j-talk small{display:block;margin-bottom:5px;line-height:1.3}
.j-said{margin:0 0 4px 10px!important;overflow-wrap:anywhere}
.j-mine{color:var(--soft)}.j-mine b{color:var(--moss);font-weight:700}
.j-of{font-style:italic}
.j-last{padding-bottom:9px;border-bottom:1px solid rgba(87,65,43,.22)}
.j-line{margin:0 0 3px!important;padding-left:18px;position:relative}
.j-line:before{content:"◆";position:absolute;left:2px;font-size:8px;top:7px;color:var(--moss)}
.j-ticks,.j-list{list-style:none;margin:0 0 8px;padding:0}
.j-ticks li{padding-left:22px;position:relative}
.j-ticks li>span:first-child{position:absolute;left:0;top:1px;width:19px;height:19px;color:transparent;overflow:hidden;background:var(--todo0) center/100% no-repeat}
.j-ticks li:nth-child(3n+2)>span:first-child{background-image:var(--todo1)}.j-ticks li:nth-child(3n)>span:first-child{background-image:var(--todo2)}
.j-ticks li.j-done>span:first-child{background-image:var(--tick0)}.j-ticks li.j-done:nth-child(3n+2)>span:first-child{background-image:var(--tick1)}.j-ticks li.j-done:nth-child(3n)>span:first-child{background-image:var(--tick2)}
.j-v1 .j-ticks li.j-done:first-child>span:first-child{background-image:var(--tick2)}.j-v2 .j-ticks li.j-done:first-child>span:first-child{background-image:var(--tick1)}
.j-done{color:var(--moss)}
.j-row{display:flex;flex-wrap:wrap;column-gap:12px;font-size:15px}
.j-quest{position:relative;margin-bottom:12px}
.j-quest.j-done:after{content:"";position:absolute;right:4px;top:0;width:46px;height:46px;background:var(--seal) center/100% no-repeat;transform:rotate(-8deg)}
.j-quest.j-done .j-sub{padding-right:52px}
.j-quest.j-done{color:var(--soft)}
.j-quest.j-done .j-sub{color:var(--soft);text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:var(--red)}
.j-quest.j-done li{text-decoration:line-through;text-decoration-color:rgba(70,89,42,.7)}
.j-lead{margin-left:8px!important;padding-left:10px;border-left:2px solid rgba(70,89,42,.7);border-radius:40% 0 0 45%/8px 0 0 12px;font-family:var(--hand);font-size:17px;line-height:1.45}
.j-stamp{display:inline-block;padding:8px 16px;color:#7e201a;font-weight:700;background:var(--stamp) center/100% 100% no-repeat;transform:rotate(-1.6deg)}
.j-seal{display:inline-block;width:34px;height:34px;margin:-10px 0 -10px 6px;background:var(--seal) center/100% no-repeat;color:transparent;font-size:1px;overflow:hidden;vertical-align:middle}
.j-person{display:flow-root;margin-top:6px;padding-top:12px;background:var(--rule1) left top/100% 9px no-repeat}
.j-v0 .j-person{background-image:var(--rule0)}.j-v2 .j-person{background-image:var(--rule2)}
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
.j-webart{width:100%;max-width:min(330px,40vh);margin:0 auto;aspect-ratio:440/360}
.j-webart canvas{display:block;width:100%;height:100%;mix-blend-mode:multiply}
.j-web figcaption{font-family:var(--hand);font-size:17px;color:var(--soft)}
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
/* drawings */
.journal canvas{max-width:100%}
.j-opening{position:relative;margin-bottom:6px}
.j-plate{display:flex;justify-content:center}
.j-plate canvas{display:block;width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}
.j-chapter{--cap:72px;position:relative;display:block;text-align:center;margin:-10px 0 16px;font-family:var(--title);font-size:40px;font-weight:400;line-height:1.3;color:var(--ink);
  -webkit-text-stroke:.8px var(--ink);text-shadow:0 0 3px #efe2c2,0 0 7px #efe2c2,0 0 12px #efe2c2;white-space:nowrap}
.j-bare .j-chapter{margin-top:8px}
.j-initial{display:inline-block;width:var(--cap);height:var(--cap);margin-right:calc(var(--cap) * -.12)}
.j-body.j-blank{display:flex;flex-direction:column}
.j-body.j-blank:before{content:"";flex:.35}
.j-body.j-blank>.j-cell{flex:none}
.j-body.j-studied{display:flex}
.j-study{display:block;margin:auto;width:auto;height:auto;max-width:84%;max-height:84%;mix-blend-mode:multiply;opacity:.62}
.j-tail{display:block;flex:none;width:min(240px,74%);margin:auto auto 6px;mix-blend-mode:multiply}
.j-margin{position:absolute;left:7px;top:12px;width:30px;height:calc(100% - 24px);mix-blend-mode:multiply;pointer-events:none}
.j-margin[hidden]{display:none}
.j-soak{animation:j-soak 1.1s ease-out both}
@keyframes j-soak{from{opacity:0;filter:blur(3px) saturate(1.6)}60%{filter:blur(.6px)}to{opacity:1;filter:none}}
.j-sketch{display:block}
.j-sketch canvas{display:block;width:100%;height:100%;mix-blend-mode:multiply}
.j-sketch.j-none{display:none}
.j-bust{float:right;width:176px;height:220px;margin:0 0 2px 6px;shape-outside:polygon(14% 0,100% 0,100% 88%,22% 88%,6% 60%)}
.j-invite{margin:22px 6px!important;font-family:var(--hand);font-size:21px;line-height:1.6;text-align:center;color:var(--soft)}
.j-specimen{display:flex;align-items:center;gap:8px;margin:0;box-sizing:border-box;min-height:calc((var(--page-h,560px) - 44px)/2)}
.j-specimen.j-flip{flex-direction:row-reverse}
.j-plant{flex:0 0 min(53%,254px,calc(var(--page-h,560px)*.4 + 2px));aspect-ratio:4/5;margin:-22px 0}
.j-body.j-pair{display:flex;flex-direction:column;justify-content:space-evenly}
.j-body.j-pair>.j-cell{flex:none}
.j-specimen figcaption{flex:1;min-width:0;text-align:center}
.j-name{margin:0 0 6px;padding-bottom:8px;font-family:var(--hand);font-size:23px;font-weight:400;line-height:1.2;color:var(--red);background:var(--rule2) center bottom/90% 10px no-repeat;overflow-wrap:anywhere}
.j-specimen figcaption p{margin:0 0 5px;font-size:14px;line-height:1.45}
.j-specimen figcaption small{display:block;font-style:italic;font-size:12.5px;line-height:1.35;color:var(--soft)}
.j-specimens{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}
.j-specimens figure{margin:0;text-align:center}
.j-spec{width:min(150px,100%);aspect-ratio:4/5;margin:0 auto}
.j-specimens figcaption{font-family:var(--hand);font-size:18px;line-height:1.35;padding-bottom:6px}
.j-found{min-height:62px;padding-left:58px;position:relative}
.j-door{position:absolute;left:0;top:0;width:48px;height:62px;mix-blend-mode:multiply}
/* the bookmark column is as tall as the book (book.js), and the bookmarks give up height between them when it is short of room */
.j-tabs{position:relative;display:flex;flex-direction:column;flex:none;box-sizing:border-box;gap:7px;margin-left:-12px;padding-top:42px;z-index:1;width:150px}
.journal .j-tab{display:flex;align-items:center;flex:0 1 auto;position:relative;width:132px;height:44px;box-sizing:border-box;padding:0 8px 0 40px;text-align:left;cursor:pointer;border:0;font-family:inherit;font-weight:600;font-size:15px;line-height:44px;color:#fbf0d6;text-shadow:0 1px 2px rgba(0,0,0,.55);
  background:linear-gradient(180deg,rgba(0,0,0,.3),transparent 7px,transparent calc(100% - 7px),rgba(0,0,0,.4)),
    linear-gradient(180deg,transparent 4px,rgba(246,226,176,.45) 4px 5px,transparent 5px calc(100% - 5px),rgba(246,226,176,.45) calc(100% - 5px) calc(100% - 4px),transparent 0),
    linear-gradient(90deg,rgba(0,0,0,.55),transparent 18px),
    repeating-linear-gradient(45deg,rgba(0,0,0,.14) 0 1px,transparent 1px 3px),repeating-linear-gradient(-45deg,rgba(255,255,255,.08) 0 1px,transparent 1px 3px),var(--tab);
  clip-path:polygon(0 0,calc(100% - 1px) 0,calc(100% - 7px) 7%,calc(100% - 2px) 13%,calc(100% - 11px) 27%,calc(100% - 10px) 36%,calc(100% - 15px) 50%,calc(100% - 9px) 61%,calc(100% - 12px) 70%,calc(100% - 3px) 85%,calc(100% - 7px) 92%,100% 100%,0 100%);transition:width .15s}
.journal .j-tab:after{content:"";position:absolute;left:12px;top:50%;width:24px;height:24px;margin-top:-12px;background:var(--markart) center/100% no-repeat}
.journal .j-tab[aria-selected="true"]{width:150px;color:#fff;font-weight:700}
.journal .j-tab[aria-selected="true"]:before{content:"◆";font-size:9px;margin-right:4px}
.journal .j-tab[aria-selected="true"]{padding-left:40px}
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
.j-leaf{position:absolute;top:0;bottom:0;width:50%;right:0;transform-origin:left center;background:#efe2c2 var(--paper-r) 0 0/100% 100%;z-index:4;pointer-events:none;
  box-shadow:inset 0 0 40px rgba(126,86,38,.34),0 0 24px rgba(50,28,8,.4);animation:j-turn .3s ease-in-out forwards;backface-visibility:hidden}
.j-leaf.back{right:auto;left:0;transform-origin:right center;animation-name:j-turnback}
.j-spread.single .j-leaf{width:100%;left:0;right:auto;transform-origin:left center}
/* the closed book */
.j-cover{position:absolute;top:0;bottom:0;right:0;width:50%;height:100%;z-index:8;border-radius:5px 12px 12px 5px;transform-origin:left center;cursor:pointer;
  box-shadow:0 26px 60px rgba(0,0,0,.7),inset 0 0 0 1px #6b4228;backface-visibility:hidden}
.journal.narrow .j-cover{width:100%}
.j-cover.swing{animation:j-cover .46s ease-in forwards;pointer-events:none}
@keyframes j-cover{from{transform:perspective(2200px) rotateY(0);filter:brightness(1)}to{transform:perspective(2200px) rotateY(-100deg);filter:brightness(.55);opacity:0}}
.journal.closed .j-book{background:none;box-shadow:none}
.journal.closed .j-book:before,.journal.closed .j-corner,.journal.closed .j-spread,.journal.closed .j-nav,.journal.closed .j-hint,.journal.closed .j-tabs{opacity:0}
@keyframes j-turn{from{transform:rotateY(0);filter:brightness(1)}to{transform:rotateY(-105deg);filter:brightness(.72)}}
@keyframes j-turnback{from{transform:rotateY(0);filter:brightness(1)}to{transform:rotateY(105deg);filter:brightness(.72)}}
/* a tall narrow screen: one page, with the bookmarks standing on end down the side */
.journal.narrow .j-tabs{width:36px;margin-left:-6px;padding-top:30px;gap:5px}
.journal.narrow .j-tab{writing-mode:vertical-rl;width:32px;height:92px;padding:6px 0 12px;justify-content:center;line-height:32px;font-size:14px;clip-path:polygon(0 0,100% 0,100% 100%,70% calc(100% - 7px),50% calc(100% - 10px),30% calc(100% - 6px),0 100%)}
.journal.narrow .j-tab:after{display:none}
.journal.narrow .j-tab[aria-selected="true"]{padding:6px 0 12px}
.journal.narrow .j-bust{width:134px;height:168px}
.journal.narrow .j-margin{left:6px;width:24px}
.journal.narrow .j-stitch{display:none}
.journal.narrow .j-spread.single .j-page.left{padding-left:30px}
.journal.narrow .j-tab[aria-selected="true"]{width:36px}
.journal.narrow .j-tab:before{display:none}
/* squeezed bookmarks standing on end: less padding, a shallower swallowtail, and lettering sized to fit (book.js) */
.journal.narrow .j-tight .j-tab{padding:1px 0 6px;font-size:var(--tabfont,14px);clip-path:polygon(0 0,100% 0,100% 100%,70% calc(100% - 4px),50% calc(100% - 6px),30% calc(100% - 3px),0 100%)}
.journal .j-fit .j-tab{font-weight:700}
.journal.narrow .j-book{padding:10px}
.journal.narrow .j-nav{bottom:10px}.journal.narrow .j-nav.prev{left:10px}.journal.narrow .j-nav.next{right:10px}
.journal.narrow .j-corner{width:30px;height:30px;background-size:30px}
.journal.narrow .j-close{right:-12px}
.journal.narrow .j-hint{display:none}
.journal.narrow .j-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
/* a phone on its side */
.journal.short .j-book{padding:10px}
.journal.short .j-page{padding:6px 18px 4px 24px}
.journal.short .j-page.right{padding:6px 22px 4px 18px}
.journal.short .j-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.journal.short .j-poster{margin:10px 4px 12px;padding:12px 6px 8px}
.journal.short .j-poster strong{font-size:20px;letter-spacing:.08em}
.journal.short .j-where{letter-spacing:.04em}
.journal.short .j-webart{max-width:250px}
.journal.short .j-chapter{--cap:50px;font-size:28px;margin:-4px 0 6px}
.journal.short .j-bare .j-chapter{margin-top:0}
.journal.short .j-bust{width:118px;height:148px}
.journal.short .j-tail{width:min(180px,60%);margin-bottom:0}
.journal.narrow .j-chapter{--cap:66px;font-size:37px}
.journal.short .j-spec{width:min(100px,100%)}
.journal.short .j-specimen{min-height:0}
.journal.short .j-plant{flex-basis:min(56%,200px);margin:-12px 0 -30px}
.journal.short .j-name{font-size:19px}
.journal.narrow .j-specimen,.journal.narrow .j-specimen.j-flip{display:flow-root}
.journal.narrow .j-plant{float:left;width:184px;height:230px;margin:-4px 0 -14px -12px}
.journal.narrow .j-flip .j-plant{float:right;margin:-4px 0 -14px}
.journal.narrow .j-specimen figcaption{text-align:left;padding-top:16px}
.journal.narrow .j-specimen .j-name{display:flow-root}   /* its rule stops at the sketch */
.journal.narrow .j-flip figcaption{text-align:right}
.journal.narrow .j-name{font-size:19px;background-size:100% 9px}
.journal.short .j-running{height:17px;font-size:14px}
.journal.short .j-foot{height:20px}
.journal.short .j-tabs{gap:4px;width:128px}
.journal.short .j-tabs:has(.j-tab:nth-child(9)){gap:2px;padding-top:38px}
.journal.short .j-tab{height:40px;line-height:40px;width:114px;padding-left:14px}
.journal.short .j-tab:after{display:none}
.journal.short .j-tab[aria-selected="true"]{padding-left:12px}
.journal.short .j-tab[aria-selected="true"]{width:128px}
.journal.short .j-h{font-size:21px;margin-bottom:6px}
.journal.short .j-nav{bottom:10px}
.journal.short .j-hint{display:none}
.journal.short .j-corner{width:30px;height:30px;background-size:30px}
@media (prefers-reduced-motion:reduce){.j-leaf{display:none}.journal .j-tab{transition:none}.j-soak{animation:none}}
`;
