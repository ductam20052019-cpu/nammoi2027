import { cp, mkdir, rm } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output);

const publicFiles = [
  'index.html', 'favicon.svg',
  'styles.css', 'intro.css', 'year-transition.css',
  'script.js', 'config.js', 'audio.js', 'night.js',
  'assets/fonts', 'assets/audio/new-year-bgm.mp3',
  'assets/images/tiny.webp', 'assets/images/night-lake.webp',
  'assets/images/night-lake-mobile.webp', 'assets/images/new-year-horse.svg',
  'assets/images/new-year-goat.svg', 'assets/images/social-preview.jpg',
];

for (const file of publicFiles) {
  await cp(new URL(file, import.meta.url), new URL(file, output), { recursive: true });
}
