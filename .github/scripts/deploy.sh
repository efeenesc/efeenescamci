#!/usr/bin/env bash
# Publishes ./build as a new release for one target and restarts its service,
# rolling back to the previous release if the new one doesn't come up.
set -euo pipefail

TARGET="${1:?usage: deploy.sh dev|live}"
case "$TARGET" in
	dev | live) ;;
	*) echo "::error::Unknown target '$TARGET'" >&2; exit 1 ;;
esac

SERVICE="efeenescamci@${TARGET}.service"
ENV_FILE="${DEPLOY_ENV_FILE:-/etc/efeenescamci/${TARGET}.env}"
KEEP_RELEASES=5

# shellcheck source=/dev/null
source "$ENV_FILE"
: "${SITE_ROOT:?SITE_ROOT missing from $ENV_FILE}"
: "${PORT:?PORT missing from $ENV_FILE}"

[ -f build/index.js ] || { echo "::error::No build/ to deploy" >&2; exit 1; }

RELEASES="$SITE_ROOT/releases"
SHA="${GITHUB_SHA:-local}"
RELEASE="$RELEASES/$(date -u +%Y%m%d%H%M%S)-${SHA:0:7}"
CURRENT="$SITE_ROOT/current"
PREVIOUS="$(readlink -e "$CURRENT" 2>/dev/null || true)"

mkdir -p "$RELEASE"
cp -r build "$RELEASE/"

# Swap the symlink atomically so the service never starts from a half-copied release.
switch_to() {
	ln -sfn "$1" "$CURRENT.next"
	mv -T "$CURRENT.next" "$CURRENT"
}

healthy() {
	for _ in $(seq 1 30); do
		curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/" && return 0
		sleep 1
	done
	return 1
}

switch_to "$RELEASE"
sudo -n /usr/bin/systemctl restart "$SERVICE"

if ! healthy; then
	echo "::error::$SERVICE did not answer on port $PORT after deploying $RELEASE"
	if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
		echo "Rolling back to $PREVIOUS"
		switch_to "$PREVIOUS"
		sudo -n /usr/bin/systemctl restart "$SERVICE"
	fi
	exit 1
fi

echo "Deployed $RELEASE"

ls -1dt "$RELEASES"/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
	[ "$(readlink -f "$old")" = "$(readlink -f "$CURRENT")" ] || rm -rf "$old"
done
