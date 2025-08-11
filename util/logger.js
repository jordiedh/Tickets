// logger.js - Handles logging to file and console with daily rotation

// ──────────────────────────────────────────────────────
// DEPENDENCIES
// ──────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import dotenv from 'dotenv';
dotenv.config();
var debug = process.env.DEBUG || 0;

// ──────────────────────────────────────────────────────
// LOGGER CLASS
// ──────────────────────────────────────────────────────
class Logger {
	constructor(logDir = './logs') {
		this.logDir = logDir;
		this.currentLogFile = this._getLogFileName();

		// Ensure log directory exists
		if (!fs.existsSync(logDir)) {
			fs.mkdirSync(logDir);
		}

		// Open initial log file stream
		this.stream = this._createStream(this.currentLogFile);
	}

	// Log info message
	logInfo(message) {
		this._log(message, 'INFO');
	}

	// Log warning message
	logWarn(message) {
		this._log(message, 'WARN');
	}

	// Log debug message
	logDebug(message) {
		if(debug) this._log(message, 'DEBUG');
	}
	
	// Log error message
	logError(message) {
		this._log(message, 'ERROR');
	}

	// Rotate to a new log file if date has changed
	newDay() {
		const newLogFile = this._getLogFileName();
		if (newLogFile !== this.currentLogFile) {
			this.currentLogFile = newLogFile;
			this.stream = this._createStream(this.currentLogFile);
			this.logInfo('Created new log file.');
		}
	}

	// Internal method: write message to console and log file
	_log(message, type) {
		const timestamp = this._getTimestamp();
		const formatted = `${timestamp} [${type}] ${message}`;

		// Print to console in color
		if (type === 'ERROR') {
			console.log(chalk.red(formatted));
		} else if (type === 'WARN') {
			console.log(chalk.yellow(formatted));
		} else if (type === 'DEBUG') {
			console.log(chalk.blue(formatted));
		} else {
			console.log(chalk.green(formatted));
		}

		// Write to file
		this.stream.write(formatted + '\n', err => {
			if (err) console.error('Failed to write to log file:', err);
		});
	}

	// Generate a timestamp string for log entry
	_getTimestamp() {
		const now = new Date();
		return now.toLocaleString('en-AU', {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		}).replace(',', '');
	}

	// Generate today's log file name (e.g. log-2025-05-14.txt)
	_getLogFileName() {
		const now = new Date();
		const yyyy = now.getFullYear();
		const mm = String(now.getMonth() + 1).padStart(2, '0');
		const dd = String(now.getDate()).padStart(2, '0');
		return path.join(this.logDir, `log-${yyyy}-${mm}-${dd}.txt`);
	}

	// Create write stream for a given log file
	_createStream(filename) {
		return fs.createWriteStream(filename, { flags: 'a' });
	}
}

// ──────────────────────────────────────────────────────
// EXPORT SINGLETON INSTANCE & HELPERS
// ──────────────────────────────────────────────────────
export const logger = new Logger();
export const logInfo = (...args) => logger.logInfo(args.join(' '));
export const logWarn = (...args) => logger.logWarn(args.join(' '));
export const logDebug = (...args) => logger.logDebug(args.join(' '));
export const logError = (...args) => logger.logError(args.join(' '));
export const newDay = () => logger.newDay();