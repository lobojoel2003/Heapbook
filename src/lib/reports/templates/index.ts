import type { ReportTemplate } from '../types.ts';
import { funderCity } from './funder-city.ts';
import { funderGrant } from './funder-grant.ts';
import { stateGeneric } from './state-generic.ts';
import { stateNewYork } from './state-ny.ts';

export const TEMPLATES: ReportTemplate[] = [funderGrant, funderCity, stateNewYork, stateGeneric];

export function getTemplate(id: string): ReportTemplate | undefined {
	return TEMPLATES.find((t) => t.id === id);
}

/** Templates that fit a site: every funder template, its state's template, and the generic one. */
export function templatesForState(state: string): ReportTemplate[] {
	return TEMPLATES.filter((t) => t.kind === 'funder' || !t.state || t.state === state.toUpperCase());
}
