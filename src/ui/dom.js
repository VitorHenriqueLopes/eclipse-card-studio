export const $ = (id) => document.getElementById(id);
export const opts = (rows, blank = false) =>
  (blank ? '<option value="0">Nenhuma</option>' : '') +
  rows.map(([id, name]) => '<option value="' + id + '">' + escapeHtml(name) + '</option>').join('');
export function escapeHtml(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
export const val = (id) => $(id).value;
export const num = (id) => +val(id);
export const file = (id) => $('f_' + id).files[0];
export function download(data, name, mime = 'application/octet-stream') {
  const b = data instanceof Blob ? data : new Blob([data], { type: mime });
  const url = URL.createObjectURL(b),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function slug(s) {
  return (
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'card'
  );
}
export function status(txt, ok) {
  $('status').textContent = txt;
  $('status').className = 'status ' + (ok ? 'ok' : 'err');
}
export async function asBytes(f) {
  return new Uint8Array(await f.arrayBuffer());
}
