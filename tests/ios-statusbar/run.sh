#!/bin/bash
# 临时：编个小壳装进模拟器，照着日志里的 SHOT 截图
set -e
cd "$(dirname "$0")"; mkdir -p o/App.app
X=$(ls -d /Applications/Xcode_2[6-9]*.app | sort -V | tail -1); export DEVELOPER_DIR="$X/Contents/Developer"; echo "$X"
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
xcrun -sdk iphonesimulator swiftc -target arm64-apple-ios26.0-simulator -sdk "$SDK" main.swift -o o/App.app/App
cat > o/App.app/Info.plist <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>t.sb</string><key>CFBundleExecutable</key><string>App</string><key>CFBundleName</key><string>App</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleVersion</key><string>1</string><key>CFBundleShortVersionString</key><string>1</string><key>UILaunchScreen</key><dict/><key>MinimumOSVersion</key><string>26.0</string><key>LSRequiresIPhoneOS</key><true/></dict></plist>
P
xcrun simctl list runtimes; xcrun simctl list devices available | grep -i pro
D=$(xcrun simctl list devices available | grep 'iPhone.*Pro Max' | tail -1 | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b; xcrun simctl install "$D" o/App.app
for c in "old 0 0" "old-mask 0 1" "fix 1 0" "fix-mask 1 1"; do
  set -- $c; echo "=== $1"
  xcrun simctl uninstall "$D" t.sb; xcrun simctl install "$D" o/App.app
  SIMCTL_CHILD_URL='https://ruizhou03.com/toolbox/gongzhu/?gzauto=1&gzacct=0&gzfresh=0' SIMCTL_CHILD_FIX=$2 SIMCTL_CHILD_MASK_FIRST=$3 xcrun simctl launch "$D" t.sb
  L="$(xcrun simctl get_app_container "$D" t.sb data)/Documents/log.txt"; n=0
  for i in $(seq 1 240); do
    sleep 0.5; [ -f "$L" ] || continue
    k=$(grep -c '^SHOT' "$L" || true)
    if [ "$k" -gt "$n" ]; then n=$k; xcrun simctl io "$D" screenshot "o/$1-$(grep '^SHOT' "$L" | tail -1 | cut -c6-).png"; fi
    grep -q '^DONE' "$L" && break
  done
  cat "$L" || true; cp "$L" "o/$1.txt" || true
done
