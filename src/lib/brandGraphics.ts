// Vector-to-PNG generators so PDF and previews always have crisp Danantara, CITAR, KAI logos
// and the reference diagonal orange/blue corner ribbons — 100% offline with zero network calls.

function renderSvgToPngDataUrl(svgString: string, width: number, height: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal merender logo vektor'));
    };
    img.src = url;
  });
}

export const DANANTARA_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 88" width="360" height="88">
  <rect x="6" y="10" width="68" height="68" rx="14" fill="#111111"/>
  <path d="M18 32 C34 26, 52 28, 66 36 C56 44, 42 48, 22 46 Z" fill="#FFFFFF"/>
  <path d="M22 48 C40 50, 56 44, 66 36 L66 56 C52 66, 32 68, 18 62 Z" fill="#DC2626"/>
  <text x="90" y="42" font-family="Arial, Roboto, sans-serif" font-weight="700" font-size="34" fill="#111111" letter-spacing="-0.5">Danantara</text>
  <text x="90" y="72" font-family="Arial, Roboto, sans-serif" font-weight="700" font-size="34" fill="#111111" letter-spacing="-0.5">Indonesia</text>
</svg>`.trim();

export const CITAR_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 76" width="280" height="76">
  <g transform="translate(8, 10)" font-family="Arial, Roboto, sans-serif" font-weight="900" font-size="58" letter-spacing="1">
    <text x="0" y="49" fill="#233A7F">CIT</text>
    <text x="114" y="49" fill="#EE6C2D">AR</text>
  </g>
  <rect x="8" y="61" width="110" height="4" rx="2" fill="#233A7F" opacity="0.2"/>
  <rect x="122" y="61" width="84" height="4" rx="2" fill="#EE6C2D" opacity="0.4"/>
</svg>`.trim();

export const KAI_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 82" width="220" height="82">
  <g transform="translate(10,6)">
    <!-- K -->
    <polygon points="0,4 22,4 15,66 -7,66" fill="#233A7F"/>
    <polygon points="48,4 72,4 34,36 22,36" fill="#233A7F"/>
    <polygon points="22,35 37,35 60,66 36,66" fill="#233A7F"/>
    <!-- A stylized orange/blue dynamic swoosh -->
    <polygon points="88,4 114,4 126,66 102,66" fill="#EE6C2D"/>
    <polygon points="88,4 106,4 66,66 46,66" fill="#EE6C2D"/>
    <polygon points="74,40 116,40 112,52 68,52" fill="#233A7F"/>
    <!-- I -->
    <polygon points="146,4 170,4 162,66 138,66" fill="#233A7F"/>
  </g>
</svg>`.trim();

export const CORNER_RIBBONS_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220" width="600" height="220">
  <polygon points="160,220 600,18 600,72 260,220" fill="#EE6C2D"/>
  <polygon points="315,220 600,98 600,162 435,220" fill="#F59E0B" opacity="0.22"/>
  <polygon points="365,220 600,118 600,220" fill="#233A7F"/>
</svg>`.trim();

let cachedDefaults: {
  danantara: string;
  citar: string;
  kai: string;
  ribbons: string;
} | null = null;

export async function getDefaultBrandPngs() {
  if (cachedDefaults) return cachedDefaults;
  const [danantara, citar, kai, ribbons] = await Promise.all([
    renderSvgToPngDataUrl(DANANTARA_SVG, 720, 176),
    renderSvgToPngDataUrl(CITAR_SVG, 560, 152),
    renderSvgToPngDataUrl(KAI_SVG, 440, 164),
    renderSvgToPngDataUrl(CORNER_RIBBONS_SVG, 900, 330),
  ]);
  cachedDefaults = { danantara, citar, kai, ribbons };
  return cachedDefaults;
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
