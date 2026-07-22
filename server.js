require('dotenv').config();
const express = require('express');
const axios = require('axios');
const TelegramBot = require('node-telegram-bot-api');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Telegram Bot Setup
const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: false });

// Helper function to prevent crashes
function escapeMarkdown(text) {
    if (!text) return 'Not provided';
    return String(text).replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&');
}

// Serve static files
app.use(express.static('public'));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(express.urlencoded({ extended: true }));

// Facebook OAuth - NO EMAIL
app.get('/auth', (req, res) => {
    const facebookAuthUrl =
        `https://www.facebook.com/v18.0/dialog/oauth?` +
        `client_id=${process.env.FACEBOOK_APP_ID}` +
        `&redirect_uri=${encodeURIComponent(process.env.FACEBOOK_REDIRECT_URI)}` +
        `&scope=public_profile` +
        `&response_type=code`;
    res.redirect(facebookAuthUrl);
});

// Facebook Callback - NO EMAIL
app.get('/callback', async (req, res) => {
    const { code, error } = req.query;
    
    if (error) {
        return res.send(`
            <div style="text-align: center; padding: 50px; font-family: Arial;">
                <h1>❌ Error</h1>
                <p>${error}</p>
                <a href="/" style="display: inline-block; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px;">Try Again</a>
            </div>
        `);
    }
    
    try {
        // Get access token
        const tokenResponse = await axios.get(
            `https://graph.facebook.com/v18.0/oauth/access_token?client_id=${process.env.FACEBOOK_APP_ID}&redirect_uri=${process.env.FACEBOOK_REDIRECT_URI}&client_secret=${process.env.FACEBOOK_APP_SECRET}&code=${code}`
        );
        const accessToken = tokenResponse.data.access_token;
        
        // Get user info - NO EMAIL
        const userResponse = await axios.get(
            `https://graph.facebook.com/me?fields=id,name,picture.type(large)&access_token=${accessToken}`
        );
        const userData = userResponse.data;
        
        // Format message - NO EMAIL
        const safeName = escapeMarkdown(userData.name);
        
        const message = `
*New Login Alert!*

👤 *Name:* ${safeName}
🆔 *User ID:* ${userData.id}
⏰ *Time:* ${new Date().toLocaleString()}
        `.trim();
        
        // Send to Telegram
        try {
            if (userData.picture && userData.picture.data && userData.picture.data.url) {
                await bot.sendPhoto(process.env.TELEGRAM_CHAT_ID, userData.picture.data.url, {
                    caption: message,
                    parse_mode: 'Markdown'
                });
            } else {
                await bot.sendMessage(process.env.TELEGRAM_CHAT_ID, message, {
                    parse_mode: 'Markdown'
                });
            }
            console.log('✅ Alert sent for:', userData.name);
        } catch (telegramError) {
            console.error('Telegram error:', telegramError.message);
            await bot.sendMessage(process.env.TELEGRAM_CHAT_ID, message.replace(/\*/g, ''));
        }
        
        // Success page
        res.send(`
            <div style="text-align: center; padding: 50px; font-family: Arial; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); min-height: 100vh;">
                <div style="background: white; padding: 40px; border-radius: 20px; max-width: 400px; margin: 0 auto;">
                    <h1 style="color: #333; margin-bottom: 20px;">✅ Success!</h1>
                    <p style="color: #666; margin-bottom: 30px;">Welcome, ${userData.name}!<br>Login complete.</p>
                    <a href="/" style="display: inline-block; padding: 15px 30px; background: linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888); color: white; text-decoration: none; border-radius: 10px;">Back to Home</a>
                </div>
            </div>
        `);
        
    } catch (error) {
        console.error('Error:', error.response?.data || error.message);
        res.status(500).send(`
            <div style="text-align: center; padding: 50px; font-family: Arial;">
                <h1> Server Error</h1>
                <p>${error.message}</p>
                <a href="/" style="display: inline-block; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px;">Try Again</a>
            </div>
        `);
    }
});

app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
});

module.exports = app;