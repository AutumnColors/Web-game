'use strict';
(() => {
  const A = window.JuliaAlbum, group = document.getElementById('capAlbum'),
    select = document.getElementById('capAlbumPeriod'), button = document.getElementById('capAlbumSave');
  if (!A || !group) return;
  let capture = null;
  const requested = Number(new URLSearchParams(location.search).get('albumPeriod'));
  if (A.periods.includes(requested)) select.value = String(requested);
  window.JuliaAlbumCapture = {
    sync(value) {
      capture = value;
      const config = value?.meta?.config;
      group.hidden = !A.periods.includes(requested) || !(config?.fractal === 'julia' && A.degrees.includes(config.power));
      group.style.display = group.hidden ? 'none' : '';
      button.disabled = !select.value;
    }
  };
  select.onchange = () => { button.disabled = !select.value; };
  button.onclick = async () => {
    const current = capture, period = Number(select.value), image = shots?.clean;
    const config = current?.meta?.config;
    if (!config || config.fractal !== 'julia' || !A.validCell(config.power, period) || !image) return;
    button.disabled = true;
    try {
      const record = {
        id: crypto.randomUUID(), degree: config.power, period,
        title: 'Lab capture', c: {...config.seed}, created: new Date().toISOString(),
        status: 'User-selected candidate · not independently verified',
        note: current.meta.captureQuality === 'settled' ? 'Captured from a settled lab render.' : 'Captured from a current preview frame.',
        iterations: config.iterations?.limit, escapeRadius: config.escapeRadius,
        labHash: current.labHash, metadata: current.meta, image
      };
      await A.save(record);
      window.FractalLab.toast('Saved to Julia Album');
      button.textContent = 'Saved ✓';
    }catch(e){window.FractalLab.toast('Album save failed: '+e.message,5000);}
    finally{button.disabled=false;setTimeout(()=>{button.textContent='Save to Julia Album';},1500);}
  };
})();
