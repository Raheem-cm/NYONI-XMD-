#!/bin/bash
echo "🚀 Setting up Free Bot Deployment System..."

# Create directory
mkdir free-bot-deploy
cd free-bot-deploy

# Create files
cat > package.json << 'EOF'
{
  "name": "free-bot-deploy",
  "version": "1.0.0",
  "description": "Free WhatsApp Bot Deployment System",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2"
  }
}
EOF

cat > server.js << 'EOF'
// Server code from above
EOF

cat > deploy.html << 'EOF'
<!-- HTML code from above -->
EOF

# Install dependencies
npm install

echo "✅ Setup complete!"
echo "👉 Run: npm start"
echo "👉 Open: http://localhost:3000"
