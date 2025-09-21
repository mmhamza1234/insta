#!/bin/bash

# Egyptian Pricing Error Hunter - Deployment Script

echo "🚀 Deploying Egyptian Pricing Error Hunter..."

# Create GitHub repository
echo "📚 Creating GitHub repository..."
gh repo create egyptian-pricing-error-hunter --public --description "Real-time arbitrage detection for massive profit opportunities in Egyptian retail market"

# Initialize git and push
echo "📤 Pushing to GitHub..."
git init
git add .
git commit -m "Initial commit: Egyptian Pricing Error Hunter with real data integration"
git branch -M main
git remote add origin https://github.com/$(gh api user --jq .login)/egyptian-pricing-error-hunter.git
git push -u origin main

echo "✅ Repository deployed successfully!"
echo "🔗 https://github.com/$(gh api user --jq .login)/egyptian-pricing-error-hunter"

echo ""
echo "🏃‍♂️ Quick start:"
echo "   git clone https://github.com/$(gh api user --jq .login)/egyptian-pricing-error-hunter.git"
echo "   cd egyptian-pricing-error-hunter"
echo "   npm install"
echo "   cp .env.example .env"
echo "   npm start"
echo ""
echo "⚡ Ready to hunt for massive pricing errors!"
