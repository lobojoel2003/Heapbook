/** Small helpers shared by the SVG charts. */

/** Round tick values from 0 to at least `max`, about `count` steps. */
export function niceTicks(max: number, count = 4): number[] {
	if (!(max > 0)) return [0, 1];
	const raw = max / count;
	const mag = 10 ** Math.floor(Math.log10(raw));
	const norm = raw / mag;
	const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
	const ticks: number[] = [];
	for (let v = 0; v <= max + step * 0.999; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
	if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
	return ticks;
}

/** Ticks spanning [min, max] that include both ends. */
export function rangeTicks(min: number, max: number, count = 4): number[] {
	if (!(max > min)) return [min, min + 1];
	const raw = (max - min) / count;
	const mag = 10 ** Math.floor(Math.log10(raw));
	const norm = raw / mag;
	const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
	const start = Math.floor(min / step) * step;
	const ticks: number[] = [];
	for (let v = start; v < max + step; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
	return ticks;
}

/** Compact tick label: 950, 1,200, 12K, 1.5M. */
export function tickLabel(v: number): string {
	const abs = Math.abs(v);
	if (abs >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
	if (abs >= 10_000) return `${+(v / 1000).toFixed(1)}K`;
	return v.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

/** A column path: square at the baseline, 4px rounded corners at the data end. */
export function columnPath(x: number, y: number, w: number, h: number, r = 4): string {
	if (h <= 0) return '';
	const rr = Math.min(r, w / 2, h);
	return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}
