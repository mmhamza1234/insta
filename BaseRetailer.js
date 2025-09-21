const crypto = require('crypto');
const logger = require('../utils/logger');

class BaseRetailer {
    constructor(name, config) {
        this.name = name;
        this.config = config;
    }

    async initialize() {
        logger.info(`🔧 Initializing ${this.name} retailer...`);
        // Override in subclasses for specific initialization
    }

    async scanProducts() {
        throw new Error('scanProducts() must be implemented by subclass');
    }

    async purchaseProduct(product, quantity = 1) {
        throw new Error('purchaseProduct() must be implemented by subclass');
    }

    async close() {
        logger.info(`🔒 Closing ${this.name} retailer...`);
        // Override in subclasses for cleanup
    }

    generateId(text) {
        return crypto.createHash('md5').update(text).digest('hex').substring(0, 8);
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    normalizePrice(priceText) {
        if (!priceText) return 0;

        // Remove currency symbols and extract number
        const cleanPrice = priceText
            .replace(/[^0-9.,]/g, '')
            .replace(/,/g, '');

        const price = parseFloat(cleanPrice);
        return isNaN(price) ? 0 : price;
    }

    extractProductId(url) {
        // Extract product ID from URL
        const matches = url.match(/\/([a-zA-Z0-9-_]+)\/?$/);
        return matches ? matches[1] : null;
    }
}

module.exports = BaseRetailer;