// app.js - Main entry point for the application

// ──────────────────────────────────────────────────────
// DEPENDENCIES
// ──────────────────────────────────────────────────────
import express from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import bodyParser from 'body-parser';
import { logInfo, logError } from './util/logger.js';

// Modular route handlers
import { registerDashboardRoutes } from './routes/dashboard.js';
import { registerStatusRoutes } from './routes/status.js';
import { registerFallbackRoute } from './routes/fallback.js';
import { runDataRefreshCycle, sortAgents } from './util/dashboardUtil.js';

// ──────────────────────────────────────────────────────
// EXPRESS INITIALIZATION
// ──────────────────────────────────────────────────────
const app = express();
const port = 4222;
const __filename = fileURLToPath(import.meta.url);
app.set('view engine', 'ejs');
app.use(express.static(path.dirname(__filename) + '/public'));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(session({
  secret:   'TungTungTungTungSahurAndBabyTungTungTungTungSahurs',
  resave:   false,
  saveUninitialized: true,
  cookie:   { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(cookieParser());

// ──────────────────────────────────────────────────────
// ROUTE REGISTRATION
// ──────────────────────────────────────────────────────
registerDashboardRoutes(app);
registerStatusRoutes(app);
registerFallbackRoute(app);

// ──────────────────────────────────────────────────────
// START SERVER
// ──────────────────────────────────────────────────────
global.superuser = 'N/A';
app.listen(port, async () => {
	logInfo(`Server started on port ${port}.`);

	// Initial refresh on startup
	await runDataRefreshCycle(sortAgents);

	// Set 181 second refresh interval
	setInterval(() => runDataRefreshCycle(sortAgents), 181000);
});