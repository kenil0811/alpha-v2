#!/bin/sh
# Makes a Linux machine into an Alpha server, or adds a named Alpha beside the first one. Run as
# root, from a folder holding this script, room.sh, alpha, alpha.service, verify.mjs, signing-key.pub
# and .nvmrc. Safe to run again.
#   setup.sh <the owner's name> <the https address people reach it at, or none yet> [<name>]
# A named Alpha (avilo) is its own system user (alpha-avilo), data, sealed secrets, service and
# port, and shares nothing with the others but the machine, Node and the releases' code.
# A space of a hosted Alpha (spaces.mjs) is one too, made on a machine that is set up already:
# ALPHA_SPACE, its name, and ALPHA_EMAIL, its person's; it is started by what made it.
set -eu
OWNER=$1
ADDRESS=${2:-}
ALPHA=${3:-}
case $ALPHA in *[!a-z0-9]*) echo "An Alpha's name is small letters and digits."; exit 1 ;; esac
HERE=$(cd "$(dirname "$0")" && pwd)
NODE=$(cat "$HERE/.nvmrc")
case $(uname -m) in aarch64) ARCH=arm64 ;; x86_64) ARCH=x64 ;; *) echo "Not a machine Alpha runs on."; exit 1 ;; esac

if [ -z "${ALPHA_SPACE:-}" ]; then
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
# libatomic1: Node needs it, and a minimal Ubuntu (WSL's) comes without it
apt-get install -y -qq bubblewrap socat ripgrep curl xz-utils ca-certificates libatomic1
# Tailscale is how people reach the machine; `pnpm server address` brings it up
if ! command -v tailscale >/dev/null; then
  # os-release sets NAME and more: only its codename is read, in a subshell
  VERSION_CODENAME=$(. /etc/os-release && echo "$VERSION_CODENAME")
  curl -fsSL "https://pkgs.tailscale.com/stable/ubuntu/$VERSION_CODENAME.noarmor.gpg" \
    -o /usr/share/keyrings/tailscale-archive-keyring.gpg
  curl -fsSL "https://pkgs.tailscale.com/stable/ubuntu/$VERSION_CODENAME.tailscale-keyring.list" \
    -o /etc/apt/sources.list.d/tailscale.list
  apt-get update -qq
  apt-get install -y -qq tailscale
fi
# the sandbox makes its own namespaces, which Ubuntu turns off for ordinary programs by default
printf 'kernel.apparmor_restrict_unprivileged_userns=0\n' >/etc/sysctl.d/60-alpha.conf
sysctl -q --system
# and newer Ubuntu strips everything bubblewrap starts of the capabilities the sandbox's filter needs
if [ -f /etc/apparmor.d/bwrap-userns-restrict ]; then
  ln -sf /etc/apparmor.d/bwrap-userns-restrict /etc/apparmor.d/disable/bwrap-userns-restrict
  apparmor_parser -R /etc/apparmor.d/bwrap-userns-restrict 2>/dev/null || true
fi

if [ ! -x /opt/alpha/node/bin/node ] || [ "$(/opt/alpha/node/bin/node -v)" != "v$NODE" ]; then
  tmp=$(mktemp -d)
  name="node-v$NODE-linux-$ARCH.tar.xz"
  curl -fsSL "https://nodejs.org/dist/v$NODE/$name" -o "$tmp/$name"
  curl -fsSL "https://nodejs.org/dist/v$NODE/SHASUMS256.txt" -o "$tmp/sums"
  (cd "$tmp" && grep " $name\$" sums | sha256sum -c -)
  rm -rf /opt/alpha/node
  mkdir -p /opt/alpha/node /opt/alpha/releases
  tar -xJf "$tmp/$name" -C /opt/alpha/node --strip-components=1
  rm -rf "$tmp"
fi
# uv, with which a PDF's reader (Docling) makes its own environment in the Alpha's data the first
# time a PDF comes; checked against its release's sum, as Node is
UV=0.12.17
case $ARCH in arm64) UV_ARCH=aarch64 ;; *) UV_ARCH=x86_64 ;; esac
if [ ! -x /usr/local/bin/uv ] || [ "$(/usr/local/bin/uv --version | cut -d' ' -f2)" != "$UV" ]; then
  tmp=$(mktemp -d)
  name="uv-$UV_ARCH-unknown-linux-gnu.tar.gz"
  curl -fsSL "https://github.com/astral-sh/uv/releases/download/$UV/$name" -o "$tmp/$name"
  curl -fsSL "https://github.com/astral-sh/uv/releases/download/$UV/$name.sha256" -o "$tmp/sum"
  (cd "$tmp" && sha256sum -c sum)
  tar -xzf "$tmp/$name" -C "$tmp"
  install -m 755 "$tmp/uv-$UV_ARCH-unknown-linux-gnu/uv" /usr/local/bin/uv
  rm -rf "$tmp"
fi
export PATH=/opt/alpha/node/bin:$PATH
npm install -g --silent "pnpm@$(sed -n 's/.*"packageManager": "pnpm@\([^"]*\)".*/\1/p' "$HERE/package.json")"
fi

if [ -n "$ALPHA" ]; then
  USER_=alpha-$ALPHA
  CRED=/etc/alpha/secrets-$ALPHA.cred
  UNIT=alpha-$ALPHA
  CURRENT=/opt/alpha/current-$ALPHA
else
  USER_=alpha
  CRED=/etc/alpha/secrets.cred
  UNIT=alpha
  CURRENT=/opt/alpha/current
fi
HOME_BASE=/home/$USER_
id "$USER_" >/dev/null 2>&1 || useradd --create-home --shell /usr/sbin/nologin "$USER_"
# each Alpha's home is closed to every other user on the machine
chmod 750 "$HOME_BASE"
install -d -o "$USER_" -g "$USER_" -m 750 "$HOME_BASE/data"
install -d -m 700 /etc/alpha
[ -f "$CRED" ] ||
  head -c 32 /dev/urandom | base64 -w0 | systemd-creds encrypt --name=alpha-secrets - "$CRED"
chmod 600 "$CRED"

# a named Alpha's port: the next free one after the first Alpha's 4700, kept in /etc/alpha/ports
PORT=4700
if [ -n "$ALPHA" ]; then
  touch /etc/alpha/ports
  PORT=$(sed -n "s/^$ALPHA \([0-9]*\)$/\1/p" /etc/alpha/ports)
  if [ -z "$PORT" ]; then
    last=$(awk '{print $2}' /etc/alpha/ports | sort -n | tail -1)
    PORT=$(( ${last:-4700} + 10 ))
    printf '%s %s\n' "$ALPHA" "$PORT" >>/etc/alpha/ports
  fi
fi

if [ ! -f "$HOME_BASE/data/alpha.yaml" ]; then
  {
    printf 'owner: "%s"\nsign_in: true\nprepare_readers: true\n' "$OWNER"
    [ -n "${ALPHA_SPACE:-}" ] && printf 'space: "%s"\nowner_email: "%s"\n' "$ALPHA_SPACE" "$ALPHA_EMAIL"
    [ -n "$ADDRESS" ] && printf 'public_address: "%s"\n' "$ADDRESS"
    true
  } >"$HOME_BASE/data/alpha.yaml"
  chown "$USER_:$USER_" "$HOME_BASE/data/alpha.yaml"
fi

install -m 644 "$HERE/signing-key.pub" /opt/alpha/signing-key.pub
install -m 644 "$HERE/verify.mjs" /opt/alpha/verify.mjs
install -m 755 "$HERE/alpha" /usr/local/bin/alpha
# the service: the first Alpha's as it comes; a named one's with its own user, home, port, release
# and secrets
sed -e "s|^Description=Alpha$|Description=Alpha${ALPHA:+ ($ALPHA)}|" \
  -e "s|^User=alpha$|User=$USER_|" -e "s|^Group=alpha$|Group=$USER_|" \
  -e "s|^Environment=HOME=/home/alpha$|Environment=HOME=$HOME_BASE|" \
  -e "s|^Environment=ALPHA_HOME=/home/alpha/data$|Environment=ALPHA_HOME=$HOME_BASE/data\nEnvironment=ALPHA_PORT=$PORT|" \
  -e "s|^WorkingDirectory=/opt/alpha/current/core$|WorkingDirectory=$CURRENT/core|" \
  -e "s|^LoadCredentialEncrypted=alpha-secrets:/etc/alpha/secrets.cred$|LoadCredentialEncrypted=alpha-secrets:$CRED|" \
  "$HERE/alpha.service" >"/etc/systemd/system/$UNIT.service"
chmod 644 "/etc/systemd/system/$UNIT.service"
systemctl daemon-reload
systemctl enable -q "$UNIT"
# a limit on the memory each Alpha here may take, the ones already here too; a PC's, alone in its own
# small Linux, is set up without it (release/windows/image.sh)
[ ! -f "$HERE/room.sh" ] || sh "$HERE/room.sh"
if [ -n "${ALPHA_SPACE:-}" ]; then exit 0; fi
# a named Alpha starts on the release the first one runs, until it is sent its own
if [ -n "$ALPHA" ] && [ ! -L "$CURRENT" ] && [ -L /opt/alpha/current ]; then
  ln -sfn "$(readlink /opt/alpha/current)" "$CURRENT"
  systemctl restart "$UNIT"
fi
echo "This machine is set up${ALPHA:+ for $ALPHA}. Send it a release with: pnpm server update"

