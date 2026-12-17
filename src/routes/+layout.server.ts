import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		user: locals.user,
		site: locals.site,
		sites: locals.sites.map((s) => ({ id: s.id, name: s.name })),
		build: {
			version: __APP_VERSION__,
			number: __BUILD_NUMBER__,
			sha: __GIT_SHA__,
			date: __BUILD_DATE__
		}
	};
};
