import {
  ArrowLeft,
  ArrowRight,
  Bold,
  Box,
  Braces,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronsUpDown,
  ChevronUp,
  CircleDot,
  Clock,
  Code,
  Columns2,
  Eye,
  EyeOff,
  FileUp,
  GripVertical,
  Hash,
  Heading,
  Heading2,
  Heading3,
  Italic,
  KeyRound,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  Palette,
  PanelLeft,
  PanelsTopLeft,
  PanelTop,
  Paperclip,
  PencilRuler,
  Pilcrow,
  Plus,
  Quote,
  RectangleEllipsis,
  Redo2,
  Rows2,
  Rows3,
  Sigma,
  SlidersHorizontal,
  SquareCheck,
  SquareDashed,
  SquarePen,
  Star,
  Strikethrough,
  Tags,
  Text,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
  X,
} from 'lucide-react'
import { lazy, Suspense } from 'react'
import { useIsHydrated } from './useIsHydrated'

/** Icons of the builder and its renderers, by the Nuxt Icon names the shared palette uses. */
export const ICONS: Record<string, LucideIcon> = {
  'i-lucide-arrow-left': ArrowLeft,
  'i-lucide-arrow-right': ArrowRight,
  'i-lucide-bold': Bold,
  'i-lucide-box': Box,
  'i-lucide-braces': Braces,
  'i-lucide-calendar': Calendar,
  'i-lucide-calendar-clock': CalendarClock,
  'i-lucide-calendar-days': CalendarDays,
  'i-lucide-calendar-range': CalendarRange,
  'i-lucide-chevron-down': ChevronDown,
  'i-lucide-chevron-up': ChevronUp,
  'i-lucide-chevrons-up-down': ChevronsUpDown,
  'i-lucide-circle-dot': CircleDot,
  'i-lucide-clock': Clock,
  'i-lucide-code': Code,
  'i-lucide-columns-2': Columns2,
  'i-lucide-eye': Eye,
  'i-lucide-eye-off': EyeOff,
  'i-lucide-file-up': FileUp,
  'i-lucide-grip-vertical': GripVertical,
  'i-lucide-hash': Hash,
  'i-lucide-heading': Heading,
  'i-lucide-heading-2': Heading2,
  'i-lucide-heading-3': Heading3,
  'i-lucide-italic': Italic,
  'i-lucide-key-round': KeyRound,
  'i-lucide-list': List,
  'i-lucide-list-checks': ListChecks,
  'i-lucide-list-ordered': ListOrdered,
  'i-lucide-palette': Palette,
  'i-lucide-panel-left': PanelLeft,
  'i-lucide-panel-top': PanelTop,
  'i-lucide-panels-top-left': PanelsTopLeft,
  'i-lucide-paperclip': Paperclip,
  'i-lucide-pencil-ruler': PencilRuler,
  'i-lucide-pilcrow': Pilcrow,
  'i-lucide-plus': Plus,
  'i-lucide-quote': Quote,
  'i-lucide-rectangle-ellipsis': RectangleEllipsis,
  'i-lucide-redo-2': Redo2,
  'i-lucide-rows-2': Rows2,
  'i-lucide-rows-3': Rows3,
  'i-lucide-sigma': Sigma,
  'i-lucide-sliders-horizontal': SlidersHorizontal,
  'i-lucide-square-check': SquareCheck,
  'i-lucide-square-dashed': SquareDashed,
  'i-lucide-square-pen': SquarePen,
  'i-lucide-star': Star,
  'i-lucide-strikethrough': Strikethrough,
  'i-lucide-tags': Tags,
  'i-lucide-text': Text,
  'i-lucide-trash-2': Trash2,
  'i-lucide-type': Type,
  'i-lucide-underline': Underline,
  'i-lucide-undo-2': Undo2,
  'i-lucide-upload': Upload,
  'i-lucide-x': X,
}

const AnyLucideIcon = lazy(() => import('./AnyLucideIcon'))

export interface IconProps {
  name: string
  className?: string
}

/**
 * Decorative icon. Names outside {@link ICONS} come from form authors (`leadingIcon`…): the full
 * Lucide set is then loaded on demand.
 */
export const Icon = ({ name, className = 'size-4 shrink-0' }: IconProps) => {
  const isHydrated = useIsHydrated()
  const Known = ICONS[name]
  if (Known) return <Known className={className} aria-hidden="true" />
  // Suspending on the server would make React discard its HTML.
  if (!isHydrated) return null

  return (
    <Suspense fallback={null}>
      <AnyLucideIcon name={name} className={className} />
    </Suspense>
  )
}
