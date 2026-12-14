#!/bin/sh
# The release a hosted Alpha's front door is on, unpacked where every release is, checked as any is.
# Run as root: door-release.sh <release> <signature>.
set -eu
export PATH=/opt/alpha/node/bin:/usr/local/bin:/usr/bin:/bin
node /opt/alpha/verify.mjs "$1" "$2" /opt/alpha/signing-key.pub
version=$(basename "$1" .tar.gz | sed 's/^alpha-server-//')
dir="/opt/alpha/releases/$version"
if [ ! -d "$dir/node_modules" ]; then
  rm -rf "$dir"
  mkdir -p "$dir"
  tar --no-same-owner -xzf "$1" -C "$dir"
  (cd "$dir" && pnpm install --prod --frozen-lockfile >/dev/null)
  (cd "$dir/connector-sdk" && pnpm exec playwright install-deps chromium) >/dev/null
  chown -R root:root "$dir"
  chmod -R a+rX,go-w "$dir"
fi
ln -sfn "$dir" /opt/alpha/current-door
echo "The front door is on $version."
