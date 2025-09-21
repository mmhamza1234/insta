const PricingErrorHunter = require('./core/PricingErrorHunter');
const config = require('./config/config');
const logger = require('./utils/logger');

async function main() {
    try {
        logger.info('🎯 Starting Egyptian Pricing Error Hunter...');

        const hunter = new PricingErrorHunter(config);

        // Start hunting for pricing errors
        await hunter.initialize();
        await hunter.startHunting();

        logger.info('🚀 Hunter is now active and scanning for opportunities!');

        // Graceful shutdown
        process.on('SIGINT', async () => {
            logger.info('⚡ Shutting down hunter...');
            await hunter.stop();
            process.exit(0);
        });

    } catch (error) {
        logger.error('❌ Failed to start hunter:', error);
        process.exit(1);
    }
}

main();