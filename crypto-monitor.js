#!/usr/bin/env node

/**
 * Crypto Price Monitor
 * Real-time price tracking with alerts for Terminator's trading simulation
 * 
 * Usage: node crypto-monitor.js [options]
 *   --interval N   Check every N seconds (default: 60)
 *   --assets BTC,ETH  Comma-separated list (default: bitcoin,ethereum)
 *   --alert-diff N  Alert if price moves more than N% in a check
 */

const COINGECKO_API = 'https://api.coingecko.com/api/v3/simple/price';
const DEFAULT_INTERVAL = 60 * 60; // 1 hour
const DEFAULT_ASSETS = ['bitcoin', 'ethereum'];

const args = process.argv.slice(2);
const options = {
  interval: DEFAULT_INTERVAL,
  assets: DEFAULT_ASSETS,
  alertDiff: 5, // 5% move triggers alert
};

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--interval' && args[i + 1]) {
    options.interval = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i] === '--assets' && args[i + 1]) {
    options.assets = args[i + 1].split(',');
    i++;
  } else if (args[i] === '--alert-diff' && args[i + 1]) {
    options.alertDiff = parseFloat(args[i + 1]);
    i++;
  }
}

let lastPrices = {};

async function getPrices() {
  const url = `${COINGECKO_API}?ids=${options.assets.join(',')}&vs_currencies=usd&include_24hr_change=true`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error fetching prices:`, error.message);
    return null;
  }
}

function formatPrice(asset, priceData) {
  const price = priceData.usd;
  const change = priceData.usd_24h_change;
  const direction = change >= 0 ? '↑' : '↓';
  return `${asset.toUpperCase()}: $${price.toLocaleString()} (${direction}${Math.abs(change).toFixed(2)}% 24h)`;
}

async function checkPrices() {
  const prices = await getPrices();
  if (!prices) return;

  const timestamp = new Date().toISOString();
  console.log(`\n[${timestamp}] Price Check`);
  console.log('-'.repeat(50));

  for (const asset of options.assets) {
    if (prices[asset]) {
      const currentPrice = prices[asset].usd;
      const change = prices[asset].usd_24h_change;
      
      console.log(formatPrice(asset, prices[asset]));

      // Check for significant price movements
      if (lastPrices[asset]) {
        const priceChange = Math.abs((currentPrice - lastPrices[asset]) / lastPrices[asset] * 100);
        if (priceChange >= options.alertDiff) {
          console.log(`⚠️  ALERT: ${asset.toUpperCase()} moved ${priceChange.toFixed(2)}% since last check!`);
        }
      }

      lastPrices[asset] = currentPrice;
    }
  }
}

async function main() {
  console.log('🚀 Crypto Price Monitor Started');
  console.log(`   Assets: ${options.assets.join(', ')}`);
  console.log(`   Interval: ${options.interval}s`);
  console.log(`   Alert threshold: ${options.alertDiff}%`);

  // Initial check
  await checkPrices();

  // Regular interval checks
  setInterval(checkPrices, options.interval * 1000);
}

main().catch(console.error);
