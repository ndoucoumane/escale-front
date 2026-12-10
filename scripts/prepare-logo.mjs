/**
 * Prépare les déclinaisons d'interface du logo officiel ESCALE (brand/logo_escale.jpg).
 *
 * Le logo n'est jamais redessiné : on se contente de
 *  - rogner les marges blanches,
 *  - convertir le fond blanc en transparence (« color to alpha », sans altérer les teintes),
 *  - isoler l'étoile (emblème) par découpe, pour la sidebar réduite et le favicon,
 *  - produire une version négative pour les fonds de marque (vert → blanc, or conservé).
 *
 * Usage : npm run assets:logo
 */
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'brand/logo_escale.jpg');
const logosDir = path.join(root, 'src/assets/logos');
const publicDir = path.join(root, 'public');

/**
 * Limites de l'emblème dans le logo rogné (px), relevées sur le fichier source : le texte (« ESCALE »
 * et la mention) commence en x = 128 et s'arrête en y = 121 ; seule l'aile dorée dépasse x = 128, plus bas.
 */
const MARK_WIDTH = 132;
const TEXT_START_X = 128;
const TEXT_BOTTOM_Y = 124;

/** Convertit le blanc en transparence : alpha = écart maximal au blanc, couleur « dé-mélangée ». */
function whiteToAlpha({ data, info }) {
  const { width, height, channels } = info;
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0, o = 0; i < data.length; i += channels, o += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const alpha = Math.max(255 - r, 255 - g, 255 - b) / 255;
    const unmix = (c) => (alpha === 0 ? 0 : Math.round((c - 255 * (1 - alpha)) / alpha));
    out[o] = unmix(r);
    out[o + 1] = unmix(g);
    out[o + 2] = unmix(b);
    out[o + 3] = Math.round(alpha * 255);
  }
  return { data: out, info: { width, height, channels: 4 } };
}

const trimmed = await sharp(source).trim({ threshold: 20 }).raw().toBuffer({ resolveWithObject: true });
const transparent = whiteToAlpha(trimmed);
const raw = { raw: transparent.info };

await sharp(transparent.data, raw)
  .png({ compressionLevel: 9 })
  .toFile(path.join(logosDir, 'logo-escale.png'));

/**
 * Version négative, pour le vert profond (sidebar) : le vert du logo n'y atteint que 1,7:1 de contraste.
 * Les pixels verts deviennent blancs, les pixels dorés (rouge > vert) gardent leur teinte d'origine ;
 * le tracé (forme de l'alpha) est inchangé.
 */
const reversed = Buffer.from(transparent.data);
const sourceChannels = trimmed.info.channels;
for (let o = 0, i = 0; o < reversed.length; o += 4, i += sourceChannels) {
  const [r, g, b] = [reversed[o], reversed[o + 1], reversed[o + 2]];
  if (r > g && r - b > 40) {
    // Or : teinte d'origine du fichier source (la transparence l'assombrirait sur fond foncé).
    reversed[o] = trimmed.data[i];
    reversed[o + 1] = trimmed.data[i + 1];
    reversed[o + 2] = trimmed.data[i + 2];
  } else {
    reversed[o] = reversed[o + 1] = reversed[o + 2] = 255;
  }
  // Tracés pleins : l'alpha issu du blanc est partiel sur les teintes claires ; les bords restent lissés.
  reversed[o + 3] = Math.min(255, Math.round(reversed[o + 3] * 1.6));
}
await sharp(reversed, raw)
  .png({ compressionLevel: 9 })
  .toFile(path.join(logosDir, 'logo-escale-reversed.png'));

// Emblème : découpe de la partie gauche, en effaçant le bord du « E » qui empiète sur la zone.
const { width } = transparent.info;
const mark = Buffer.from(transparent.data);
for (let y = 0; y <= TEXT_BOTTOM_Y; y++) {
  for (let x = TEXT_START_X; x < MARK_WIDTH; x++) mark[(y * width + x) * 4 + 3] = 0;
}
const markImage = sharp(mark, raw).extract({
  left: 0,
  top: 0,
  width: MARK_WIDTH,
  height: transparent.info.height,
});
const markBuffer = await markImage.png().toBuffer();
const squareMark = sharp(markBuffer)
  .trim({ threshold: 1 })
  .resize(160, 160, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });

await squareMark.clone().png({ compressionLevel: 9 }).toFile(path.join(logosDir, 'logo-mark.png'));
await squareMark.clone().resize(64, 64).png().toFile(path.join(publicDir, 'favicon.png'));
await squareMark
  .clone()
  .resize(180, 180)
  .flatten({ background: '#ffffff' })
  .png()
  .toFile(path.join(publicDir, 'apple-touch-icon.png'));

console.log('Logos générés dans src/assets/logos et public/.');
