#!/usr/bin/env node

/**
 * News Brief Generator
 * Automated news briefing from BBC, Hacker News, and crypto sources
 * 
 * Usage: node news-brief.js [morning|noon|evening]
 */

const BBC_NEWS = 'https://www.bbc.com/news';
const HACKER_NEWS = 'https://news.ycombinator.com/';
const COINDESK = 'https://www.coindesk.com/markets';

const SOURCES = {
  bbc: { url: BBC_NEWS, name: 'BBC' },
  hn: { url: HACKER_NEWS, name: 'Hacker News' },
  coindesk: { url: COINDESK, name: 'CoinDesk' }
};

async function fetchSource(url) {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
      }
    });
    const text = await response.text();
    
    // Extract headlines from BBC
    if (url.includes('bbc.com')) {
      const headlines = [];
      const regex = /<a href="(\/news\/articles\/[^"]+)">([^<]+)<\/a>/g;
      let match;
      while ((match = regex.exec(text)) !== null && headlines.length < 5) {
        headlines.push({
          title: match[2].trim(),
          url: 'https://www.bbc.com' + match[1]
        });
      }
      return { source: 'BBC', headlines };
    }
    
    // Extract top stories from HN
    if (url.includes('news.ycombinator.com')) {
      const headlines = [];
      const regex = /<a href="([^"]+)">([^<]+)<\/a><span/gg;
      let match;
      let count = 0;
      while ((match = regex.exec(text)) !== null && count < 5) {
        if (!match[1].includes('footnote')) {
          headlines.push({
            title: match[2].trim(),
            url: match[1]
          });
          count++;
        }
      }
      return { source: 'Hacker News', headlines };
    }
    
    return null;
  } catch (error) {
    console.error(`Error fetching ${url}:`, error.message);
    return null;
  }
}

async function generateBrief(type = 'morning') {
  console.log(`📰 Generating ${type} news brief...\n`);
  
  const [bbc, hn] = await Promise.all([
    fetchSource(BBC_NEWS),
    fetchSource(HACKER_NEWS)
  ]);
  
  let output = `📰 *${type.charAt(0).toUpperCase() + type.slice(1)} Briefing — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}*\n\n`;
  
  if (bbc) {
    output += `*World:*\n`;
    bbc.headlines.forEach((h, i) => {
      output += `${i + 1}. ${h.title}\n`;
    });
    output += '\n';
  }
  
  if (hn) {
    output += `*Tech:*\n`;
    hn.headlines.forEach((h, i) => {
      output += `${i + 1}. ${h.title}\n`;
    });
  }
  
  return output;
}

// CLI
const type = process.argv[2] || 'morning';
generateBrief(type).then(console.log).catch(console.error);
