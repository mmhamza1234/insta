#!/usr/bin/env node

const { Command } = require('commander');
const PricingErrorHunter = require('./core/PricingErrorHunter');
const config = require('./config/config');
const logger = require('./utils/logger');

const program = new Command();

program
    .name('egyptian-hunter')
    .description('CLI for Egyptian Pricing Error Hunter')
    .version('1.0.0');

program
    .command('hunt')
    .description('Start hunting for pricing errors')
    .option('-r, --retailers <retailers>', 'Comma-separated list of retailers', 'noon,jumia,btech')
    .option('-t, --threshold <threshold>', 'Profit threshold percentage', '50')
    .action(async (options) => {
        const huntConfig = {
            ...config,
            retailers: options.retailers.split(','),
            profitThreshold: parseFloat(options.threshold)
        };

        const hunter = new PricingErrorHunter(huntConfig);

        try {
            await hunter.initialize();
            await hunter.startHunting();

            // Keep running
            process.on('SIGINT', async () => {
                console.log('\nStopping hunter...');
                await hunter.stop();
                process.exit(0);
            });

        } catch (error) {
            logger.error('Failed to start hunting:', error);
            process.exit(1);
        }
    });

program
    .command('scan')
    .description('Perform a single scan')
    .option('-r, --retailer <retailer>', 'Specific retailer to scan')
    .action(async (options) => {
        const hunter = new PricingErrorHunter(config);

        try {
            await hunter.initialize();

            if (options.retailer) {
                console.log(`Scanning ${options.retailer}...`);
                const results = await hunter.scanRetailer(options.retailer);
                console.log(`Found ${results.length} products`);
            } else {
                await hunter.performScan();
            }

            await hunter.stop();

        } catch (error) {
            logger.error('Scan failed:', error);
            process.exit(1);
        }
    });

program
    .command('status')
    .description('Show current hunting status')
    .action(async () => {
        const hunter = new PricingErrorHunter(config);

        try {
            await hunter.initialize();
            const stats = hunter.getStats();
            const opportunities = hunter.getActiveOpportunities();

            console.log('\n🎯 Egyptian Pricing Error Hunter Status');
            console.log('==========================================');
            console.log(`Active Opportunities: ${stats.totalOpportunities}`);
            console.log(`Critical Errors: ${stats.criticalErrors}`);
            console.log(`Massive Opportunities: ${stats.massiveOpportunities}`);
            console.log(`Total Profit Potential: EGP ${stats.totalProfitPotential.toLocaleString()}`);
            console.log(`Average Profit Margin: ${stats.averageProfitMargin.toFixed(1)}%`);

            if (opportunities.length > 0) {
                console.log('\n🔥 Top Opportunities:');
                opportunities.slice(0, 5).forEach((opp, index) => {
                    console.log(`${index + 1}. ${opp.product.name}`);
                    console.log(`   💰 Profit: EGP ${opp.profit.toLocaleString()} (${opp.errorPercentage.toFixed(1)}%)`);
                    console.log(`   🏪 ${opp.retailer} | 📊 ${opp.confidence}% confidence`);
                });
            }

            await hunter.stop();

        } catch (error) {
            logger.error('Status check failed:', error);
            process.exit(1);
        }
    });

program.parse();