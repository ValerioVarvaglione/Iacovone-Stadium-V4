#!/bin/zsh
# NX-2 benchmark: R3 / NX-1 / NX-2(A) / NX-2(B), desktop 1440x900@1 then emulated phone 414x896@2, same machine, same session, sequential (no concurrent GPU work).
cd "${0:A:h}/../.." ; O=../../docs/next-experience/nx7; mkdir -p $O; N=(node --experimental-websocket)
for M in desktop mobile; do F=""; [ $M = mobile ] && F="--mobile"
  uptime > $O/load-$M.txt
  ${N[@]} scripts/next/baseline-r3.mjs http://127.0.0.1:5420/ $O/r3-$M.json $F --runs 2 --label "R3 $M" > $O/r3-$M.log 2>&1
  ${N[@]} scripts/next/bench-nx.mjs "http://127.0.0.1:5451/index-next.html" $O/nx1-$M.json $F --runs 2 --label "NX-1 $M" > $O/nx1-$M.log 2>&1
  ${N[@]} scripts/next/bench-nx.mjs "http://127.0.0.1:5450/index-next.html?look=a" $O/nx2a-$M.json $F --runs 2 --label "NX-2A $M" > $O/nx2a-$M.log 2>&1
  ${N[@]} scripts/next/bench-nx.mjs "http://127.0.0.1:5450/index-next.html?look=b" $O/nx2b-$M.json $F --runs 2 --label "NX-2B $M" > $O/nx2b-$M.log 2>&1
  uptime >> $O/load-$M.txt
done
echo ALLDONE > $O/done.txt
