/**
 * Compara las fuentes del juego con el sitio en producción. Sale con error si falta un héroe o
 * artefacto, o si un ícono roto se puede arreglar (CeciliaBot ya tiene la imagen).
 *
 * Uso: node scripts/qa/check-content.mjs
 */

const SITE = process.env.SITE_API || 'https://moccasin-sparrow-217730.hostingersite.com/api';
const FRIBBELS = 'http://e7-optimizer-game-data.s3-accelerate.amazonaws.com';
const CECILIA = 'https://cecilia-bot-api.vercel.app/api/v1';

/** Entradas de Fribbels repetidas con otra grafía (igual que ARTIFACT_ALIASES en SyncFribbelsData). */
const ALIASES = new Set(['elegiac-candles']);

const slug = (name) =>
    name.toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Reintenta los cortes de red: sin esto un timeout suelto hacia el hosting dispara una falsa alarma. */
async function request(url, options, attempts = 4) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await fetch(url, { ...options, signal: AbortSignal.timeout(60000) });
        } catch (error) {
            if (attempt >= attempts) throw error;
            await new Promise((resolve) => setTimeout(resolve, 15000 * attempt));
        }
    }
}

async function getJson(url) {
    const res = await request(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    return res.json();
}

async function loads(url) {
    try {
        return (await request(url, { method: 'HEAD' }, 2)).ok;
    } catch {
        return false;
    }
}

const [heroSource, artifactSource, heroes, artifacts, cecilia] = await Promise.all([
    getJson(`${FRIBBELS}/herodata.json`),
    getJson(`${FRIBBELS}/artifactdata.json`),
    getJson(`${SITE}/heroes?per_page=1000`),
    getJson(`${SITE}/artifacts?per_page=1000`),
    getJson(`${CECILIA}/getList?list=artifact`),
]);

const heroKeys = new Set(heroes.data.flatMap((h) => [h.hero_code, h.slug, slug(h.name)]));
const missingHeroes = Object.values(heroSource)
    .filter((h) => !heroKeys.has(h.code) && !heroKeys.has(slug(h.name)))
    .map((h) => h.name);

const artifactSlugs = new Set(artifacts.data.map((a) => a.slug));
const missingArtifacts = Object.keys(artifactSource).filter((name) => !ALIASES.has(slug(name)) && !artifactSlugs.has(slug(name)));

const fixable = new Set(cecilia.map((a) => slug(a.name)));
const brokenIcons = [];
for (let i = 0; i < artifacts.data.length; i += 8) {
    await Promise.all(
        artifacts.data.slice(i, i + 8).map(async (a) => {
            if (fixable.has(a.slug) && !(await loads(a.icon))) brokenIcons.push(a.slug);
        }),
    );
}

const problems = [
    ['Héroes que faltan', missingHeroes],
    ['Artefactos que faltan', missingArtifacts],
    ['Íconos de artefacto rotos', brokenIcons],
].filter(([, list]) => list.length);

for (const [title, list] of problems) console.log(`${title} (${list.length}): ${list.join(', ')}`);
if (!problems.length) console.log('Sin faltantes.');
process.exit(problems.length ? 1 : 0);
