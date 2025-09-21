require('dotenv').config();

module.exports = {
    // Scanning configuration
    retailers: ['noon', 'jumia', 'btech', 'instashop', 'amazon_eg'],
    scanInterval: parseInt(process.env.SCAN_INTERVAL) || 15 * 60 * 1000, // 15 minutes
    cronSchedule: process.env.CRON_SCHEDULE || '*/15 * * * *', // Every 15 minutes

    // Error detection thresholds
    profitThreshold: parseFloat(process.env.PROFIT_THRESHOLD) || 50, // 50%
    confidenceThreshold: parseInt(process.env.ERROR_CONFIDENCE_THRESHOLD) || 85,

    // Auto-purchase settings (USE WITH EXTREME CAUTION)
    autoPurchase: {
        enabled: process.env.AUTO_PURCHASE_ENABLED === 'true',
        maxAmount: parseInt(process.env.MAX_AUTO_PURCHASE_AMOUNT) || 5000, // EGP
        minConfidence: 95,
        minProfitPercentage: 200
    },

    // Retailer API configurations
    retailers_config: {
        noon: {
            apiKey: process.env.NOON_API_KEY,
            baseUrl: 'https://www.noon.com/egypt-en/',
            categories: ['mobiles', 'laptops', 'tablets'],
            rateLimitMs: 2000
        },
        jumia: {
            baseUrl: 'https://www.jumia.com.eg/',
            categories: ['phones', 'computing', 'electronics'],
            rateLimitMs: 3000
        },
        btech: {
            baseUrl: 'https://b-tech.com.eg/',
            categories: ['mobiles', 'laptops', 'accessories'],
            rateLimitMs: 5000
        },
        instashop: {
            baseUrl: 'https://instashop.com/en-eg/',
            searchEndpoint: '/search',
            rateLimitMs: 1000
        },
        amazon_eg: {
            apiKey: process.env.AMAZON_API_KEY,
            baseUrl: 'https://www.amazon.eg/',
            rateLimitMs: 5000
        }
    },

    // Notification services
    notifications: {
        telegram: {
            enabled: process.env.TELEGRAM_ENABLED === 'true',
            botToken: process.env.TELEGRAM_BOT_TOKEN,
            chatId: process.env.TELEGRAM_CHAT_ID
        },
        email: {
            enabled: process.env.EMAIL_ALERTS === 'true',
            smtp: {
                host: process.env.SMTP_HOST,
                port: parseInt(process.env.SMTP_PORT) || 587,
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                }
            },
            to: process.env.EMAIL_TO
        },
        slack: {
            enabled: process.env.SLACK_ENABLED === 'true',
            webhook: process.env.SLACK_WEBHOOK
        }
    },

    // Database
    database: {
        url: process.env.MONGODB_URL || 'mongodb://localhost:27017/pricing-hunter'
    },

    // Dashboard
    dashboard: {
        port: parseInt(process.env.DASHBOARD_PORT) || 3000,
        auth: {
            username: process.env.DASHBOARD_USER || 'admin',
            password: process.env.DASHBOARD_PASS || 'hunter123'
        }
    },

    // Logging
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        file: process.env.LOG_FILE || 'logs/hunter.log'
    }
};