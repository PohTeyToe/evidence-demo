// Made-up company, made-up numbers. Larkspur Robotics does not exist.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Net cash by month. June is the factory down payment. December is the visitor's to set.
export const NET_CASH_JAN_NOV = [
	-312400, -298750, -341200, -365900, -402300, -4213500, -388100, -351600, -276450, -184300, -96750
];
export const DECEMBER_START = -60000;
export const DECEMBER_STORY = 8; // the first month above zero: eight dollars
export const PRESETS = [
	{ label: 'Still burning', value: -60000 },
	{ label: 'Almost there', value: -3000 },
	{ label: 'Broke even', value: 0 },
	{ label: 'First profit', value: 8 },
	{ label: 'Good month', value: 60000 },
	{ label: 'Huge month', value: 1200000 }
];
export const netCash = (december: number) => [...NET_CASH_JAN_NOV, december];

// Slider: position -100..100 maps to about -$1.3M..+$1.3M, fine near zero where the labels change.
export function sliderToValue(p: number): number {
	if (p === 0) return 0;
	const v = Math.pow(10, (Math.abs(p) / 100) * 6.1) - 1;
	const step = v < 20 ? 1 : v < 2000 ? 10 : v < 20000 ? 100 : v < 200000 ? 1000 : 10000;
	return Math.sign(p) * Math.round(v / step) * step;
}
export function valueToSlider(v: number): number {
	if (v === 0) return 0;
	return Math.sign(v) * Math.min(100, (Math.log10(Math.abs(v) + 1) / 6.1) * 100);
}
/** Plain dollars for the page's own text, never for the chart labels. */
export const plain = (v: number) =>
	(v < 0 ? '-$' : v > 0 ? '+$' : '$') + Math.abs(v).toLocaleString('en-US');

// Made-up cash bridges for the Waterfall section. Each ends in a computed Closing total.
export const WATERFALLS: { name: string; rows: { step: string; amount: number; kind?: 'total' }[] }[] = [
	{
		name: 'Small account',
		rows: [{ step: 'Opening', amount: 48200, kind: 'total' }, { step: 'Sales', amount: 8200 }, { step: 'Refunds', amount: -3100 }]
	},
	{
		name: 'Operating account',
		rows: [{ step: 'Opening', amount: 1204300, kind: 'total' }, { step: 'Sales', amount: 8200 }, { step: 'Refunds', amount: -3100 }]
	},
	{
		name: 'Deep in debt',
		rows: [{ step: 'Opening', amount: -1000000000, kind: 'total' }, { step: 'Repaid', amount: 1000 }]
	}
];
