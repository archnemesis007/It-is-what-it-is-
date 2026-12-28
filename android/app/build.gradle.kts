plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.archnemesis007.lucifer"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.archnemesis007.lucifer"
        minSdk = 26
        targetSdk = 35
        versionCode = 12 // bump every spike build (stable signing key arrives at S8/S9)
        versionName = "0.4.0-s4"
    }

    // ABI splits: ship one APK per ABI instead of one universal APK.
    // arm64-v8a only (design lock: arm64 primary) -> spike APK ~130 MB -> ~35 MB.
    splits {
        abi {
            isEnable = true
            reset()
            include("arm64-v8a")
            isUniversalApk = false
        }
    }

    buildTypes {
        release {
            // R8 code shrinking + resource shrinking for release builds.
            // Debug (spike) builds stay unminified for safe phone testing.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging {
        resources {
            excludes += listOf(
                "/META-INF/{AL2.0,LGPL2.1}",
                "/META-INF/DEPENDENCIES",
                "META-INF/LICENSE",
                "META-INF/LICENSE.txt",
                "META-INF/NOTICE",
                "META-INF/NOTICE.txt",
            )
        }
        jniLibs {
            // MUST stay true: youtubedl-android needs real files in nativeLibraryDir —
            // it unzips libpython.zip.so from disk and runs libpython.so as a subprocess.
            // With legacy packaging off, Android keeps .so files inside the APK and
            // init fails with "failed to initialize" (verified on device, builds 1-3).
            useLegacyPackaging = true
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.material3:material3")

    // On-device yt-dlp engine (S1 spike pin — JunkFood02 fork, Maven Central).
    // GPL-3.0 upstream: app is published as open source (see docs/ANDROID_PLAN.md §11).
    implementation("io.github.junkfood02.youtubedl-android:library:0.17.2")
    // ffmpeg AAR intentionally excluded for now: +17.4 MB in APK plus a second
    // extracted copy on disk (~35 MB installed-size) — only needed for merging (S4).
    // yt-dlp extraction works without it (stderr warning only, no postprocessing).

    debugImplementation("androidx.compose.ui:ui-tooling")
    testImplementation("junit:junit:4.13.2")
}
