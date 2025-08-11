// routes/dashboard.js - Routes for dashboard, sick page, and leave entry form

// ──────────────────────────────────────────────────────
// DEPENDENCIES
// ──────────────────────────────────────────────────────
import fs from 'fs';
import { ticketCounts, getCountColour, agentData, sortAgents } from '../util/dashboardUtil.js';

// Load static region map configuration
const maps = JSON.parse(fs.readFileSync(new URL('../maps.json', import.meta.url)));

// ──────────────────────────────────────────────────────
// ROUTE REGISTRATION
// ──────────────────────────────────────────────────────
export function registerDashboardRoutes(app) {

	app.use((req, res, next) => {
		const val = req.cookies.darkMode
		res.locals.darkMode = val == null
			? null
			: val === 'true'
		next()
	})

	// ──────────────────────────────────────────────────────
	// GET / - Main dashboard
	// ──────────────────────────────────────────────────────
	app.get('/', (req, res) => {
		const sorted = sortAgents(agentData.ticketCounts);
		res.render('home', {
			ticketCounts,
			getCountColour,
			maps,
			sortedAgents: sorted,
			agentShift: agentData.percentageOfShift,
			superuser: global.superuser,
			away: agentData.away,
			awayPast: agentData.awayPast,
			views: agentData.viewID
		});
	});

	// ──────────────────────────────────────────────────────
	// GET /sick - Sick status toggle page
	// ──────────────────────────────────────────────────────
	app.get('/sick', (req, res) => {
		const agent = req.query.agent;
		res.render('sick', {
			ticketCounts,
			getCountColour,
			maps,
			sortedAgents: {}, // sorting not relevant on this page
			agentShift: agentData.percentageOfShift,
			superuser: global.superuser,
			away: agentData.away,
			awayPast: agentData.awayPast,
			agent
		});
	});

	// ──────────────────────────────────────────────────────
	// GET /leaveadd - Add leave form view
	// ──────────────────────────────────────────────────────
	app.get('/leaveadd', (req, res) => {
		res.render('leaveAdd', {
			ticketCounts,
			getCountColour,
			maps,
			sortedAgents: {}, // no sorting required for this view
			agentShift: agentData.percentageOfShift,
			superuser: global.superuser,
			away: agentData.away,
			awayPast: agentData.awayPast
		});
	});
	// ──────────────────────────────────────────────────────
	// POST /toggle-dark-mode - Toggle dark mode
	// ──────────────────────────────────────────────────────
	app.post('/toggle-dark-mode', (req, res) => {
		res.cookie('darkMode', req.body.darkMode, {
			maxAge: 1000 * 60 * 60 * 24 * 365,
			httpOnly: false
		})
		res.sendStatus(204)
	})
}
