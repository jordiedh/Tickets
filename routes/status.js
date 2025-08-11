// status.js - Routes for sick, leave, and lunch tracking

// ──────────────────────────────────────────────────────
// DEPENDENCIES
// ──────────────────────────────────────────────────────
import fs from 'fs';
import * as timeUtil from '../util/timeUtil.js';
import { dbAll, dbRun } from '../util/sqlUtil.js';
import { logDebug, logError, logInfo, logWarn } from '../util/logger.js';
import { getQueryDefaults, agentData, refreshAgentCounts, refreshAnnualList, refreshSick, sortAgents, annual, ticketCounts, getCountColour } from '../util/dashboardUtil.js';

// Load static agent mappings
const maps = JSON.parse(fs.readFileSync(new URL('../maps.json', import.meta.url)));

// ──────────────────────────────────────────────────────
// ROUTE REGISTRATION
// ──────────────────────────────────────────────────────
export function registerStatusRoutes(app) {

	// ──────────────────────────────────────────────────────
	// GET /leavelist - Render leave list with filters
	// ──────────────────────────────────────────────────────
	app.get('/leavelist', (req, res) => {
		const queryDefault = getQueryDefaults(req);
		res.render('leaveList', {
			ticketCounts,
			getCountColour,
			maps,
			sortedAgents: {}, // This is rendered dynamically
			agentShift: agentData.percentageOfShift,
			superuser: global.superuser,
			away: agentData.away,
			awayPast: agentData.awayPast,
			annual,
			timeUtil,
			queryDefault
		});
	});

	// ──────────────────────────────────────────────────────
	// GET /remove - Delete a leave entry by ID
	// ──────────────────────────────────────────────────────
	app.get('/remove', async (req, res) => {
		const id = req.query.id;
		const queryDefault = getQueryDefaults(req);
		const redirectURL = `/leavelist?past=${queryDefault.past}&current=${queryDefault.current}&future=${queryDefault.future}&agent=${queryDefault.agent}`;

		if (!id) return res.redirect(redirectURL);

		try {
			const result = await dbRun('DELETE FROM annual WHERE annualId = ?', [id]);
			logInfo(`Row(s) deleted: ${result.changes}`);
			await refreshAnnualList();
			return res.redirect(redirectURL);
		} catch (err) {
			logError(err);
			return res.status(500).send("Failed to delete leave entry.");
		}
	});

	// ──────────────────────────────────────────────────────
	// POST /leaveadd - Insert one or more leave entries
	// ──────────────────────────────────────────────────────
	app.post('/leaveadd', async (req, res) => {
		const data = req.body;
		const count = Array.isArray(data.agents) ? data.agents.length : 1;

		for (let i = 0; i < count; i++) {
			const agent = count === 1 ? data.agents : data.agents[i];
			const start = count === 1 ? data.leave_field : data.leave_field[i];
			const end = count === 1 ? data.leave_field2 : data.leave_field2[i];

			const startEpoch = timeUtil.toEpoch(`${start.split("-").reverse().join("/")}`);
			const endEpoch = timeUtil.toEpochPlusOneDay(`${end.split("-").reverse().join("/")}`);

			try {
				const result = await dbRun(
					'INSERT INTO annual (agent, startDate, endDate) VALUES (?, ?, ?)',
					[agent, startEpoch, endEpoch]
				);
				logInfo(`Row(s) inserted: ${result.changes}`);
			} catch (err) {
				logError(err);
				return res.status(500).send("Failed to add leave.");
			}
		}

		try {
			await refreshAgentCounts();
			await refreshAnnualList();
			await sortAgents(ticketCounts);
		} catch (err) {
			logError("Post-insert refresh failed.");
		}

		res.redirect('/leavelist');
	});

	// ──────────────────────────────────────────────────────
	// POST /sick - Update sick status for a given agent
	// ──────────────────────────────────────────────────────
	app.post('/sick', async (req, res) => {
		const { agent, sick } = req.body;
		const isSick = sick != null ? 1 : 0;

		try {
			const result = await dbRun('UPDATE sick SET sick = ? WHERE agent = ?', [isSick, agent]);
			logInfo(`Row(s) updated: ${result.changes}`);
			await refreshAgentCounts();
			await sortAgents(ticketCounts);
		} catch (err) {
			logError(err);
			return res.status(500).send("Failed to update sick status.");
		}

		res.status(204).send();
	});

	// ──────────────────────────────────────────────────────
	// POST / - Log lunch start or end for an agent
	// ──────────────────────────────────────────────────────
	app.post('/', async (req, res) => {
		const { agent } = req.body;
		const today = timeUtil.getDate();

		try {
			const rows = await dbAll(
				`SELECT * FROM lunch WHERE date = ? AND timeEnd = 0 AND agent = ?`,
				[today, agent]
			);

			if (rows.length > 0) {
				const result = await dbRun(
					`UPDATE lunch SET timeEnd = ? WHERE lunchId = ?`,
					[Date.now(), rows[0].lunchId]
				);
				logInfo(`Lunch ended for ${agent}, time taken: ${Date.now() - rows[0].timeStart} ${today} ${Date.now()}`);
				logDebug(`Row(s) updated: ${result.changes}`);
				logDebug(`Lunch ID: ${rows[0].lunchId}`);
			} else {
				const result = await dbRun(
					`INSERT INTO lunch (agent, date, timeStart, timeEnd) VALUES (?, ?, ?, ?)`,
					[agent, today, Date.now(), 0]
				);
				logInfo(`Lunch started for ${agent} ${today} ${Date.now()}`);
				logDebug(`Row(s) inserted: ${result.changes}`);
			}
		} catch (err) {
			logError(err);
			return res.status(500).send("Failed to update lunch record.");
		}

		try {
			await refreshSick();
		} catch (err) {
			logError("Failed to refresh sick status after lunch post.");
		}

		setTimeout(() => res.redirect('back'), 1000);
	});
}
