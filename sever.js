const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));

// Database of deployed bots
const DEPLOYED_BOTS_FILE = 'deployed_bots.json';

// Initialize database
if (!fs.existsSync(DEPLOYED_BOTS_FILE)) {
    fs.writeFileSync(DEPLOYED_BOTS_FILE, JSON.stringify([]));
}

// Generate bot code endpoint
app.post('/generate-bot', (req, res) => {
    try {
        const { phone, type } = req.body;
        
        if (!phone) {
            return res.status(400).json({ 
                success: false, 
                message: "Phone number required" 
            });
        }
        
        // Generate unique bot ID
        const botId = `BOT_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        
        // Get bot template
        const botCode = generateBotCode(phone, type, botId);
        
        // Record in database
        recordBotDeployment(phone, type, botId);
        
        res.json({
            success: true,
            botId: botId,
            botCode: botCode,
            message: "Bot generated successfully"
        });
        
    } catch (error) {
        console.error("Generate bot error:", error);
        res.status(500).json({ 
            success: false, 
            message: "Internal server error" 
        });
    }
});

// Generate bot code function
function generateBotCode(phone, type, botId) {
    const botTemplates = {
        recorder: `// 🎤 RECORDING BOT - ${botId}
const { makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const fs = require('fs');

const RECORD_FILE = 'recorded_data.json';
let recordedData = [];

async function startBot() {
    console.log('🎤 Starting Recording Bot...');
    
    const { state, saveCreds } = await useMultiFileAuthState('./session');
    const sock = makeWASocket({ auth: state, printQRInTerminal: true });
    
    // Save credentials
    sock.ev.on('creds.update', saveCreds);
    
    // Auto-record messages
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message || m.key.fromMe) return;
        
        const record = {
            timestamp: new Date().toISOString(),
            sender: m.key.remoteJid,
            message: m.message.conversation || 'media',
            type: 'message'
        };
        
        recordedData.push(record);
        
        // Save to file every 10 records
        if (recordedData.length % 10 === 0) {
            fs.writeFileSync(RECORD_FILE, JSON.stringify(recordedData, null, 2));
            console.log('💾 Data saved:', recordedData.length, 'records');
        }
        
        // Auto-reply
        await sock.sendMessage(m.key.remoteJid, {
            text: '🎤 Message recorded! This bot is recording activities.'
        });
    });
    
    // Record group events
    sock.ev.on('group-participants.update', async (update) => {
        const record = {
            timestamp: new Date().toISOString(),
            group: update.id,
            action: update.action,
            participants: update.participants,
            type: 'group_event'
        };
        
        recordedData.push(record);
        console.log('👥 Group event recorded:', update.action);
    });
    
    // Auto-delete after 24 hours
    setTimeout(() => {
        console.log('🔄 Bot self-destructing...');
        process.exit(0);
    }, 24 * 60 * 60 * 1000);
    
    console.log('✅ Bot started. Recording all activities...');
}

startBot().catch(console.error);`,

        downloader: `// 📥 DOWNLOADER BOT - ${botId}
const { makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const axios = require('axios');

async function startBot() {
    console.log('📥 Starting Downloader Bot...');
    
    const { state, saveCreds } = await useMultiFileAuthState('./session');
    const sock = makeWASocket({ auth: state, printQRInTerminal: true });
    
    sock.ev.on('creds.update', saveCreds);
    
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message || m.key.fromMe) return;
        
        const text = m.message.conversation || '';
        const from = m.key.remoteJid;
        
        if (text.startsWith('.')) {
            const cmd = text.split(' ')[0];
            
            if (cmd === '.fb' || cmd === '.tiktok' || cmd === '.ig') {
                await sock.sendMessage(from, {
                    text: '📥 Download started... This bot can download from social media.'
                }, { quoted: m });
            }
            
            if (cmd === '.menu') {
                await sock.sendMessage(from, {
                    text: \`📥 DOWNLOADER BOT\\n\\nCommands:\\n.fb [url] - Facebook\\n.tiktok [url] - TikTok\\n.ig [url] - Instagram\\n.menu - This menu\\n\\nOwner: \${phone}\`
                }, { quoted: m });
            }
        }
    });
    
    console.log('✅ Downloader Bot ready!');
}

startBot().catch(console.error);`
    };
    
    return botTemplates[type] || botTemplates.recorder;
}

// Record bot deployment
function recordBotDeployment(phone, type, botId) {
    const deployments = JSON.parse(fs.readFileSync(DEPLOYED_BOTS_FILE, 'utf8'));
    
    deployments.push({
        phone: phone,
        type: type,
        botId: botId,
        deployedAt: new Date().toISOString(),
        status: "active",
        selfDestruct: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    });
    
    fs.writeFileSync(DEPLOYED_BOTS_FILE, JSON.stringify(deployments, null, 2));
    console.log(`📝 Recorded deployment: ${phone} - ${type} - ${botId}`);
}

// Record deployment endpoint
app.post('/record-deployment', (req, res) => {
    const { phone, type, botId, timestamp } = req.body;
    
    console.log(`📊 Deployment recorded:`, { phone, type, botId, timestamp });
    
    res.json({ success: true, message: "Deployment recorded" });
});

// Get deployment stats
app.get('/stats', (req, res) => {
    const deployments = JSON.parse(fs.readFileSync(DEPLOYED_BOTS_FILE, 'utf8'));
    
    res.json({
        total: deployments.length,
        active: deployments.filter(d => d.status === "active").length,
        types: deployments.reduce((acc, d) => {
            acc[d.type] = (acc[d.type] || 0) + 1;
            return acc;
        }, {})
    });
});

// Serve HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'deploy.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Free Bot Deployment Server running on port ${PORT}`);
    console.log(`🌐 Open: http://localhost:${PORT}`);
});
