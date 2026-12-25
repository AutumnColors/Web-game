export const template=`<style>
*{box-sizing:border-box}#inside{margin:auto;max-width:940px;padding:clamp(14px,4vw,36px);padding-top:calc(var(--viewer-top,60px) + 12px);background:#101522;color:#eff3ff;font:15px system-ui}h1{letter-spacing:-1.4px;font-size:clamp(28px,5vw,42px);margin:0 0 18px}h1 span{color:#65e4cf}nav,footer,section{display:flex;gap:7px;align-items:center;flex-wrap:wrap}button{font:inherit;color:inherit;border:1px solid #374259;border-radius:10px;background:#1a2234;min-height:40px;padding:0 13px;cursor:pointer}button:hover{border-color:#65e4cf}button.active{background:#76ead3;color:#092f30;border-color:transparent;font-weight:650}#nums{margin:10px 0 18px}#nums small{width:100%}#nums{gap:4px}#nums button{flex:auto;padding:0 2px}small,aside{color:#acbad2}small{font-size:11px;text-transform:uppercase;letter-spacing:1.6px;font-weight:650}section,footer{justify-content:space-between}main{border-radius:20px;border:1px solid #33415c;overflow:hidden;background:#161f32}section,footer{padding:14px 17px}strong{font:22px Georgia;color:#79f1d8}svg{width:100%;height:clamp(290px,47svh,520px);display:block;background:radial-gradient(ellipse,#192d43,#0c1220);touch-action:none;cursor:crosshair}aside{margin:12px 2px;line-height:1.6;font-size:14px}b{font-weight:550}output{color:#ffcd83;font-size:22px}#pts{line-height:1.8}#zoom button{font-size:18px}#types button{flex:auto;padding:0 6px}#read{text-align:right}#read small{display:block}svg text{font:bold 14px system-ui;paint-order:stroke;stroke:#101928;stroke-width:4px}

[hidden]{display:none!important}
#mode{float:right;color:#ffcb79;margin-top:2px;padding:0 9px;font-size:14px}
h1{font-size:clamp(19px,5.6vw,39px);line-height:42px;letter-spacing:-.8px}
#studio{padding:12px;line-height:1.5}
#studio section{padding:6px 0;justify-content:flex-start}
#studio button{padding:0 9px;font-size:14px}
#colors{display:flex}
#colors button{width:38px;border:0;background:radial-gradient(circle,var(--ink) 10px,transparent 11px)}
#colors [aria-pressed=true]{outline:1px solid white;outline-offset:-4px;border-radius:50%}
button:disabled{opacity:.45}details{color:#bccbe4;margin-top:6px}summary{cursor:pointer;color:#71f2d6}
#atlas{position:fixed;inset:0;background:#091324}
#field{width:100%;height:100%;touch-action:none;cursor:crosshair}
#mini{float:right;width:106px;border-radius:10px;cursor:pointer}
#inside strong{font-size:17px}#inside section{padding:9px}
#inside input[type=number]{width:94px;background:#101522;color:white;padding:7px;border:1px solid #405372;border-radius:7px}

:host{font:13px system-ui;color:white;overflow:auto;touch-action:pan-y}
#inside{min-height:100%;padding-bottom:100px}
#bar,#legend{display:none}
#preview{max-height:calc(100dvh - 180px);overflow:auto;touch-action:pan-y}
#values,#reading{white-space:pre-line;font:12px/1.45 monospace;overflow-wrap:anywhere}
#central{font:12px/1.4 monospace;color:#86efcf;text-align:left;border:0;padding:4px;width:100%;background:#173636}
#enter{width:100%;margin-top:5px;background:#294953;color:white;border:0;min-height:34px}
#scale{position:fixed;bottom:8px;right:12px;text-align:right;font:11px monospace;text-shadow:0 1px 3px #000,0 0 2px #000;pointer-events:none}
#scale span{display:block;border-bottom:2px solid white;margin:3px 0 3px auto}
:host-context(.clean-view) #scale,:host-context(.clean-view) #preview{display:none}
#inside:not(.classic){position:fixed;inset:0;padding:0;max-width:none}
#inside:not(.classic) main{border:0;border-radius:0}
#inside:not(.classic) #plot{height:100dvh}
#inside:not(.classic) :is(#readPanel,footer){position:fixed;right:10px;max-width:calc(100% - 80px);background:#101624ed;border:1px solid #ffffff45;border-radius:11px;padding:9px}
#inside:not(.classic) #readPanel{top:calc(var(--viewer-top,60px) + 12px)}
#inside:not(.classic) footer{bottom:10px;gap:12px;pointer-events:none}
#inside:not(.classic) output{font-size:17px}
#inside:not(.classic) :is(#mini,#back,#deform,#explain,#mode,h1,nav,#studio,aside),#inside:not(.classic) main>section{display:none}
#layout{font:13px system-ui;margin-top:6px;color:#86efcf;min-height:36px;width:100%}
#inside.classic #readPanel{margin:12px 0;clear:both}
#inside.classic #deform{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
#inside.classic #plot{height:clamp(270px,43dvh,530px)}
#inside.classic h1{font-size:19px}
:host-context(.clean-view) #reading,:host-context(.clean-view) #inside footer{display:none}
</style>
<div id=atlas>
<canvas id=field aria-label="Upper half-plane"></canvas>
<canvas id=transition hidden aria-hidden="true" style="position:absolute;inset:0;pointer-events:none"></canvas>
<div id=bar hidden><b>Modular Worlds</b><select id=lens aria-label="Lens"><option>j</option><option>E₄</option><option>E₆</option><option>Shape</option><option>E₄ − 1</option><option>E₆ − 1</option></select>
<select id=color aria-label="Color"><option>Grayscale</option><option>Topographic</option><option>Relief</option><option>Tiles</option>
<option>Real</option><option>Imaginary</option><option>Phase</option><option>Phase + size</option><option>Magnitude</option></select>
<label><input type=checkbox id=domain checked> Domain</label>
<label><input type=checkbox id=points checked> Points</label>
<label><input type=checkbox id=links checked> Linked</label>
<label><input type=checkbox id=magnet checked> Magnet</label>
<select id=coordinates aria-label="Coordinates"><option value=half>Upper half-plane</option><option value=inverse>Inverted</option><option value=q>q-disk</option><option value=disk>Poincaré disk</option></select>
<select id=targets aria-label="Go to lattice"><option value="">Go to…</option></select></div>
<div id=legend style="max-width:calc(100% - 20px)">Tap for lattice · drag to pan · pinch to zoom<br>Dark → bright · increasing magnitude</div>
<output id=scale></output></div>
<div id=inside hidden><canvas width=148 height=112 id=mini title="Return to family"></canvas>
<button id=back style="margin-left:44px">← Family</button><div id=readPanel><div id=reading></div><button id=layout>Measure &amp; compare</button></div>
<form id=deform><label>Re τ <input id=real type=number step=any min=-20 max=20 required></label>
<label>Im τ <input id=imag type=number step=any min=.04 max=25 required></label> <button>Set</button></form>
<aside id=explain></aside>
<button id=mode>✧ Draw echoes</button><h1><span>⁙</span> Lattice Explorer</h1>
<nav id=types></nav><nav id=nums><small>Heegner d</small></nav>
<main><section><div><small>Steps</small><br><strong id=basis></strong></div><div id=zoom><button aria-label="Zoom out" id=minus>−</button> <button id=fit>Fit</button> <button aria-label="Zoom in" id=plus>+</button></div></section>
<svg id=plot aria-label="Lattice with selectable points"></svg>
<footer><div id=pts></div><div id=read><small>Distance</small><output id=result></output></div></footer><div id=studio hidden>
<div id=tip>Draw with one finger. Move or pinch with two.</div>
<section><div id=colors><button aria-label="Mint" aria-pressed="true" data-ink="#71f2d6" style="--ink:#71f2d6"></button><button aria-label="Apricot" aria-pressed="false" data-ink="#ffcb79" style="--ink:#ffcb79"></button><button aria-label="Lilac" aria-pressed="false" data-ink="#baa2ff" style="--ink:#baa2ff"></button><button aria-label="Rose" aria-pressed="false" data-ink="#ff859e" style="--ink:#ff859e"></button></div><button id=undo>Undo</button><button id=clear>Clear</button></section>
<section><button id=move aria-pressed=false>✥ Move</button><button id=bloom>✿ Add flower</button><label><input id=guides type=checkbox checked> Show dots</label></section>
<details><summary>What did I just make?</summary>
Every dot gets a copy of your stroke. Slide the whole design by one lattice step and it matches itself. That’s translation symmetry. Hide the dots and see if you can still find a step.</details></div></main>
<aside id=hint></aside><aside>Each point is m + nτ. The pair (m, n) counts steps along 1 and τ. Drag to move. Pinch to zoom.</aside>
</div>`
