"use strict";
// The session stays on the project RPC/edge path. Storage receives a separate
// upload token scoped to one random key in the private staging bucket.
async function uploadPaperMedia(file, token) {
  const english=globalThis.GTEN??(globalThis.GTPrefs?.lang==='en');
  const t=(ru,en)=>english?en:ru;
  function fail(status, message) { throw Object.assign(new Error(message), {status}); }
  const invalid = () => fail(400, t('Выберите фотографию JPEG, PNG, WebP или видео MP4, WebM.','Choose a JPEG, PNG or WebP photo, or an MP4 or WebM video.'));
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token))
    fail(401, t('Войдите в профиль ещё раз.','Please sign in again.'));
  if (!(file instanceof Blob) || typeof file.name !== 'string' || file.size < 16) invalid();
  const mime = file.type.split(';')[0].trim().toLowerCase();
  const ext = new Map([
    ['image/jpeg','jpg'], ['image/png','png'], ['image/webp','webp'],
    ['video/mp4','mp4'], ['video/webm','webm']
  ]).get(mime);
  const suffix = file.name.split('.').pop().toLowerCase();
  if (!ext || !file.name.includes('.') || (suffix === 'jpeg' ? 'jpg' : suffix) !== ext) invalid();
  const video = mime.startsWith('video/');
  const size = file.size;
  if (size > (video ? 40 : 6) * 1024 * 1024)
    fail(413, video ? t('Выберите видео до 40 МБ.','Choose a video up to 40 MB.') : t('Выберите фотографию до 6 МБ.','Choose a photo up to 6 MB.'));
  const bytes = new Uint8Array(await file.slice(0,512).arrayBuffer());
  const marker = (offset, tag) => [...tag].every((c,i) => bytes[offset+i] === c.charCodeAt(0));
  const signature = {
    jpg: () => marker(0, '\xff\xd8\xff'),
    png: () => marker(0, '\x89PNG\r\n\x1a\n') && marker(12, 'IHDR'),
    webp: () => marker(0, 'RIFF') && marker(8, 'WEBPVP8') && [32,76,88].includes(bytes[15]),
    mp4: () => marker(4, 'ftyp') &&
      !/^(?:avif|avis|heic|heix|mif1|msf1|M4A )$/.test(String.fromCharCode(...bytes.slice(8,12))),
    webm: () => marker(0, '\x1a\x45\xdf\xa3') && bytes.some((b,i) => b === 0x42 && marker(i, '\x42\x82\x84webm'))
  };
  if (!signature[ext]()) fail(400, t('Содержимое файла не соответствует его формату.','The file contents don’t match its format.'));
  const config = window.GT_CLOUD;
  if (!config || !config.key || !config.base.startsWith('https://'))
    fail(503, t('Загрузка файлов сейчас недоступна.','Uploads are currently unavailable.'));
  const root = config.base.replace(/\/+$/,'');
  const validKey = key => typeof key === 'string' && /^[a-f0-9]{32}\.(jpg|png|webp|mp4|webm)$/.test(key) && key.endsWith('.'+ext);
  const options = {credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer'};
  async function send(url, init, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url,{...options,...init,signal:controller.signal});
      if (response.status === 401) fail(401, t('Сеанс завершён. Войдите в профиль снова.','Your session expired. Please sign in again.'));
      if (response.status === 403) fail(403, t('Загружать файлы может только владелец.','Only the owner can upload files.'));
      if ([400,413,422].includes(response.status)) fail(response.status, t('Проверьте размер и формат файла.','Check the file size and format.'));
      if (!response.ok) throw new Error();
      return init.method === 'PUT' ? null : await response.json();
    } catch (error) {
      if (error.status) throw error;
      fail(503, t('Не удалось загрузить файл. Проверьте соединение и повторите попытку.','Couldn’t upload the file. Check your connection and try again.'));
    } finally { clearTimeout(timer); }
  }
  const command = (op, key) => send(root+'/functions/v1/paper-upload',{
    method:'POST', headers:{'Content-Type':'application/json', apikey:config.key},
    body:JSON.stringify({op,token,mime,size,key})
  },op === 'cancel' ? 4500 : 65000);
  const signed = await command('sign');
  if (!validKey(signed?.key) || typeof signed.uploadToken !== 'string' || !signed.uploadToken)
    fail(503, t('Не удалось подготовить загрузку.','Couldn’t prepare the upload.'));
  try {
    const url = new URL(root+'/storage/v1/object/upload/sign/paper-staging/'+signed.key);
    url.searchParams.set('token',signed.uploadToken);
    await send(url.href,{
      method:'PUT', headers:{'Content-Type':mime, apikey:config.key}, body:file
    },video ? 600000 : 120000);
    const result = await command('finish',signed.key);
    if (!validKey(result?.key)) fail(503, t('Не удалось подтвердить загрузку файла.','Couldn’t confirm the upload.'));
    return result.key;
  } catch (error) {
    if (![401,403,422].includes(error.status)) await command('cancel',signed.key).catch(()=>{});
    throw error;
  }
}
