package com.archnemesis007.alliswell.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

// Premium Dark tokens (docs/POLISHED_DESIGN.md). Gradient budget: AccentGradient is
// allowed ONLY on the primary CTA and the progress ring. All other chrome uses
// flat accent/surface tokens from the color scheme. No hardcoded hex in components.
val Accent = Color(0xFF8B5CF6)
val Accent2 = Color(0xFFD946EF)
val AccentGradient = Brush.linearGradient(listOf(Accent, Accent2))

private val DarkScheme = darkColorScheme(
    primary = Accent,
    onPrimary = Color.White,
    secondary = Accent2,
    background = Color(0xFF000000),
    surface = Color(0xFF101014),
    surfaceVariant = Color(0xFF1F1F28),
    onBackground = Color(0xFFF5F3FF),
    onSurface = Color(0xFFF5F3FF),
    onSurfaceVariant = Color(0xFFA7A3B8),
    error = Color(0xFFF87171),
)

private val LightScheme = lightColorScheme(
    primary = Accent,
    onPrimary = Color.White,
    secondary = Accent2,
    background = Color(0xFFF4F3FA),
    surface = Color(0xFFFFFFFF),
    surfaceVariant = Color(0xFFECEAF6),
    onBackground = Color(0xFF17131F),
    onSurface = Color(0xFF17131F),
    onSurfaceVariant = Color(0xFF6E6A82),
    error = Color(0xFFDC2626),
)

private val AppShapes = Shapes(
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp),
)

@Composable
fun AllIsWellTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkScheme else LightScheme,
        typography = Typography(),
        shapes = AppShapes,
        content = content,
    )
}
