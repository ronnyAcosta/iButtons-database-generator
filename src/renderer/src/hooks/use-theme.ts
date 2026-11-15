import { useCallback, useEffect, useState } from 'react'
import { THEME_PREFERENCES, type ThemePreference } from '@shared/ipc'

export type ResolvedTheme = 'light' | 'dark'

const STORAGE_KEY = 'driverid-theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

/** Accepts only a known preference; anything else (missing, corrupt) means 'system'. */
export function parseThemePreference(value: unknown): ThemePreference {
  return THEME_PREFERENCES.find((preference) => preference === value) ?? 'system'
}

function readStoredTheme(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(STORAGE_KEY))
  } catch {
    // Storage can be unavailable; following the system is a safe fallback.
    return 'system'
  }
}

function storeTheme(preference: ThemePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, preference)
  } catch {
    // Remembering the choice is a convenience: the theme still applies this session.
  }
}

function prefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches
}

/** An explicit choice wins right away. For 'system', `prefers-color-scheme` answers. */
export function resolveTheme(preference: ThemePreference, isSystemDark: boolean): ResolvedTheme {
  if (preference !== 'system') return preference
  return isSystemDark ? 'dark' : 'light'
}

function applyResolvedTheme(theme: ResolvedTheme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

/** Tells the Bun process, which paints the window's title bar. A failure only affects that bar. */
function syncNativeTheme(preference: ThemePreference): void {
  void window.api.setTheme(preference)
}

/** Runs before React renders, so the first paint already uses the right theme. */
export function initTheme(): void {
  const preference = readStoredTheme()
  applyResolvedTheme(resolveTheme(preference, prefersDark()))
}

export function useTheme(): {
  preference: ThemePreference
  resolvedTheme: ResolvedTheme
  setPreference(preference: ThemePreference): void
} {
  const [preference, setPreferenceState] = useState(readStoredTheme)
  const [isSystemDark, setIsSystemDark] = useState(prefersDark)
  const resolvedTheme = resolveTheme(preference, isSystemDark)

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY)
    const handleChange = (event: MediaQueryListEvent): void => setIsSystemDark(event.matches)
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => applyResolvedTheme(resolvedTheme), [resolvedTheme])

  // Also on Windows theme changes: with 'system' the title bar has to follow them.
  useEffect(() => syncNativeTheme(preference), [preference, isSystemDark])

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next)
    storeTheme(next)
  }, [])

  return { preference, resolvedTheme, setPreference }
}
