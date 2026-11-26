import { useTheme } from '../../context/ThemeContext'
import SkyToggle from './sky-toggle'

export function ThemeToggle({ size = 11 }: { size?: number }) {
  const { theme, setTheme } = useTheme()
  return <SkyToggle size={size} checked={theme === 'dark'} onChange={(night) => setTheme(night ? 'dark' : 'light')} label={`Dark mode ${theme === 'dark' ? 'on' : 'off'}`} />
}
