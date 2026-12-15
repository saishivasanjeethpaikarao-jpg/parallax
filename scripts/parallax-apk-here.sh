#!/usr/bin/env bash
# Builds the Parallax APK on any Linux box with enough memory, without GitHub Actions.
#
#   scripts/parallax-apk-here.sh                 # into ~/Desktop/parallax-android
#   DUSK_ANDROID_APK_OUT=/some/dir scripts/parallax-apk-here.sh
#
# It installs its own toolchain (Temurin JDK 21 and the Android SDK platform 36 + build-tools 36) under
# $PARALLAX_BUILD_CACHE (default ~/.cache/parallax-build) the first time, generates a throwaway signing key, builds the
# phone's web bundle and the release APK through apps/mobile/scripts/build-android-apk.sh, and prints the path and the
# SHA-256 of the APK. Nothing is uploaded and nothing is asked for.
#
# It refuses to start on a machine that cannot finish the build rather than dying halfway: the phone's web bundle needs
# more than 2 GB of memory on its own, and Gradle asks for 2 GB more.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
cache="${PARALLAX_BUILD_CACHE:-$HOME/.cache/parallax-build}"
need_mb="${PARALLAX_APK_MIN_MEMORY_MB:-3800}"

available_mb=$(awk '/MemTotal/ {printf "%d", $2 / 1024}' /proc/meminfo)
if [ "$available_mb" -lt "$need_mb" ]; then
  echo "error: this machine has ${available_mb} MB of memory; the APK build needs about ${need_mb} MB." >&2
  echo "       Its web bundle alone is killed at under 2 GB, and Gradle asks for 2 GB on top." >&2
  echo "       Run this on a machine with 4 GB or more (a VPS is enough), or let CI build it." >&2
  exit 3
fi

mkdir -p "$cache"

if [ -z "${JAVA_HOME:-}" ] || ! "$JAVA_HOME/bin/java" -version >/dev/null 2>&1; then
  jdk=$(ls -d "$cache"/jdk-21* 2>/dev/null | head -1 || true)
  if [ -z "$jdk" ]; then
    echo "== JDK 21"
    curl -sSL -o "$cache/jdk21.tar.gz" "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse"
    tar xzf "$cache/jdk21.tar.gz" -C "$cache"
    jdk=$(ls -d "$cache"/jdk-21* | head -1)
  fi
  export JAVA_HOME="$jdk"
fi
export PATH="$JAVA_HOME/bin:$PATH"

if [ -z "${ANDROID_HOME:-}" ]; then
  export ANDROID_HOME="$cache/android-sdk"
  if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
    echo "== Android SDK"
    curl -sSL -o "$cache/cmdline-tools.zip" "https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip"
    mkdir -p "$ANDROID_HOME/cmdline-tools" "$cache/cmdline-unpack"
    unzip -q -o "$cache/cmdline-tools.zip" -d "$cache/cmdline-unpack"
    mv "$cache/cmdline-unpack/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  fi
  if [ ! -d "$ANDROID_HOME/platforms/android-36" ] || [ ! -d "$ANDROID_HOME/build-tools/36.0.0" ]; then
    yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$ANDROID_HOME" --licenses > /dev/null
    "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-36" "build-tools;36.0.0" > /dev/null
  fi
fi

keystore="$cache/parallax-throwaway.keystore"
if [ ! -f "$keystore" ]; then
  echo "== signing key (throwaway, this machine only)"
  keytool -genkeypair -keystore "$keystore" -alias parallax -keyalg RSA -keysize 2048 -validity 3650 \
    -storepass "parallax-local-build" -keypass "parallax-local-build" -dname "CN=Parallax" > /dev/null
fi
export DUSK_ANDROID_KEYSTORE="$keystore"
export DUSK_ANDROID_KEYSTORE_PASSWORD="parallax-local-build"
export DUSK_ANDROID_KEY_ALIAS=parallax
export DUSK_ANDROID_KEY_PASSWORD="parallax-local-build"

out_dir="${DUSK_ANDROID_APK_OUT:-$HOME/Desktop/parallax-android}"
echo "== web bundle"
(cd "$repo" && NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter @duskbot/mobile build)

echo "== APK"
PARALLAX_LOCAL_TEST_APK=1 PARALLAX_PREBUILT_MOBILE_WEB=1 DUSK_ANDROID_ABIS="${DUSK_ANDROID_ABIS:-arm64-v8a,armeabi-v7a,x86_64}" \
  DUSK_ANDROID_APK_OUT="$out_dir" "$repo/apps/mobile/scripts/build-android-apk.sh"

apk=$(ls -t "$out_dir"/*.apk 2>/dev/null | head -1)
[ -n "$apk" ] || { echo "error: the build finished but no APK is in $out_dir" >&2; exit 1; }
echo "apk: $apk"
echo "sha256: $(sha256sum "$apk" | cut -d' ' -f1)"
