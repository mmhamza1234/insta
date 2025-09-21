const EventEmitter = require('events');
const cron = require('node-cron');
const logger = require('../utils/logger');
const RetailerManager = require('./RetailerManager');
const ErrorDetector = require('./ErrorDetector');
const NotificationService = require('../services/NotificationService');

class PricingErrorHunter extends EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.retailerManager = new RetailerManager(config);
        this.errorDetector = new ErrorDetector(config);
        this.notificationService = new NotificationService(config);
        this.isHunting = false;
        this.opportunities = new Map();
    }

    async initialize() {
        logger.info('🔧 Initializing Pricing Error Hunter...');

        // Initialize components
        await this.retailerManager.initialize();
        await this.errorDetector.initialize();
        await this.notificationService.initialize();

        // Set up event handlers
        this.setupEventHandlers();

        logger.info('✅ Hunter initialized successfully');
    }

    setupEventHandlers() {
        this.errorDetector.on('massiveOpportunity', (opportunity) => {
            this.handleMassiveOpportunity(opportunity);
        });

        this.errorDetector.on('criticalError', (error) => {
            this.handleCriticalError(error);
        });
    }

    async startHunting() {
        if (this.isHunting) {
            logger.warn('⚠️ Hunter is already active');
            return;
        }

        this.isHunting = true;
        logger.info('🎯 Starting to hunt for pricing errors...');

        // Schedule regular scans
        this.scheduleCron = cron.schedule(this.config.cronSchedule, async () => {
            await this.performScan();
        });

        // Perform initial scan
        await this.performScan();
    }

    async performScan() {
        try {
            logger.info('🔍 Performing pricing error scan...');

            const retailers = this.config.retailers;
            const scanPromises = retailers.map(retailerId => 
                this.scanRetailer(retailerId)
            );

            const results = await Promise.allSettled(scanPromises);

            // Process results
            const opportunities = [];
            results.forEach((result, index) => {
                if (result.status === 'fulfilled' && result.value) {
                    opportunities.push(...result.value);
                } else {
                    logger.error(`❌ Failed to scan ${retailers[index]}:`, result.reason);
                }
            });

            // Detect errors in the collected data
            const errors = await this.errorDetector.detectErrors(opportunities);

            logger.info(`📊 Scan complete: ${opportunities.length} products, ${errors.length} errors found`);

            // Process detected errors
            for (const error of errors) {
                await this.processError(error);
            }

        } catch (error) {
            logger.error('💥 Error during scan:', error);
        }
    }

    async scanRetailer(retailerId) {
        const retailer = this.retailerManager.getRetailer(retailerId);
        if (!retailer) {
            throw new Error(`Retailer ${retailerId} not found`);
        }

        logger.info(`🏪 Scanning ${retailerId}...`);
        return await retailer.scanProducts();
    }

    async processError(error) {
        const errorId = `${error.product.id}_${error.retailer}`;

        if (this.opportunities.has(errorId)) {
            // Update existing opportunity
            const existing = this.opportunities.get(errorId);
            existing.lastSeen = new Date();
            existing.confidence = Math.max(existing.confidence, error.confidence);
        } else {
            // New opportunity
            this.opportunities.set(errorId, {
                ...error,
                id: errorId,
                firstSeen: new Date(),
                lastSeen: new Date(),
                notified: false
            });
        }

        // Classify and handle based on error type
        if (error.errorPercentage >= 200) {
            this.handleCriticalError(error);
        } else if (error.errorPercentage >= 50) {
            this.handleMassiveOpportunity(error);
        }
    }

    async handleCriticalError(error) {
        logger.warn(`🚨 CRITICAL ERROR DETECTED: ${error.product.name}`);
        logger.warn(`💰 Profit: EGP ${error.profit.toLocaleString()} (${error.errorPercentage.toFixed(1)}%)`);
        logger.warn(`⏰ Confidence: ${error.confidence}%`);

        // Send immediate notification
        await this.notificationService.sendCriticalAlert(error);

        // Auto-purchase if enabled and criteria met
        if (this.config.autoPurchase.enabled && this.shouldAutoPurchase(error)) {
            await this.attemptAutoPurchase(error);
        }

        this.emit('criticalError', error);
    }

    async handleMassiveOpportunity(error) {
        logger.info(`🔥 MASSIVE OPPORTUNITY: ${error.product.name}`);
        logger.info(`💰 Profit: EGP ${error.profit.toLocaleString()} (${error.errorPercentage.toFixed(1)}%)`);

        // Send notification
        await this.notificationService.sendOpportunityAlert(error);

        this.emit('massiveOpportunity', error);
    }

    shouldAutoPurchase(error) {
        return (
            error.confidence >= this.config.autoPurchase.minConfidence &&
            error.profit <= this.config.autoPurchase.maxAmount &&
            error.errorPercentage >= this.config.autoPurchase.minProfitPercentage
        );
    }

    async attemptAutoPurchase(error) {
        try {
            logger.info(`🛒 Attempting auto-purchase: ${error.product.name}`);

            const retailer = this.retailerManager.getRetailer(error.retailer);
            const result = await retailer.purchaseProduct(error.product, 1);

            if (result.success) {
                logger.info(`✅ Auto-purchase successful: ${error.product.name}`);
                await this.notificationService.sendPurchaseConfirmation(error, result);
            } else {
                logger.error(`❌ Auto-purchase failed: ${result.error}`);
            }

        } catch (error) {
            logger.error('💥 Auto-purchase error:', error);
        }
    }

    async stop() {
        logger.info('🛑 Stopping Pricing Error Hunter...');

        this.isHunting = false;

        if (this.scheduleCron) {
            this.scheduleCron.destroy();
        }

        await this.retailerManager.close();

        logger.info('✅ Hunter stopped successfully');
    }

    getActiveOpportunities() {
        const active = Array.from(this.opportunities.values())
            .filter(opp => opp.lastSeen > Date.now() - (6 * 60 * 60 * 1000)) // Last 6 hours
            .sort((a, b) => b.errorPercentage - a.errorPercentage);

        return active;
    }

    getStats() {
        const opportunities = this.getActiveOpportunities();
        return {
            totalOpportunities: opportunities.length,
            criticalErrors: opportunities.filter(o => o.errorPercentage >= 200).length,
            massiveOpportunities: opportunities.filter(o => o.errorPercentage >= 50).length,
            totalProfitPotential: opportunities.reduce((sum, o) => sum + o.profit, 0),
            averageProfitMargin: opportunities.reduce((sum, o) => sum + o.errorPercentage, 0) / opportunities.length || 0
        };
    }
}

module.exports = PricingErrorHunter;