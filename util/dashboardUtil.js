// dashboardUtil.js - Utility functions for dashboard state, validation, and refresh cycles

// ──────────────────────────────────────────────────────
// DEPENDENCIES
// ──────────────────────────────────────────────────────
import fs from 'fs';
import fsPromises from 'fs/promises';
import { logInfo, logError, logWarn, logDebug, newDay as rotateLog } from './logger.js';
import * as timeUtil from './timeUtil.js';
import { dbRun, dbAll } from './sqlUtil.js';
import fetch from 'node-fetch';
import { Headers } from 'node-fetch';
// Load agent configuration
const maps = JSON.parse(fs.readFileSync(new URL('../maps.json', import.meta.url)));
// Constants representing agent statuses
const STATUS_SICK = -1;
const STATUS_ANNUAL = -2;
// Load environment variables
import dotenv from 'dotenv';
dotenv.config();
const superuserLocation = process.env.SUPERUSER_LOCATION;

if (!superuserLocation) {
	throw new Error("Missing SUPERUSER_LOCATION in environment variables.");
}

// Cached agent-related data
export let agentData = {
    away: {},              // Agent's current away state
    awayPast: {},          // Total time agent has been away (e.g., lunch duration)
    ticketCounts: {},      // Ticket counts per agent
    percentageOfShift: {}, // Percent of shift passed for each agent
    startTime: {},         // Start time (in minutes since midnight)
    endTime: {},           // End time (in minutes since midnight)
    viewID: {}             // Zendesk view ID per agent
};

export var annual = []; // Cached annual leave list

// ──────────────────────────────────────────────────────
// CONFIGURATION & SETUP
// ──────────────────────────────────────────────────────
const username = process.env.ZENDESK_USER;
const password = process.env.ZENDESK_PASS;
const zendeskURL = process.env.ZENDESK_URL;
const noAPI =  process.env.NO_API == 0 ? false : true;

if (!username || !password || !zendeskURL) {
	throw new Error("Missing ZENDESK_USER, ZENDESK_PASS, or ZENDESK_URL in environment variables.");
}

const headers = new Headers();
headers.set('Authorization', 'Basic ' + Buffer.from(username + ":" + password).toString('base64'));
const settings = { method: "get", headers };

export let ticketCounts = {
	new: {
		wa: -1, qld: -1, nsw: -1, "sa/nt": -1, "vic/tas": -1
	},
	open: {
		wa: -1, qld: -1, nsw: -1, "sa/nt": -1, "vic/tas": -1, other: -1, total: -1
	},
	urgent: {
		wa: -1, qld: -1, nsw: -1, "sa/nt": -1, "vic/tas": -1
	},
	solved: {
		wa: -1, qld: -1, nsw: -1, "sa/nt": -1, "vic/tas": -1, other: -1, total: -1
	},
	other: {
		voicemail: -1
	}
};

// ──────────────────────────────────────────────────────
// UTILITY FUNCTIONS
// ──────────────────────────────────────────────────────

// Ensure value is either '0' or '1' string
export function validateZeroOne(input) {
	if (input == 0 || input === '0') return '0';
	if (input == 1 || input === '1') return '1';
	return '0';
}

// Ensure agent exists in the away map
export function validateAgent(input) {
	return agentData.away.hasOwnProperty(input) ? input : 'All';
}

// Extract and normalize query params for leave list
export function getQueryDefaults(req) {
	return {
		past: validateZeroOne(req.query.past ?? '0'),
		current: validateZeroOne(req.query.current ?? '1'),
		future: validateZeroOne(req.query.future ?? '1'),
		agent: validateAgent(req.query.agent ?? 'All')
	};
}

// Initialize agent data at startup
export async function agentInit() {
    for (const agent of maps["people"]) {
        agentData.away[agent.name] = 0;
        agentData.awayPast[agent.name] = 0;

        // Initialize ticket count if missing
        if (agentData.ticketCounts[agent.name] === undefined || typeof agentData.ticketCounts[agent.name] !== 'number') {
            agentData.ticketCounts[agent.name] = -1;
        }

        agentData.percentageOfShift[agent.name] = -1;
        agentData.startTime[agent.name] = timeUtil.convertTime(new Date("2023-01-01 " + agent.startTime));
        agentData.endTime[agent.name] = timeUtil.convertTime(new Date("2023-01-01 " + agent.endTime));
        agentData.viewID[agent.name] = agent.closedView;
    }
}

// Sorts a map by descending value
export function sortMap(map) {
    return new Map([...map.entries()].sort((a, b) => b[1] - a[1]));
}

// Sorts a plain object by descending value and returns new object
export function sortAgents(json) {
    const sortedMap = new Map(Object.entries(json).sort((a, b) => b[1] - a[1]));
    return Object.fromEntries(sortedMap);
}

// Calculate minutes passed since shift began for agent
export function timeSinceStarted(agent) {
    const startTime = agentData.startTime[agent];
    const endTime = agentData.endTime[agent];
    if (startTime == null || endTime == null) return -1;

    let now = timeUtil.getTime();
    if (now > endTime) now = endTime;
    return now - startTime;
}

// Constructs full Zendesk API URL
function buildZendeskUrl(endpoint, queryParams = {}) {
	const url = new URL(`${zendeskURL}/api/v2/${endpoint}`);
	Object.entries(queryParams).forEach(([key, val]) => url.searchParams.set(key, val));
	return url.toString();
}

// Returns last known ticket count for a view if API gives undefined
function fallbackLastKnownCount(viewID) {
	for (const status in ticketCounts) {
		for (const state in ticketCounts[status]) {
			if (maps[status]?.[state] === viewID) {
				return ticketCounts[status][state];
			}
		}
	}
	return 0;
}

// Returns a CSS class based on ticket count severity
export function getCountColour(count) {
	if (count < 16) return "good";
	if (count < 30) return "attention";
	return "bad";
}

// refresh view counts for a specific ticket status (e.g., "new", "open", "solved")
export async function refreshCountsByType(statusKey) {

	if (noAPI) {
		logDebug("No API mode enabled. Returning dummy data.");
		let total = 0;
		for (const state in ticketCounts[statusKey]) {
			if (state === 'total') continue;
			const maxValue = statusKey === "open" && state !== "other" ? 36 : 8;
			const random = Math.floor(Math.random() * maxValue);
			ticketCounts[statusKey][state] = random;
			if (statusKey === "open" || statusKey === "solved") total += random;
		}
		if (statusKey === "open" || statusKey === "solved") ticketCounts[statusKey].total = total;
		return;
	}


	logInfo(`Refreshing "${statusKey}" counts.`);
	const views = [];

	// collect view IDs
	for (const state in ticketCounts[statusKey]) {
		const viewID = maps[statusKey][state];
		if (!views.includes(viewID)) views.push(viewID);
	}

	let mapOfCounts;
	try {
		mapOfCounts = await getManyViewCount(views);
		if (!mapOfCounts || mapOfCounts.size === 0) throw new Error('Zendesk returned no counts.');
	} catch (err) {
		logError(`Failed to refresh "${statusKey}" counts.`);
		logError(err);
		return;
	}

	// apply values only if valid
	for (const state in ticketCounts[statusKey]) {
		const viewID = maps[statusKey][state]?.toString();
		const newVal = mapOfCounts.get(viewID);
		if (newVal !== undefined) {
			ticketCounts[statusKey][state] = newVal;
		} else {
			logInfo(`Preserving cached count for "${statusKey}" → ${state}`);
		}
	}
}

// Get ticket count for a single view ID
/*
export function getViewCount(id, callback) {
	logInfo("Getting individual view count of view ID " + id);
	const url = buildZendeskUrl('views/count.json', { id });

	fetch(url, settings)
		.then(res => res.json())
		.then(json => {
			logInfo(`[Zendesk] View ${id}: ${json.count.value} tickets`);
			return callback(json.count.value);
		})
		.catch(err => {
			logError(`Failed to fetch view count for ID ${id}: ${err.message}`);
		});
}
*/

// Get ticket counts for multiple view IDs
export async function getManyViewCount(ids) {
	const mapOfCounts = new Map();

	// Populate dummy data for noAPI mode, technically this does the state counts too but it won't reach this function, so this is just agent counts
	if(noAPI) {
		logDebug("No API mode enabled. Returning dummy data.");
		for (const id of ids) {
			mapOfCounts.set(id, Math.floor(Math.random() * 18));
		}
		return mapOfCounts;
	}

	const idString = ids.join(',');

	try {
		const url = buildZendeskUrl('views/count_many.json', { ids: idString });
		const res = await fetch(url, settings);

		if (!res.ok) logError(`Zendesk API failed: ${res.status} ${res.statusText}`);

		const json = await res.json();
		for (const view_count of json.view_counts) {
			mapOfCounts.set(view_count.view_id.toString(), view_count.value ?? fallbackLastKnownCount(view_count.view_id));
		}
	} catch (e) {
		logError(e);
	}

	return mapOfCounts; // always returns a Map, even if empty
}


// Calculates tickets/hour efficiency
export function ticketEfficiency(tickets, mins) {
    const hours = mins / 60;
    return tickets / hours;
}

// ──────────────────────────────────────────────────────
// AGENT REFRESH FUNCTIONS
// ──────────────────────────────────────────────────────

// Refresh agent statuses based on DB (lunch, sick, annual)
export async function refreshSick() {
    // Reset current away states
    Object.keys(agentData.ticketCounts).forEach(agent => {
        agentData.away[agent] = 0;
        if (agentData.away[agent] < 0) agentData.ticketCounts[agent] = -1;
    });

    try {
        // Active lunches
        const lunchNow = await dbAll(`SELECT * FROM lunch WHERE date = ? AND timeEnd = 0`, [timeUtil.getDate()]);
        for (const row of lunchNow) {
            logInfo(`${row.agent} is at lunch.`);
            let total = 0;

            // Sum completed lunches for agent
            const lunchPast = await dbAll(`SELECT * FROM lunch WHERE date = ? AND timeEnd > 0`, [timeUtil.getDate()]);
            for (const row1 of lunchPast) {
                if (row.agent === row1.agent) {
                    total += (row1.timeEnd - row1.timeStart);
                }
            }

            agentData.awayPast[row.agent] = total;
            agentData.away[row.agent] = row.timeStart;
        }

        // Mark sick agents
        const sickRows = await dbAll(`SELECT agent FROM sick WHERE sick = 1`);
        for (const row of sickRows) {
            logInfo(`${row.agent} is sick today.`);
            agentData.away[row.agent] = STATUS_SICK;
        }

        // Mark annual leave agents
        const now = Date.now();
        const annualRows = await dbAll(`SELECT * FROM annual WHERE startDate <= ? AND endDate >= ?`, [now, now]);
        for (const row of annualRows) {
            logInfo(`${row.agent} is on annual leave today.`);
            agentData.away[row.agent] = STATUS_ANNUAL;
        }

    } catch (err) {
        logError(err);
    }
}

// Pulls all annual leave rows and stores in memory
export async function refreshAnnualList() {
    try {
        annual = await dbAll('SELECT * FROM annual ORDER BY startDate');
    } catch (err) {
        logError(err);
    }
}

// Refresh per-agent ticket counts from Zendesk API
export async function refreshAgentCounts() {
	logInfo("Refreshing agent ticket counts.");
	await refreshSick();

	// update % of shift
	for (const agent of maps["people"]) {
		agentData.percentageOfShift[agent.name] = timeSinceStarted(agent.name) / 510 * 100;
	}

	const views = maps["people"].map(agent => agent.closedView?.toString());
	let mapOfCounts;

	try {
		mapOfCounts = await getManyViewCount(views);

		if (!mapOfCounts || !(mapOfCounts instanceof Map) || mapOfCounts.size === 0) {
			throw new Error("Zendesk returned no agent view counts.");
		}

		logInfo("Successfully retrieved view counts. Updating agent ticket counts.");

		for (const agent of maps["people"]) {
			const viewID = agent.closedView?.toString();
			const newVal = mapOfCounts.get(viewID);
            logDebug(`Zendesk API returned for ${agent.name} (view ${viewID}): ${newVal}`);

			if (newVal !== undefined && agentData.away[agent.name] >= 0) {
				agentData.ticketCounts[agent.name] = newVal;
			} else if (agentData.away[agent.name] >= 0) {
				logWarn(`Preserving previous ticket count for ${agent.name} — API returned nothing.`);
			}
		}

	} catch (err) {
		logError("Exceeded retries! (agent views)");
		logError(err);

		for (const agent of maps["people"]) {
			if (agentData.away[agent.name] >= 0) {
				if (agentData.ticketCounts[agent.name] === undefined) {
					logWarn(`Agent ${agent.name} had no previous count. Setting to -1.`);
					agentData.ticketCounts[agent.name] = -1;
				} else {
					logWarn(`Preserving cached ticket count for ${agent.name} due to API failure.`);
				}
			}
		}
	}
}

// ──────────────────────────────────────────────────────
// STATE REFRESH ROUTINES
// ──────────────────────────────────────────────────────

// Rotate sick flags and update stored date
export async function runEndOfDay() {
	logInfo('Attempting End of Day.');
	const today = timeUtil.toDateString(Date.now());

	try {
		const stored = await fsPromises.readFile('./date.txt', 'utf8');
		if (!stored) return logError('Error reading date.');
		if (stored === today) return logInfo(`No end-of-day actions required. Still ${today}.`);

		rotateLog();
		logInfo('New day, clearing sick statuses.');
		const result = await dbRun('UPDATE sick SET sick = 0');
		logDebug(`Row(s) updated: ${result.changes}`);

		await fsPromises.writeFile('./date.txt', today);
		logInfo('Updated date file.');
	} catch (err) {
		logError(err);
	}
}

// Perform a full refresh of ticket counts, agent state, and superuser
export async function runDataRefreshCycle(sortAgents) {
	await runEndOfDay();
	await agentInit();

	logInfo('Refreshing counts and agent states.');
	['new', 'open', 'solved', 'urgent', 'other'].forEach(refreshCountsByType);
	refreshAgentCounts();
	refreshAnnualList();

	setTimeout(() => sortAgents(agentData.ticketCounts), 10000);
	await updateSuperuser();
}

// ──────────────────────────────────────────────────────
// SUPERVISOR INFO HANDLING
// ──────────────────────────────────────────────────────

// Load latest superuser assignment from file
async function updateSuperuser() {
	try {
		const data = await fsPromises.readFile(superuserLocation, 'utf8');
		logInfo('Loaded SuperUser file.');
		logInfo(`SuperUser Data: ${data}`);
		global.superuser = data;
	} catch (err) {
		logError('SuperUser file not found.');
	}
}

// Expose latest known superuser string
export function getSuperuser() {
	return global.superuser;
}
