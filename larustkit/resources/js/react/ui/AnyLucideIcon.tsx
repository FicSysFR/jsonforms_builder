import { Box, icons, type LucideIcon } from 'lucide-react'
import type { IconProps } from './icons'

const toComponentName = (name: string): string =>
  name
    .replace(/^i-lucide[-:]/, '')
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('')

/** Any Lucide icon by name; a neutral box for a name Lucide does not have. */
const AnyLucideIcon = ({ name, className }: IconProps) => {
  const Component = (icons as Record<string, LucideIcon>)[toComponentName(name)] ?? Box

  return <Component className={className} aria-hidden="true" />
}

export default AnyLucideIcon
