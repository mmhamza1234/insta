const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../utils/logger');
const BaseRetailer = require('./BaseRetailer');

class NoonRetailer extends BaseRetailer {
    constructor(config) {
        super('noon', config);
        this.baseUrl = 'https://www.noon.com/egypt-en';
    }

    async scanProducts() {
        logger.info('🔍 Scanning Noon Egypt...');

        const products = [];

        try {
            // Scan different categories
            const categories = ['mobiles', 'laptops', 'tablets', 'electronics'];

            for (const category of categories) {
                const categoryProducts = await this.scanCategory(category);
                products.push(...categoryProducts);

                // Rate limiting
                await this.sleep(this.config.rateLimitMs || 2000);
            }

            logger.info(`✅ Noon: Found ${products.length} products`);
            return products;

        } catch (error) {
            logger.error('❌ Noon scanning error:', error.message);
            return [];
        }
    }

    async scanCategory(category) {
        const url = `${this.baseUrl}/${category}/`;
        logger.info(`📱 Scanning Noon ${category}...`);

        try {
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                },
                timeout: 10000
            });

            const $ = cheerio.load(response.data);
            const products = [];

            // Parse product listings
            $('[data-qa="product-name"]').each((index, element) => {
                try {
                    const $product = $(element).closest('[data-qa="product-box"]');

                    const name = $(element).text().trim();
                    const priceText = $product.find('[data-qa="product-price"]').text().trim();
                    const price = this.parsePrice(priceText);
                    const url = $product.find('a').attr('href');

                    if (name && price > 0) {
                        products.push({
                            id: `noon_${this.generateId(name)}`,
                            name: name,
                            price: price,
                            retailer: 'noon',
                            category: category,
                            url: url ? `${this.baseUrl}${url}` : null,
                            scannedAt: new Date()
                        });
                    }
                } catch (error) {
                    logger.warn('⚠️ Error parsing Noon product:', error.message);
                }
            });

            return products;

        } catch (error) {
            logger.error(`❌ Error scanning Noon ${category}:`, error.message);
            return [];
        }
    }

    parsePrice(priceText) {
        if (!priceText) return 0;

        // Extract number from text like "EGP 5,799 - 6,999" or "EGP 3,711"
        const matches = priceText.match(/([0-9,]+)/);
        if (matches) {
            return parseInt(matches[1].replace(/,/g, ''));
        }

        return 0;
    }

    async purchaseProduct(product, quantity = 1) {
        // WARNING: This is a placeholder for actual purchase logic
        logger.warn('🚨 PURCHASE ATTEMPT:', product.name);
        logger.warn('🚨 This is a simulation - no real purchase made!');

        return {
            success: false,
            error: 'Purchase simulation only - implement real purchase logic carefully'
        };
    }
}

module.exports = NoonRetailer;