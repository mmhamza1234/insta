const logger = require('../utils/logger');
const EventEmitter = require('events');

class ErrorDetector extends EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.priceHistory = new Map(); // Store price history for comparison
    }

    async initialize() {
        logger.info('🔧 Initializing Error Detector...');
        // Initialize price history database connection if needed
        logger.info('✅ Error Detector initialized');
    }

    async detectErrors(products) {
        logger.info(`🔍 Analyzing ${products.length} products for pricing errors...`);

        const errors = [];
        const productGroups = this.groupProductsByName(products);

        for (const [productName, variants] of productGroups) {
            const detectedErrors = this.analyzeProductGroup(productName, variants);
            errors.push(...detectedErrors);
        }

        logger.info(`🚨 Detected ${errors.length} pricing errors`);
        return errors;
    }

    groupProductsByName(products) {
        const groups = new Map();

        for (const product of products) {
            const normalizedName = this.normalizeProductName(product.name);

            if (!groups.has(normalizedName)) {
                groups.set(normalizedName, []);
            }

            groups.get(normalizedName).push(product);
        }

        return groups;
    }

    normalizeProductName(name) {
        // Normalize product names for comparison
        return name
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    analyzeProductGroup(productName, variants) {
        const errors = [];

        if (variants.length < 2) {
            return errors; // Need at least 2 variants to compare
        }

        // Sort by price to find outliers
        variants.sort((a, b) => a.price - b.price);

        const minPrice = variants[0].price;
        const maxPrice = variants[variants.length - 1].price;
        const medianPrice = this.calculateMedian(variants.map(v => v.price));

        // Check for decimal point errors
        for (const variant of variants) {
            const decimalError = this.checkDecimalPointError(variant, variants);
            if (decimalError) {
                errors.push(decimalError);
            }
        }

        // Check for extreme outliers
        for (const variant of variants) {
            const outlierError = this.checkPriceOutlier(variant, variants, medianPrice);
            if (outlierError) {
                errors.push(outlierError);
            }
        }

        return errors;
    }

    checkDecimalPointError(variant, allVariants) {
        // Check if this price looks like a decimal point error
        const price = variant.price;

        for (const other of allVariants) {
            if (other.retailer === variant.retailer) continue;

            // Check if price is exactly 10x or 100x smaller
            const ratio = other.price / price;

            if (ratio >= 9.5 && ratio <= 10.5) {
                // Likely missing one decimal place
                return this.createError(variant, other, 'DECIMAL_POINT_ERROR', 
                    `Price ${price} appears to be missing one zero (should be ${other.price})`);
            }

            if (ratio >= 95 && ratio <= 105) {
                // Likely missing two decimal places
                return this.createError(variant, other, 'DECIMAL_POINT_ERROR', 
                    `Price ${price} appears to be missing two zeros (should be ${other.price})`);
            }
        }

        return null;
    }

    checkPriceOutlier(variant, allVariants, medianPrice) {
        const price = variant.price;
        const deviationFromMedian = Math.abs(price - medianPrice) / medianPrice;

        // If price is more than 50% below median, it might be an error
        if (price < medianPrice && deviationFromMedian >= this.config.profitThreshold / 100) {
            const highestPrice = Math.max(...allVariants.map(v => v.price));
            const potentialProfit = highestPrice - price;
            const profitPercentage = (potentialProfit / price) * 100;

            if (profitPercentage >= this.config.profitThreshold) {
                return this.createError(variant, 
                    allVariants.find(v => v.price === highestPrice), 
                    'PRICE_OUTLIER', 
                    `Price significantly below market average`);
            }
        }

        return null;
    }

    createError(lowPriceVariant, highPriceVariant, errorType, cause) {
        const profit = highPriceVariant.price - lowPriceVariant.price;
        const profitPercentage = (profit / lowPriceVariant.price) * 100;

        // Calculate confidence based on various factors
        const confidence = this.calculateConfidence(lowPriceVariant, highPriceVariant, errorType);

        if (confidence < this.config.confidenceThreshold) {
            return null; // Skip low confidence errors
        }

        const error = {
            product: {
                id: lowPriceVariant.id,
                name: lowPriceVariant.name,
                category: lowPriceVariant.category,
                url: lowPriceVariant.url
            },
            retailer: lowPriceVariant.retailer,
            normalPrice: highPriceVariant.price,
            errorPrice: lowPriceVariant.price,
            profit: profit,
            errorPercentage: profitPercentage,
            errorType: errorType,
            potentialCause: cause,
            confidence: confidence,
            detectedAt: new Date(),
            competitors: {
                retailer: highPriceVariant.retailer,
                price: highPriceVariant.price,
                url: highPriceVariant.url
            }
        };

        // Store in price history
        this.storePriceHistory(error);

        return error;
    }

    calculateMedian(prices) {
        const sorted = prices.slice().sort((a, b) => a - b);
        const middle = Math.floor(sorted.length / 2);

        if (sorted.length % 2 === 0) {
            return (sorted[middle - 1] + sorted[middle]) / 2;
        }

        return sorted[middle];
    }

    calculateConfidence(lowPrice, highPrice, errorType) {
        let confidence = 50; // Base confidence

        // Higher confidence for larger profit margins
        const profitRatio = highPrice.price / lowPrice.price;
        if (profitRatio >= 10) confidence += 40;
        else if (profitRatio >= 5) confidence += 30;
        else if (profitRatio >= 2) confidence += 20;

        // Higher confidence for decimal point errors
        if (errorType === 'DECIMAL_POINT_ERROR') {
            confidence += 30;
        }

        // Higher confidence for well-known retailers
        const trustedRetailers = ['noon', 'amazon_eg'];
        if (trustedRetailers.includes(highPrice.retailer)) {
            confidence += 10;
        }

        // Lower confidence for suspicious retailers
        const suspiciousRetailers = ['unknown', 'new_retailer'];
        if (suspiciousRetailers.includes(lowPrice.retailer)) {
            confidence -= 15;
        }

        return Math.min(99, Math.max(1, confidence));
    }

    storePriceHistory(error) {
        const key = `${error.product.id}_${error.retailer}`;

        if (!this.priceHistory.has(key)) {
            this.priceHistory.set(key, []);
        }

        this.priceHistory.get(key).push({
            price: error.errorPrice,
            timestamp: error.detectedAt,
            error: true
        });

        // Keep only last 100 entries per product
        const history = this.priceHistory.get(key);
        if (history.length > 100) {
            history.splice(0, history.length - 100);
        }
    }
}

module.exports = ErrorDetector;