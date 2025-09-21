const logger = require('../utils/logger');
const TelegramBot = require('node-telegram-bot-api');
const nodemailer = require('nodemailer');
const axios = require('axios');

class NotificationService {
    constructor(config) {
        this.config = config.notifications;
        this.telegramBot = null;
        this.emailTransporter = null;
    }

    async initialize() {
        logger.info('🔔 Initializing Notification Service...');

        // Initialize Telegram
        if (this.config.telegram.enabled && this.config.telegram.botToken) {
            try {
                this.telegramBot = new TelegramBot(this.config.telegram.botToken);
                logger.info('✅ Telegram notifications enabled');
            } catch (error) {
                logger.error('❌ Failed to initialize Telegram:', error.message);
            }
        }

        // Initialize Email
        if (this.config.email.enabled && this.config.email.smtp) {
            try {
                this.emailTransporter = nodemailer.createTransporter(this.config.email.smtp);
                await this.emailTransporter.verify();
                logger.info('✅ Email notifications enabled');
            } catch (error) {
                logger.error('❌ Failed to initialize Email:', error.message);
            }
        }

        logger.info('📧 Notification Service initialized');
    }

    async sendCriticalAlert(error) {
        const message = this.formatCriticalMessage(error);

        await Promise.all([
            this.sendTelegram(message, true),
            this.sendEmail('🚨 CRITICAL PRICING ERROR DETECTED', message, true),
            this.sendSlack(message, 'danger')
        ]);
    }

    async sendOpportunityAlert(error) {
        const message = this.formatOpportunityMessage(error);

        await Promise.all([
            this.sendTelegram(message),
            this.sendEmail('💰 Massive Arbitrage Opportunity', message),
            this.sendSlack(message, 'warning')
        ]);
    }

    async sendPurchaseConfirmation(error, purchaseResult) {
        const message = this.formatPurchaseMessage(error, purchaseResult);

        await Promise.all([
            this.sendTelegram(message, true),
            this.sendEmail('✅ Auto-Purchase Executed', message, true)
        ]);
    }

    formatCriticalMessage(error) {
        return `🚨 CRITICAL PRICING ERROR DETECTED!

🏷️ Product: ${error.product.name}
🏪 Retailer: ${error.retailer}
💰 Error Price: EGP ${error.errorPrice.toLocaleString()}
📈 Normal Price: EGP ${error.normalPrice.toLocaleString()}
💵 Profit: EGP ${error.profit.toLocaleString()}
📊 Margin: ${error.errorPercentage.toFixed(1)}%
🎯 Confidence: ${error.confidence}%
🔍 Cause: ${error.potentialCause}

⚡ ACT IMMEDIATELY - This appears to be a decimal point error!

🔗 Link: ${error.product.url || 'N/A'}`;
    }

    formatOpportunityMessage(error) {
        return `🔥 MASSIVE ARBITRAGE OPPORTUNITY

🏷️ Product: ${error.product.name}
🏪 Retailer: ${error.retailer}
💰 Buy Price: EGP ${error.errorPrice.toLocaleString()}
📈 Sell Price: EGP ${error.normalPrice.toLocaleString()}
💵 Profit: EGP ${error.profit.toLocaleString()}
📊 Margin: ${error.errorPercentage.toFixed(1)}%
🎯 Confidence: ${error.confidence}%

🔗 Link: ${error.product.url || 'N/A'}`;
    }

    formatPurchaseMessage(error, result) {
        return `✅ AUTO-PURCHASE EXECUTED

🏷️ Product: ${error.product.name}
🏪 Retailer: ${error.retailer}
💰 Purchase Price: EGP ${error.errorPrice.toLocaleString()}
💵 Expected Profit: EGP ${error.profit.toLocaleString()}
📦 Quantity: ${result.quantity || 1}
🔢 Order ID: ${result.orderId || 'N/A'}

Status: ${result.success ? 'SUCCESS' : 'FAILED'}
${result.error ? `Error: ${result.error}` : ''}`;
    }

    async sendTelegram(message, urgent = false) {
        if (!this.telegramBot || !this.config.telegram.chatId) return;

        try {
            const options = {
                parse_mode: 'HTML',
                disable_notification: !urgent
            };

            await this.telegramBot.sendMessage(
                this.config.telegram.chatId, 
                message.replace(/\n\s+/g, '\n'), 
                options
            );

        } catch (error) {
            logger.error('❌ Telegram send error:', error.message);
        }
    }

    async sendEmail(subject, message, urgent = false) {
        if (!this.emailTransporter || !this.config.email.to) return;

        try {
            const mailOptions = {
                from: this.config.email.smtp.auth.user,
                to: this.config.email.to,
                subject: urgent ? `[URGENT] ${subject}` : subject,
                text: message,
                html: message.replace(/\n/g, '<br>'),
                priority: urgent ? 'high' : 'normal'
            };

            await this.emailTransporter.sendMail(mailOptions);

        } catch (error) {
            logger.error('❌ Email send error:', error.message);
        }
    }

    async sendSlack(message, level = 'info') {
        if (!this.config.slack.enabled || !this.config.slack.webhook) return;

        try {
            const colors = {
                danger: '#FF0000',
                warning: '#FFA500', 
                info: '#36A64F'
            };

            const payload = {
                text: message,
                color: colors[level] || colors.info,
                username: 'Egyptian Pricing Hunter',
                icon_emoji: level === 'danger' ? '🚨' : '🔥'
            };

            await axios.post(this.config.slack.webhook, payload);

        } catch (error) {
            logger.error('❌ Slack send error:', error.message);
        }
    }
}

module.exports = NotificationService;