#!/usr/bin/env node

import { Globalping } from 'globalping';
import { setWaitForCredits } from './api.js';
import { formatOneLine, getConfidence, getStatus } from './format.js';
import { log, setLogMode } from './log.js';
import { runMeasurements } from './measure.js';
import { CONTINENTS, StartLocation, getCountryName, getCountryContinent, getStateName, resolveLocation } from './countries.js';

function printUsage(print: (line: string) => void = console.log) {
  print('Usage: geolocate <IP_ADDRESS> [OPTIONS]');
  print('\nGeolocate an IP address using latency measurements from probes worldwide.');
  print('\nOptions:');
  print('  -L, --limit <number>  Number of probes per measurement (default: 50)');
  print('  -F, --from <location> Start in a continent or country instead of searching worldwide');
  print('                        e.g. oceania, "north america", australia, AU');
  print('  -o, --oneline         Print only the final result, as one line of |-separated fields');
  print('  -w, --wait            When out of credits, wait until they reset and continue');
  print('  -d, --debug          Show detailed traceroute data for debugging');
  print('\nEnvironment Variables:');
  print('  GLOBALPING_TOKEN      Optional token for higher rate limits');
  print('                        Get your token at: https://dash.globalping.io');
}

function isValidIp(ip: string): boolean {
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;
  const ipv6 = /^([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}$/;
  return ipv4.test(ip) || ipv6.test(ip);
}

function formatLocation(result: any): string {
  const city = result.city || 'Unknown';

  if (result.country === 'US') {
    const stateName = getStateName(result.state || 'Unknown');
    return `${city}, ${stateName}, USA`;
  }

  const countryName = getCountryName(result.country);
  return `${city}, ${countryName}`;
}

function printResults(results: any[]) {
  if (results.length === 0) {
    console.log('No results to display');
    return;
  }

  const best = results[0];
  const isUS = best.country === 'US';

  console.log('Top 3 Locations:');
  console.log('─────────────────────────────────────────────────');

  const topCount = Math.min(3, results.length);
  for (let i = 0; i < topCount; i++) {
    const r = results[i];
    const num = `${i + 1}.`;
    const location = formatLocation(r).padEnd(40);
    const latency = `${r.minRtt.toFixed(2)} ms`;
    console.log(`  ${num} ${location} ${latency}`);
  }

  console.log('\n═══════════════════════════════════════════════════');
  console.log('                      SUMMARY');
  console.log('═══════════════════════════════════════════════════');

  const location = formatLocation(best);
  if (isUS) {
    console.log(`  Location: ${location}`);
  } else {
    const continent = getCountryContinent(best.country) || 'Unknown';
    console.log(`  Location: ${location}, ${continent}`);
  }

  console.log(`  Minimum Latency: ${best.minRtt.toFixed(2)} ms`);
  console.log(`  Confidence: ${getConfidence(best.minRtt)}`);
  console.log('═══════════════════════════════════════════════════');
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    process.exit(args.length > 0 ? 0 : 1);
  }

  let ip = '';
  let limit = 50;
  let debug = false;
  let oneline = false;
  let start: StartLocation | undefined;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-L' || arg === '--limit') {
      const limitValue = args[i + 1];
      if (!limitValue || isNaN(Number(limitValue))) {
        console.error('Error: --limit requires a numeric value');
        process.exit(1);
      }
      limit = Number(limitValue);
      i++;
    } else if (arg === '-d' || arg === '--debug') {
      debug = true;
    } else if (arg === '-o' || arg === '--oneline') {
      oneline = true;
    } else if (arg === '-w' || arg === '--wait') {
      setWaitForCredits(true);
    } else if (arg === '-F' || arg === '--from') {
      const fromValue = args[i + 1];
      if (!fromValue || fromValue.startsWith('-')) {
        console.error('Error: --from requires a continent or country name');
        process.exit(1);
      }
      const location = resolveLocation(fromValue);
      if (!location) {
        console.error(`Error: Unknown location: ${fromValue}`);
        console.error(`Use a country name, a two-letter country code, or a continent: ${CONTINENTS.map(c => c.name).join(', ')}`);
        process.exit(1);
      }
      start = location;
      i++;
    } else if (!arg.startsWith('-')) {
      ip = arg;
    } else {
      console.error(`Error: Unknown option: ${arg}`);
      printUsage(console.error);
      process.exit(1);
    }
  }

  if (!ip) {
    console.error('Error: IP address is required');
    printUsage(console.error);
    process.exit(1);
  }

  if (oneline) {
    setLogMode(debug ? 'stderr' : 'silent');
  }

  if (!isValidIp(ip)) {
    console.error(`Error: Invalid IP address: ${ip}`);
    if (oneline) {
      console.log(formatOneLine(ip, 'error'));
    }
    process.exit(1);
  }

  const token = process.env.GLOBALPING_TOKEN;
  const client = new Globalping({
    auth: token,
    timeout: 60000
  });

  log(`Geolocating ${ip}...\n`);

  if (start) {
    const skipped = start.type === 'country' ? 'continent and country' : 'continent';
    log(`Starting in ${start.name} (skipping ${skipped} detection)\n`);
  }

  if (limit < 100) {
    log(`Note: A limit of ${limit} offers worse results. For better accuracy it is`);
    log('recommended to set a limit of at least 100 probes. The higher the limit');
    log('the higher the accuracy. Best results start at 250.\n');
  }

  try {
    const results = await runMeasurements(client, ip, limit, debug, start);
    if (oneline) {
      console.log(formatOneLine(ip, getStatus(results), results));
      process.exit(0);
    }
    if (results.length > 0 && results[0].isAnycast) {
      process.exit(0);
    }
    printResults(results);
    if (start && results.length > 0 && results[0].minRtt >= 20) {
      console.log(`\nNote: high latency. The address may not be in ${start.name}; try again without --from, or with a higher --limit.`);
    }
    process.exit(0);
  } catch (error: any) {
    console.error(`${oneline ? '' : '\n'}Error: ${error.message}`);
    if (oneline) {
      console.log(formatOneLine(ip, 'error'));
    }
    process.exit(1);
  }
}

main();
