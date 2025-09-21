const logger = require('../utils/logger');
const NoonRetailer = require('../retailers/NoonRetailer');
const JumiaRetailer = require('../retailers/JumiaRetailer');
const BtechRetailer = require('../retailers/BtechRetailer');
const InstashopRetailer = require('../retailers/InstashopRetailer');
const AmazonEgyptRetailer = require('../retailers/AmazonEgyptRetailer');

class RetailerManager {
    constructor(config) {
        this.config = config;
        this.retailers = new Map();
    }

    async initialize() {
        logger.info('🔧 Initializing Retailer Manager...');

        // Initialize all configured retailers
        const retailerClasses = {
            noon: NoonRetailer,
            jumia: JumiaRetailer,
            btech: BtechRetailer,
            instashop: InstashopRetailer,
            amazon_eg: AmazonEgyptRetailer
        };

        for (const retailerId of this.config.retailers) {
            if (retailerClasses[retailerId]) {
                const RetailerClass = retailerClasses[retailerId];
                const retailerConfig = this.config.retailers_config[retailerId];

                try {
                    const retailer = new RetailerClass(retailerConfig);
                    await retailer.initialize();
                    this.retailers.set(retailerId, retailer);

                    logger.info(`✅ Initialized ${retailerId} retailer`);
                } catch (error) {
                    logger.error(`❌ Failed to initialize ${retailerId}:`, error.message);
                }
            } else {
                logger.warn(`⚠️ Unknown retailer: ${retailerId}`);
            }
        }

        logger.info(`🏪 Retailer Manager initialized with ${this.retailers.size} retailers`);
    }

    getRetailer(retailerId) {
        return this.retailers.get(retailerId);
    }

    getActiveRetailers() {
        return Array.from(this.retailers.keys());
    }

    async close() {
        for (const [retailerId, retailer] of this.retailers) {
            try {
                await retailer.close();
                logger.info(`✅ Closed ${retailerId} retailer`);
            } catch (error) {
                logger.error(`❌ Error closing ${retailerId}:`, error.message);
            }
        }

        this.retailers.clear();
    }
}

module.exports = RetailerManager;