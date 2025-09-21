const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const PricingErrorHunter = require('../core/PricingErrorHunter');
const config = require('../config/config');
const logger = require('../utils/logger');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

let hunter = null;

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Basic authentication middleware
app.use((req, res, next) => {
    if (req.path === '/login' || req.path.startsWith('/api/auth')) {
        return next();
    }

    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Basic ')) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    const credentials = Buffer.from(auth.split(' ')[1], 'base64').toString().split(':');
    const [username, password] = credentials;

    if (username !== config.dashboard.auth.username || 
        password !== config.dashboard.auth.password) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    next();
});

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    if (username === config.dashboard.auth.username && 
        password === config.dashboard.auth.password) {
        res.json({ success: true, token: 'dashboard-token' });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

app.get('/api/opportunities', (req, res) => {
    if (!hunter) {
        return res.json([]);
    }

    const opportunities = hunter.getActiveOpportunities();
    res.json(opportunities);
});

app.get('/api/stats', (req, res) => {
    if (!hunter) {
        return res.json({
            totalOpportunities: 0,
            criticalErrors: 0,
            massiveOpportunities: 0,
            totalProfitPotential: 0,
            averageProfitMargin: 0
        });
    }

    const stats = hunter.getStats();
    res.json(stats);
});

app.post('/api/scan', async (req, res) => {
    if (!hunter) {
        return res.status(500).json({ error: 'Hunter not initialized' });
    }

    try {
        await hunter.performScan();
        res.json({ success: true, message: 'Scan completed' });
    } catch (error) {
        logger.error('Manual scan error:', error);
        res.status(500).json({ error: 'Scan failed' });
    }
});

// WebSocket connections
io.on('connection', (socket) => {
    logger.info('📱 Dashboard client connected');

    socket.on('disconnect', () => {
        logger.info('📱 Dashboard client disconnected');
    });

    // Send current stats on connection
    if (hunter) {
        socket.emit('stats', hunter.getStats());
        socket.emit('opportunities', hunter.getActiveOpportunities());
    }
});

// Initialize hunter and start server
async function startServer() {
    try {
        logger.info('🚀 Starting dashboard server...');

        // Initialize hunter
        hunter = new PricingErrorHunter(config);
        await hunter.initialize();

        // Set up hunter event handlers for real-time updates
        hunter.on('massiveOpportunity', (opportunity) => {
            io.emit('newOpportunity', opportunity);
            io.emit('stats', hunter.getStats());
        });

        hunter.on('criticalError', (error) => {
            io.emit('criticalAlert', error);
            io.emit('stats', hunter.getStats());
        });

        // Start hunting
        await hunter.startHunting();

        // Start server
        const port = process.env.DASHBOARD_PORT || 3001;
        server.listen(port, () => {
            logger.info(`📊 Dashboard server running on http://localhost:${port}`);
            logger.info(`👤 Login: ${config.dashboard.auth.username} / ${config.dashboard.auth.password}`);
        });

    } catch (error) {
        logger.error('❌ Failed to start dashboard server:', error);
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGINT', async () => {
    logger.info('⚡ Shutting down dashboard server...');

    if (hunter) {
        await hunter.stop();
    }

    server.close(() => {
        logger.info('✅ Dashboard server stopped');
        process.exit(0);
    });
});

// Start the server
startServer();