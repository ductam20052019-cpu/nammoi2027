import { cp, mkdir, rm } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output);

const publicFiles = [
  'index.html', 'favicon.svg',
  'styles.css', 'intro.css', 'year-transition.css', 'tiny-character.css',
  'script.js', 'config.js', 'audio.js', 'night.js', 'celebration.js', 'tiny-character.js', 'tiny-space.js',
  'assets/fonts', 'assets/audio/tiny-2027-bgm.mp3',
  'assets/audio/fireworks-launch.mp3', 'assets/audio/fireworks-boom.mp3', 'assets/audio/fireworks-crackle.mp3',
  'assets/images/tiny.webp', 'assets/images/night-lake.webp',
  'assets/images/night-lake-mobile.webp', 'assets/images/new-year-horse.svg',
  'assets/images/new-year-goat.svg', 'assets/images/social-preview.jpg',
];

for (const file of publicFiles) {
  await cp(new URL(file, import.meta.url), new URL(file, output), { recursive: true });
}
