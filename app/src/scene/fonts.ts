import {loadFont as inter} from '@remotion/google-fonts/Inter';

/** Huruf Google yang dimuat sendiri (tidak perlu terpasang di komputer). Preview dan ekspor MP4 sama. */
const GOOGLE: Record<string, () => unknown> = {
	Inter: () => inter('normal', {weights: ['300', '400', '500', '600', '700', '800'], subsets: ['latin', 'latin-ext']}),
};
export const GOOGLE_FONTS = Object.keys(GOOGLE);
const done = new Set<string>();
/** Muat huruf sekali saja, saat pertama dipakai layer teks. */
export const pakaiFont = (f?: string) => {
	if (f && GOOGLE[f] && !done.has(f)) { done.add(f); GOOGLE[f](); }
};
