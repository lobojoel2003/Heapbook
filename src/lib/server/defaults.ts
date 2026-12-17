import { galToL, lbYd3ToKgM3, type UnitSystem } from '../units.ts';

export interface DefaultMaterial {
	name: string;
	kind: 'food_scraps' | 'carbon' | 'yard_trim' | 'other';
	densityKgM3: number;
	densitySource: string;
	colorSlot: number;
}

const TYPICAL = 'Typical value. Weigh a known volume to calibrate it for your site.';

/** Bulk densities used to turn bucket volumes into weights. */
export const DEFAULT_MATERIALS: DefaultMaterial[] = [
	{
		name: 'Food scraps',
		kind: 'food_scraps',
		densityKgM3: lbYd3ToKgM3(463),
		densitySource: 'U.S. EPA Volume-to-Weight Conversion Factors (2016): food waste, 463 lb/yd³',
		colorSlot: 1
	},
	{
		name: 'Leaves',
		kind: 'carbon',
		densityKgM3: lbYd3ToKgM3(250),
		densitySource: TYPICAL,
		colorSlot: 2
	},
	{
		name: 'Wood chips',
		kind: 'carbon',
		densityKgM3: lbYd3ToKgM3(500),
		densitySource: TYPICAL,
		colorSlot: 3
	}
];

export function defaultContainers(system: UnitSystem): { name: string; volumeL: number }[] {
	if (system === 'metric') {
		return [
			{ name: '5 L caddy', volumeL: 5 },
			{ name: '10 L pail', volumeL: 10 },
			{ name: '20 L bucket', volumeL: 20 },
			{ name: '120 L bin', volumeL: 120 },
			{ name: '240 L bin', volumeL: 240 }
		];
	}
	return [
		{ name: '1 gal pail', volumeL: galToL(1) },
		{ name: '2 gal pail', volumeL: galToL(2) },
		{ name: '5 gal bucket', volumeL: galToL(5) },
		{ name: '32 gal bin', volumeL: galToL(32) },
		{ name: '64 gal toter', volumeL: galToL(64) }
	];
}

export const US_STATES: [string, string][] = [
	['AL', 'Alabama'],
	['AK', 'Alaska'],
	['AZ', 'Arizona'],
	['AR', 'Arkansas'],
	['CA', 'California'],
	['CO', 'Colorado'],
	['CT', 'Connecticut'],
	['DE', 'Delaware'],
	['DC', 'District of Columbia'],
	['FL', 'Florida'],
	['GA', 'Georgia'],
	['HI', 'Hawaii'],
	['ID', 'Idaho'],
	['IL', 'Illinois'],
	['IN', 'Indiana'],
	['IA', 'Iowa'],
	['KS', 'Kansas'],
	['KY', 'Kentucky'],
	['LA', 'Louisiana'],
	['ME', 'Maine'],
	['MD', 'Maryland'],
	['MA', 'Massachusetts'],
	['MI', 'Michigan'],
	['MN', 'Minnesota'],
	['MS', 'Mississippi'],
	['MO', 'Missouri'],
	['MT', 'Montana'],
	['NE', 'Nebraska'],
	['NV', 'Nevada'],
	['NH', 'New Hampshire'],
	['NJ', 'New Jersey'],
	['NM', 'New Mexico'],
	['NY', 'New York'],
	['NC', 'North Carolina'],
	['ND', 'North Dakota'],
	['OH', 'Ohio'],
	['OK', 'Oklahoma'],
	['OR', 'Oregon'],
	['PA', 'Pennsylvania'],
	['PR', 'Puerto Rico'],
	['RI', 'Rhode Island'],
	['SC', 'South Carolina'],
	['SD', 'South Dakota'],
	['TN', 'Tennessee'],
	['TX', 'Texas'],
	['UT', 'Utah'],
	['VT', 'Vermont'],
	['VA', 'Virginia'],
	['WA', 'Washington'],
	['WV', 'West Virginia'],
	['WI', 'Wisconsin'],
	['WY', 'Wyoming']
];
