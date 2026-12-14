#!/bin/sh
# Room for each Alpha on the machine, so one that runs out of memory stops nothing but its own work
# (14 Dec 2026: one Alpha's checks filled the memory and every Alpha on the machine went down with it).
# Run as root; safe to run again, and run by setup.sh. Takes hold at once, with no restart, but the
# temporary folder, which moves to disk when the machine next starts.
set -eu
UNITS=$(systemctl list-unit-files 'alpha.service' 'alpha-*.service' --no-legend | awk '{print $1}')
N=$(printf '%s\n' "$UNITS" | grep -c .) || true
[ "$N" -gt 0 ] || { echo "There is no Alpha on this machine."; exit 1; }

# a place on disk for what is not being used, so a short spell of too much is slow and not a stop;
# used only once the memory is nearly full
if [ -z "$(swapon --show --noheadings)" ] && [ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -gt 12 ]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap -q /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || printf '/swapfile none swap sw 0 0\n' >>/etc/fstab
fi
printf 'vm.swappiness=10\n' >/etc/sysctl.d/61-alpha-room.conf
sysctl -q -p /etc/sysctl.d/61-alpha-room.conf

# Newer Ubuntu keeps /tmp in memory: there, files an Alpha works on for a minute are memory too
if systemctl cat tmp.mount >/dev/null 2>&1; then systemctl mask -q tmp.mount; fi

# One Alpha alone may take most of the machine; beside others, no more than leaves them theirs. Over
# it, the kernel ends the largest program of that Alpha (a browser, a PDF's reader), whose run says it
# did not finish, and the Alpha itself goes on. What it idles on is kept for it, and so is its share
# of the processor.
if [ "$N" -eq 1 ]; then MOST=85 LEAST=0; else MOST=45 LEAST=10; fi
for UNIT in $UNITS; do
  mkdir -p "/etc/systemd/system/$UNIT.d"
  cat >"/etc/systemd/system/$UNIT.d/room.conf" <<EOF
[Service]
MemoryMax=$MOST%
MemoryLow=$LEAST%
MemorySwapMax=1G
OOMPolicy=continue
CPUWeight=100
# its own temporary folder, emptied whenever it stops
PrivateTmp=true
EOF
done
systemctl daemon-reload
for UNIT in $UNITS; do
  systemctl is-active -q "$UNIT" &&
    systemctl set-property --runtime "$UNIT" "MemoryMax=$MOST%" "MemoryLow=$LEAST%" MemorySwapMax=1G CPUWeight=100
  printf '%s: at most %s MB\n' "$UNIT" "$(($(systemctl show "$UNIT" -p MemoryMax --value | tr -dc 0-9 | sed 's/^$/0/') / 1048576))"
done
