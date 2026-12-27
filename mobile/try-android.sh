#!/bin/sh
# Installs the test app on the connected device, starts it, tries the back gesture and takes pictures.
set -e
mkdir -p shots
A=io.github.fexx24.maddler
adb install -r mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell am start -W -n $A/.MainActivity
sleep 25
adb exec-out screencap -p > shots/android.png
adb shell pidof $A
adb shell input keyevent KEYCODE_BACK
sleep 3
adb exec-out screencap -p > shots/android-back.png
adb shell pidof $A
adb logcat -d | grep -E "$A|chromium|Capacitor|AndroidRuntime" > shots/android.log || true
