#!/usr/bin/env node

/**
 * Trading Signal Engine
 * Analyzes crypto prices and generates buy/sell signals
 */

const https = require('https');

function get(url) {
  return new Promise((resolve, reject) => {
    const options = {
      headers: {
        'User-Agent': 'Terminator-Trading-Bot/1.0'
      }
    };
    https.get(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function getOHLC(asset, days = 7) {
  // Get historical data for technical analysis
  try {
    // Add delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 1500));
    const url = `https://api.coingecko.com/api/v3/coins/${asset}/ohlc?vs_currency=usd&days=${days}`;
    const data = await get(url);
    return JSON.parse(data);
  } catch (e) {
    console.log(`Error fetching OHLC for ${asset}:`, e.message);
    return null;
  }
}

function calculateRSI(prices, period = 14) {
  if (prices.length < period + 1) return null;
  
  let gains = [];
  let losses = [];
  
  for (let i = 1; i < prices.length; i++) {
    const change = prices[i] - prices[i-1];
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? Math.abs(change) : 0);
  }
  
  let avgGain = gains.slice(-period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(-period).reduce((a, b) => a + b, 0) / period;
  
  if (avgLoss === 0) return 100;
  
  const rs = avgGain / avgLoss;
  const rsi = 100 - (100 / (1 + rs));
  return rsi;
}

function calculateSMA(prices, period) {
  if (prices.length < period) return null;
  const slice = prices.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function generateSignal(price, rsi, sma20, sma50) {
  // Simple signal logic
  const signals = [];
  
  // RSI signals
  if (rsi < 30) {
    signals.push({ type: 'RSI', signal: 'BUY', reason: 'Oversold (RSI ' + rsi.toFixed(1) + ')' });
  } else if (rsi > 70) {
    signals.push({ type: 'RSI', signal: 'SELL', reason: 'Overbought (RSI ' + rsi.toFixed(1) + ')' });
  } else {
    signals.push({ type: 'RSI', signal: 'NEUTRAL', reason: 'RSI ' + rsi.toFixed(1) });
  }
  
  // SMA signals
  if (price > sma20 && sma20 > sma50) {
    signals.push({ type: 'SMA', signal: 'BUY', reason: 'Golden cross (price > SMA20 > SMA50)' });
  } else if (price < sma20 && sma20 < sma50) {
    signals.push({ type: 'SMA', signal: 'SELL', reason: 'Death cross (price < SMA20 < SMA50)' });
  }
  
  // Overall signal
  const buySignals = signals.filter(s => s.signal === 'BUY').length;
  const sellSignals = signals.filter(s => s.signal === 'SELL').length;
  
  let overall = 'HOLD';
  if (buySignals > sellSignals + 1) overall = 'STRONG_BUY';
  else if (buySignals > sellSignals) overall = 'BUY';
  else if (sellSignals > buySignals + 1) overall = 'STRONG_SELL';
  else if (sellSignals > buySignals) overall = 'SELL';
  
  return { signals, overall };
}

async function analyzeAsset(asset, name, priceCache) {
  console.log(`\n📊 Analyzing ${name}...`);
  
  // Use cached price - handle nested structure
  const price = priceCache[asset]?.usd || priceCache[asset];
  
  if (!price) {
    console.log(`Could not fetch price for ${asset}`);
    return null;
  }
  
  console.log(`  Price: $${price.toLocaleString()}`);
  
  // Get historical data
  const ohlc = await getOHLC(asset, 30); // 30 days for SMA50
  
  if (!ohlc || !ohlc.length) {
    console.log(`Could not fetch OHLC for ${asset}`);
    return { asset, name, price, error: 'No OHLC data' };
  }
  
  const closes = ohlc.map(c => c[4]); // Close price is 5th element
  const rsi = calculateRSI(closes);
  const sma20 = calculateSMA(closes, 20);
  const sma50 = calculateSMA(closes, 50);
  
  const { signals, overall } = generateSignal(price, rsi, sma20, sma50);
  
  console.log(`  Price: $${price.toLocaleString()}`);
  console.log(`  RSI(14): ${rsi?.toFixed(1) || 'N/A'}`);
  console.log(`  SMA(20): ${sma20?.toFixed(2) || 'N/A'}`);
  console.log(`  SMA(50): ${sma50?.toFixed(2) || 'N/A'}`);
  console.log(`  Signal: ${overall}`);
  
  return {
    asset,
    name,
    price,
    rsi: rsi?.toFixed(1),
    sma20: sma20?.toFixed(2),
    sma50: sma50?.toFixed(2),
    signals,
    overall,
    timestamp: new Date().toISOString()
  };
}

async function main() {
  console.log('🤖 Trading Signal Engine\n');
  console.log('='.repeat(50));
  
  // First, get all prices in one call
  const priceData = await get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd');
  const priceCache = JSON.parse(priceData);
  console.log('Prices loaded:', Object.keys(priceCache));
  
  const assets = [
    { id: 'bitcoin', name: 'BTC' },
    { id: 'ethereum', name: 'ETH' },
    { id: 'solana', name: 'SOL' }
  ];
  
  const results = [];
  for (const asset of assets) {
    const result = await analyzeAsset(asset.id, asset.name, priceCache);
    results.push(result);
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('📈 SUMMARY');
  console.log('='.repeat(50));
  
  results.forEach(r => {
    if (r && !r.error) {
      console.log(`${r.name}: ${r.overall} (RSI: ${r.rsi})`);
    }
  });
  
  return results;
}

main().catch(console.error);
