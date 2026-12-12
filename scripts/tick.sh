#!/usr/bin/env bash

set -u

if [[ -z "${UPTIMEHQ_TICK_SECRET:-}" ]]; then
  printf '%s\n' "UPTIMEHQ_TICK_SECRET is required." >&2
  exit 1
fi

UPTIMEHQ_ORIGIN="${UPTIMEHQ_ORIGIN:-http://127.0.0.1:3000}"

pids=()
cleanup() {
  trap - INT TERM
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
  exit 0
}
trap cleanup INT TERM

next_tick=$(date +%s)
while true; do
  now=$(date +%s)
  if (( now < next_tick )); then
    sleep "$((next_tick - now))" &
    sleep_pid=$!
    wait "$sleep_pid" || true
  fi

  live=()
  for pid in "${pids[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      live+=("$pid")
    else
      if ! wait "$pid"; then
        printf '%s\n' "Tick request failed; the next tick will retry." >&2
      fi
    fi
  done
  pids=("${live[@]}")

  curl --silent --show-error --fail --max-time 80 \
    --output /dev/null --request POST \
    --header "Authorization: Bearer $UPTIMEHQ_TICK_SECRET" \
    "${UPTIMEHQ_ORIGIN%/}/api/tick" &
  pids+=("$!")
  next_tick=$((next_tick + 15))
  now=$(date +%s)
  if (( next_tick <= now )); then
    next_tick=$((now + 15))
  fi
done
