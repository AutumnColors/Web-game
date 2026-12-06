/* Shared, same-origin album storage. Repository records are read-only; new lab captures
   live in the browser database until exported. */
(function (root) {
  'use strict';
  const degrees = [2, 4, 6], periods = [2, 3, 4, 5, 6, 7];
  const validCell = (degree, period) => degrees.includes(degree) && periods.includes(period);
  function validRecord(r) {
    return !!r && typeof r.id === 'string' && validCell(r.degree, r.period) &&
      Number.isFinite(r.c?.re) && Number.isFinite(r.c?.im) && Math.hypot(r.c.re,r.c.im)<=10;
  }
  function labLink(r) {
    if (!validRecord(r)) throw Error('Invalid album record');
    const params = new URLSearchParams({albumPeriod: r.period});
    const hash = (typeof r.labHash==='string' && /^#?f=julia&/.test(r.labHash) ? r.labHash : '') || 'f=julia&jp=' + r.degree + '&c=' + r.c.re + ',' + r.c.im +
      '&m=escape&x=0&y=0&w=' + (r.view?.w || 3.5) + '&r=0&it=' + (r.iterations || 800) + '&R=' + (r.escapeRadius || 4);
    return '../birth-of-structure-lab/?' + params + '#' + hash.replace(/^#/, '');
  }
  let dbPromise;
  function open() {
    return dbPromise ||= new Promise((resolve, reject) => {
      const request = indexedDB.open('julia-album-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('captures', {keyPath:'id'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function operation(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('captures', mode), request = fn(tx.objectStore('captures'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || request.error);
    });
  }
  async function save(record) {
    if (!validRecord(record) || !(record.image instanceof Blob)) throw Error('Invalid capture');
    return operation('readwrite', s => s.put(record));
  }
  const list = () => operation('readonly', s => s.getAll());
  const api = {degrees, periods, validCell, validRecord, labLink, save, list};
  if (typeof module !== 'undefined') module.exports = api;
  else root.JuliaAlbum = api;
})(globalThis);
