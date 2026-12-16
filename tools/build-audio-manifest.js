/* ==========================================================================
   Сборка assets/audio/manifest.json — списка аудиофайлов для сайта.

   GitHub Pages не умеет отдавать содержимое каталога, поэтому страница
   берёт список записей из манифеста. Имя файла в манифесте должно
   совпадать с именем на диске.

   Запуск из корня репозитория:
       node tools/build-audio-manifest.js
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const audioDir = path.join(root, 'assets', 'audio');
const manifestPath = path.join(audioDir, 'manifest.json');

const AUDIO_EXT = ['.mp3', '.m4a', '.ogg', '.wav', '.aac', '.flac'];

if (!fs.existsSync(audioDir)) {
  console.error('Нет каталога assets/audio');
  process.exit(1);
}

const files = fs
  .readdirSync(audioDir)
  .filter((name) => {
    if (name === 'manifest.json') return false;
    if (name.startsWith('.')) return false;
    return AUDIO_EXT.includes(path.extname(name).toLowerCase());
  })
  .sort();

fs.writeFileSync(manifestPath, JSON.stringify(files, null, 2) + '\n', 'utf8');

console.log(`manifest.json: ${files.length} файл(ов)`);
files.forEach((f) => console.log('  ' + f));
