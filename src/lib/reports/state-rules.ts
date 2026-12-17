import { kgToLb, lToYd3 } from '../units.ts';
import type { MonthTotal, WeekTotal } from './types.ts';

export type Tier = 'exempt' | 'registration' | 'not_evaluated';

export interface TierEvaluation {
	tier: Tier;
	label: string;
	summary: string;
	/** Months whose average weekly intake was over the exemption limit. */
	monthsOver: string[];
	/** Weeks over the single-week cap. */
	weeksOverCap: string[];
	busiestWeek: { weekStart: string; lb: number; yd3: number } | null;
	busiestMonthAvg: { month: string; lbPerWeek: number; yd3PerWeek: number } | null;
}

export interface StateRule {
	state: string;
	agency: string;
	citation: string;
	/** Exemption limits for source-separated organics / food scraps per week. */
	weeklyLimitLb: number;
	weeklyLimitYd3: number;
	/** Hard cap on any single week, if the state sets one. */
	singleWeekCapLb: number | null;
	contact: string;
	evaluate(months: MonthTotal[], weeks: WeekTotal[]): TierEvaluation;
}

/**
 * New York, 6 NYCRR Part 361-3. A composting site is exempt while it accepts, measured on a
 * monthly average, no more than 1,000 pounds or 1 cubic yard of food scraps per week (whichever
 * is greater), and no more than 2,000 pounds in any single week. Above that it must register.
 */
export const NEW_YORK: StateRule = {
	state: 'NY',
	agency: 'NYS Department of Environmental Conservation',
	citation: '6 NYCRR Part 361-3',
	weeklyLimitLb: 1000,
	weeklyLimitYd3: 1,
	singleWeekCapLb: 2000,
	contact: 'OrganicsAnnualReports@dec.ny.gov or your DEC regional permit administrator',
	evaluate(months, weeks) {
		const monthsOver: string[] = [];
		let busiestMonthAvg: TierEvaluation['busiestMonthAvg'] = null;
		for (const m of months) {
			const weeksInMonth = Math.max(1, m.days) / 7;
			const lbPerWeek = kgToLb(m.foodScrapsKg) / weeksInMonth;
			const yd3PerWeek = lToYd3(m.foodScrapsL) / weeksInMonth;
			if (!busiestMonthAvg || lbPerWeek > busiestMonthAvg.lbPerWeek) {
				busiestMonthAvg = { month: m.month, lbPerWeek, yd3PerWeek };
			}
			// "Whichever is greater": over the limit only when both measures are exceeded.
			if (lbPerWeek > this.weeklyLimitLb && yd3PerWeek > this.weeklyLimitYd3) {
				monthsOver.push(m.month);
			}
		}
		const weeksOverCap: string[] = [];
		let busiestWeek: TierEvaluation['busiestWeek'] = null;
		for (const w of weeks) {
			const lb = kgToLb(w.foodScrapsKg);
			const yd3 = lToYd3(w.foodScrapsL);
			if (!busiestWeek || lb > busiestWeek.lb) busiestWeek = { weekStart: w.weekStart, lb, yd3 };
			if (this.singleWeekCapLb !== null && lb > this.singleWeekCapLb) weeksOverCap.push(w.weekStart);
		}
		const over = monthsOver.length > 0 || weeksOverCap.length > 0;
		return {
			tier: over ? 'registration' : 'exempt',
			label: over ? 'Registration required' : 'Exempt',
			summary: over
				? `Food scrap intake went over the Part 361-3 exemption limit (${monthsOver.length} month${monthsOver.length === 1 ? '' : 's'} over the 1,000 lb / 1 yd³ weekly average, ${weeksOverCap.length} week${weeksOverCap.length === 1 ? '' : 's'} over 2,000 lb). The site needs a DEC registration.`
				: 'Food scrap intake stayed within the Part 361-3 exemption limits: no month averaged more than 1,000 lb and 1 yd³ a week, and no week went over 2,000 lb.',
			monthsOver,
			weeksOverCap,
			busiestWeek,
			busiestMonthAvg
		};
	}
};

export const STATE_RULES: Record<string, StateRule> = { NY: NEW_YORK };

export function stateRule(state: string): StateRule | undefined {
	return STATE_RULES[state.toUpperCase()];
}
