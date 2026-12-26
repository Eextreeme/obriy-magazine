const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y',
  і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's',
  т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia',
}; // prettier-ignore

/** На початку слова ці літери за офіційними правилами транслітеруються інакше: «Який» → «yakyi». */
const WORD_START: Record<string, string> = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };

/** «Зимове світло» → «zymove-svitlo». */
export function slugify(text: string): string {
  const prepared = text
    .toLowerCase()
    .replace(/['’ʼ]/g, '')
    .replace(/(?<!\p{L})[єїйюя]/gu, (letter) => WORD_START[letter]!)
    .replaceAll('зг', 'zgh');
  const latin = [...prepared].map((char) => MAP[char] ?? char).join('');
  return (
    latin
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'material'
  );
}
