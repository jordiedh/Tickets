// sqlUtil.js - Utility functions for SQLite database operations

// ──────────────────────────────────────────────────────
// DATABASE SETUP
// ──────────────────────────────────────────────────────

import sqlite3 from 'sqlite3';
// Import logging utilities
import { logError, logInfo } from "./logger.js";

export let db = new sqlite3.Database('./agentInfo.db', sqlite3.OPEN_READWRITE, (err) => {
	if (err) return logError(err);
	logInfo('Connected to the database.');
});

// ──────────────────────────────────────────────────────
// DATABASE FUNCTIONS
// ──────────────────────────────────────────────────────

export function dbAll(sql, params = []) {
	return new Promise((resolve, reject) => {
		db.all(sql, params, (err, rows) => {
			if (err) reject(err);
			else resolve(rows);
		});
	});
}

export function dbRun(sql, params = []) {
	return new Promise((resolve, reject) => {
		db.run(sql, params, function (err) {
			if (err) reject(err);
			else resolve(this);
		});
	});
}