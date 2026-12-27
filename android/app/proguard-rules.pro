# Lucifer release rules (R8 minify + shrink, android/app/build.gradle.kts).
# Debug spike builds do not use this file.
#
# The yt-dlp library (com.yausername.*) is called from native/Python code by
# class and method name, so R8 must not rename or strip it. Keeping these
# classes costs little: the APK size is dominated by native libs, not Java code.
-keep class com.yausername.youtubedl_android.** { *; }
-keep class com.yausername.ffmpeg.** { *; }
-dontwarn com.yausername.**

# Generic signatures help R8 + reflection-based mapping in dependencies.
-keepattributes Signature, InnerClasses, EnclosingMethod
