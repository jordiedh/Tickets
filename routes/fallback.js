// fallback.js - Catch-all route handler for 404 pages

// ──────────────────────────────────────────────────────
// DEPENDENCIES
// ──────────────────────────────────────────────────────
import fs from 'fs';
import { ticketCounts, getCountColour, agentData } from '../util/dashboardUtil.js';

// Load static map data
const maps = JSON.parse(fs.readFileSync(new URL('../maps.json', import.meta.url)));

// ──────────────────────────────────────────────────────
// ROUTE REGISTRATION
// ──────────────────────────────────────────────────────
export function registerFallbackRoute(app) {

	// ──────────────────────────────────────────────────────
	// GET * - Catch-all 404 handler
	// ──────────────────────────────────────────────────────
	app.get('*', (req, res) => {
		res.render('404.ejs', {
			ticketCounts,
			getCountColour,
			maps,
			sortedAgents: {}, // fallback route doesn't need sorted agent data
			agentShift: agentData.percentageOfShift,
			superuser: global.superuser,
			away: agentData.away,
			awayPast: agentData.awayPast
		});
	});
}
