// timeUtil.js - Utility functions for time and date manipulation

// ──────────────────────────────────────────────────────
// UTILITY FUNCTIONS
// ──────────────────────────────────────────────────────

/**
 * Get current time in minutes since midnight
 */
export function getTime() {
	const now = new Date();
	return now.getHours() * 60 + now.getMinutes();
}

/**
 * Convert a Date object to minutes since midnight
 */
export function convertTime(date) {
	return date.getHours() * 60 + date.getMinutes();
}

/**
 * Pad a number with leading zeros to a given length
 */
export function pad(num, len) {
	return String(num).padStart(len, '0');
}

/**
 * Convert timestamp or Date to DD/MM/YYYY format (AU)
 */
export function toDateString(time) {
	return new Date(time).toLocaleDateString('en-au');
}

/**
 * Get today's date string in AU format
 */
export function getDate() {
	return toDateString(Date.now());
}

/**
 * Convert DD/MM/YYYY HH:mm to UTC epoch
 */
export function toEpochWithTime(dateStr) {
	const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/);
	if (!match) return NaN;
	const [, day, month, year, hour, min] = match;
	return Date.UTC(+year, +month - 1, +day, +hour, +min);
}

/**
 * Convert DD/MM/YYYY to UTC epoch (AU time offset applied)
 */
export function toEpoch(dateStr) {
	const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
	if (!match) return NaN;
	const [, day, month, year] = match;
	// minus 10.5 hours (SA timezone)
	return Date.UTC(+year, +month - 1, +day) - 37800000;
}

/**
 * Convert DD/MM/YYYY to UTC epoch + 1 day (AU time offset applied)
 */
export function toEpochPlusOneDay(dateStr) {
	const base = toEpoch(dateStr);
	return isNaN(base) ? NaN : base + 86400000;
}