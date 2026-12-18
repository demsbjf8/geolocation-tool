# Latency based IP Geolocation 

A simple tool that uses [Globalping](https://github.com/jsdelivr/globalping) to resolve an IP to a physical location based on latency. 

Learn more about this tool and why it exists in our blog: 

[We have ipinfo at home or how to geolocate IPs in your CLI using latency](https://blog.globalping.io/we-have-ipinfo-at-home-or-how-to-geolocate-ips-in-your-cli-using-latency/)

### Web version

A web version with higher accuracy is available here https://geolocate.globalping.dev/

It uses more credits in total but I hardcoded an API key to allow everyone to use it without limits.

### Install CLI
```
git clone https://github.com/jimaek/geolocation-tool
cd geolocation-tool
npm install && npm link
geolocate

```

### Docker
```shell
docker run \
-e GLOBALPING_TOKEN=<optional_token> \
--name geolocation-tool \
--rm \
$(docker build -q .) \
-- <IP_ADDRESS> [OPTIONS]
```

### Usage

It's recommended to run the tool with a token for a higher limit of 500 tests per hour.

This tool will read the token from the env var `GLOBALPING_TOKEN`. It's the same variable the [Globalping CLI](https://github.com/jsdelivr/globalping-cli) uses.

Get a free token in the [Globalping Dashboard](https://dash.globalping.io/).

```
Resolve an IP. A default limit of 50 probes is set per phase.
USA has 4 phases. All other countries have 3 phases.
This means the total usage is going to be Phases * Limit.
So by default 200 for USA and 150 for the rest.
+30 for continent selection in phase 1.

geolocate 213.133.116.45


-L/--limit sets a higher limit of probes per phase.
This will improve accuracy, especially for cities but will consume lots of credits

geolocate 213.133.116.45 -L 200


-F/--from starts the search in a continent or country you already know,
skipping the phases before it and saving credits.
Accepts continent names, country names and two-letter country codes.

geolocate 213.133.116.45 --from europe
geolocate 213.133.116.45 --from germany
geolocate 45.95.160.61 --from "north america"

A continent skips phase 1, a country skips phases 1 and 2.
By default a country uses up to 50 probes (100 for USA),
and a continent up to 100 (150 for USA).


-o/--oneline prints only the final result, as one line for automated processing.
See "One-line output" below.

geolocate 213.133.116.45 -o


-w/--wait pauses the tool when you run out of credits and continues when they reset.
Without it, the tool stops with an error. See "Processing a list in the background" below.

geolocate 213.133.116.45 -w


Provide token explicitly

GLOBALPING_TOKEN=XXX geolocate 213.133.116.45

```

#### Notes on `--from`

- The location is trusted: only probes in that location are used. If the address is somewhere else, the result will be the closest city within the location, with a high latency.
- Anycast detection happens in the country phase (and the state phase for the USA). With `--from <country>` it is skipped for all countries except the USA, so an anycast IP will look like a regular city match.
- Accuracy depends on how many probes Globalping has in the location. A limit above that number has no effect.

### One-line output

With `-o`/`--oneline` each run prints exactly one line with 15 fields separated by `|`. Missing values are empty, so the field numbers never change.

```
213.133.116.45|ok|Very High|Nuremberg||DE|0.57|Frankfurt||DE|3.48|Falkenstein||DE|5.11
```

| Field | Content |
|---|---|
| 1 | IP address |
| 2 | Status |
| 3 | Confidence: `Very High`, `High`, `Medium` or `Low` |
| 4-7 | Best location: city, state code (US only), country code, latency in ms |
| 8-11 | Second location, same order |
| 12-15 | Third location, same order |

| Status | Meaning | Exit code |
|---|---|---|
| `ok` | Location found | 0 |
| `anycast` | Anycast IP, no single location | 0 |
| `no_result` | No probe returned a usable measurement | 0 |
| `error` | Invalid IP, no probes, out of credits or API failure. The reason is printed to stderr | 1 |

Fields 3-15 are empty unless the status is `ok`. Invalid options only print an error to stderr, without a result line. With `--debug`, progress and debug output goes to stderr.

Process a list of addresses and show the most reliable results:

```shell
while read -r ip; do geolocate "$ip" -o; done < ips.txt > results.txt
awk -F'|' '$2 == "ok" && $3 == "Very High" { print $1, $4, $6 }' results.txt
```

### Processing a list in the background

Combine `-o` with `-w`/`--wait` to work through a list that needs more credits than you have per hour:

```shell
nohup sh -c 'while read -r ip; do geolocate "$ip" -o -w; done < ips.txt' > results.txt 2> progress.log &
```

Each result is written to `results.txt` as soon as it is ready. When credits run out, the tool waits until they reset and continues with the same measurement. Pauses are reported on stderr, here in `progress.log`:

```
Out of credits (0 left, 50 needed). Waiting 31 min, until 11:53:30.
```

- If a single measurement needs more credits than can be available at once, the tool reports an error instead of waiting.
- Only missing credits are waited for. Other failures, such as a network outage, still give an `error` line. To collect those addresses for another run:

```shell
awk -F'|' '$2 == "error" { print $1 }' results.txt > retry.txt
```

### Example


```
# geolocate 45.95.160.61
Geolocating 45.95.160.61...

Phase 1: Detecting continent...
  Europe: 123.12 ms
  Oceania: 172.49 ms
  North America: 57.23 ms
  South America: 93.96 ms
  Asia: 167.03 ms
  Africa: 257.46 ms

Best continent: North America (57.23 ms)

Phase 2: Detecting country...
  Measuring from 50 probes...

  [████████████████████████████████████████] 100.0%   50/50 - Best: US (0.01 ms)                    

  United States: 0.01ms
  Canada: 42.96ms

Best country: United States (0.01ms)

Phase 3: Detecting US state...
  Measuring from 50 probes...

  [████████████████████████████████████████] 100.0%   50/50 - Best: FL (0.26 ms)                    

  Florida: 0.26ms
  Illinois: 0.38ms
  Oklahoma: 0.81ms

Best state: Florida (0.26ms)

Phase 4: Detecting city...
  Measuring from 37 probes...

  [███████████████████████████████████████░]  97.3%   36/37 - Best: Miami (0.01 ms)                 

Top 3 Locations:
─────────────────────────────────────────────────
  1. Miami, Florida, USA                      0.01 ms
  2. West Palm Beach, Florida, USA            5.38 ms
  3. Tampa, Florida, USA                      5.80 ms

═══════════════════════════════════════════════════
                      SUMMARY
═══════════════════════════════════════════════════
  Location: Miami, Florida, United States
  Minimum Latency: 0.01 ms
  Confidence: Very High
═══════════════════════════════════════════════════
```
