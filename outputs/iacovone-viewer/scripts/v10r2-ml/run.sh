#!/bin/zsh
# retrying wrapper: run.sh <script.mjs> args...   (the dev server is shared and reloads the page when others edit src/)
cd "$(dirname $0)/../.."
for i in 1 2 3; do node --experimental-websocket scripts/v10r2-ml/"$@" 2>&1 | tail -3 > /tmp/ml-run.$$.log; if grep -q '"ok"\|"n"' /tmp/ml-run.$$.log; then cat /tmp/ml-run.$$.log; rm -f /tmp/ml-run.$$.log; exit 0; fi; sleep 3; done; cat /tmp/ml-run.$$.log; rm -f /tmp/ml-run.$$.log; exit 1
