# ACTUS OnRamp UI Design Reference

## Design System Overview

### Color Palette

#### Primary Colors
- **Accent**: `#0f766e` (Teal Green)
- **Accent Strong**: `#0a4f49` (Dark Teal)
- **Gradients**: Linear gradients using accent colors for visual depth

#### Semantic Colors
- **Success**: `#16a34a` (Green) - For validation passed, positive states
- **Warning**: `#ea580c` (Orange) - For preview/non-critical states
- **Error**: `#dc2626` (Red) - For validation failures, errors

#### Neutral Colors
- **Background**: `#f8fafb` (Light gray)
- **Panel**: `#ffffff` (White)
- **Text**: `#0f172a` (Dark slate)
- **Muted**: `#64748b` (Gray)
- **Border**: `#e2e8f0` (Light border)

### Typography

```
Headlines:
- h1: 32px, weight 800, line-height 1.2
- h2: 24px, weight 700, line-height 1.3
- h3: 18px, weight 700, line-height 1.4

Body Text:
- Default: 14px, weight 400, line-height 1.6
- Small: 12px, weight 400, color: var(--muted)
- Label: 14px, weight 600, margin-bottom 6px
```

### Spacing Scale

```
- 4px (gap-sm)
- 6px (field-grid, badges)
- 8px (label-bottom, pill padding)
- 10px (button-padding, input-padding)
- 12px (stack default, card gaps)
- 16px (nav-gap, heading spacing)
- 18px (app-main)
- 20px (field-grid, card default)
- 24px (section padding, card padding)
- 32px+ (page-level margins)
```

### Shadow System

```
Small Shadow (cards at rest):
- box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05)

Medium Shadow (cards on hover):
- box-shadow: 0 15px 50px rgba(15, 23, 42, 0.08)

Button Shadow:
- box-shadow: 0 8px 16px rgba(15, 118, 110, 0.2)

Button Hover:
- box-shadow: 0 12px 24px rgba(15, 118, 110, 0.3)
```

### Border Radius

```
- Buttons: 10px
- Inputs: 10px
- Cards: 16px
- Radio Options: 10px
- Step Tiles: 12px
- Tables: 12px
```

## Component Specifications

### Buttons

**Primary Button**
- Background: Gradient (accent → accent-strong)
- Color: White
- Padding: 10px 18px
- Font: 14px, weight 600
- Border-radius: 10px
- Shadow: 0 8px 16px rgba(15, 118, 110, 0.2)
- Hover: translateY(-2px), shadow elevation
- Disabled: opacity 0.5

**Secondary Button**
- Background: White
- Border: 2px solid accent
- Color: Accent
- Same padding and radius
- Shadow: None
- Hover: Light background tint

### Form Fields

**Text Inputs, Textareas, Selects**
- Border: 1.5px solid border-color
- Border-radius: 10px
- Background: #f8fafc
- Padding: 10px 12px
- Font: 14px, inherit family
- Focus: Border becomes accent color, background white
- Focus Ring: 3px box-shadow with 0.1 opacity accent

**File Inputs**
- Border: 2px dashed border-color
- Padding: 16px
- Cursor: pointer

### Radio Options

- Display: Flex, gap 10px, padding 12px
- Border: 1px solid border-color
- Border-radius: 10px
- Background: transparent
- Hover: Border becomes accent, light background tint
- Transition: all 0.2s ease

### Step Tiles

- Padding: 16px
- Border: 2px solid border-color
- Border-radius: 12px
- Background: Linear gradient (light background)
- Cursor: pointer
- Text-align: center

**Hover State:**
- Border-color: accent
- Background: Light accent tint

**Active State:**
- Border-color: accent
- Background: Gradient (accent → accent-strong)
- Color: White

**Number Circle:**
- Width/Height: 32px
- Border-radius: 50%
- Background: Gradient (accent → accent-strong)
- Color: White
- Font-weight: 700
- Margin: 0 auto 8px

### Cards

- Background: White
- Border: 1px solid border-color
- Border-radius: 16px
- Padding: 24px
- Box-shadow: Small shadow (at rest)
- Transition: all 0.2s ease
- Hover: Box-shadow increases, border tints accent

### Tables

**Header Row (th)**
- Background: Linear gradient (light grays)
- Font-weight: 700
- Position: sticky
- Top: 0
- Z-index: 10

**Body Rows (td)**
- Padding: 12px 14px
- Border-bottom: 1px solid border-color
- Hover: Light accent background

## Layout

### Page Container
- Max-width: 1200px
- Margin: 0 auto
- Padding: 32px 24px 64px (desktop)
- Padding: 20px 16px 48px (mobile)

### Header
- Display: Flex
- Justify-content: space-between
- Align-items: center
- Margin-bottom: 40px
- Padding-bottom: 16px
- Border-bottom: 1px solid border-color

### Navigation
- Display: Flex
- Gap: 8px
- Font-size: 14px
- Font-weight: 500

### Step Stack
- Display: Grid
- Grid-template-columns: repeat(auto-fit, minmax(140px, 1fr))
- Gap: 12px
- Responsive: Single column on mobile

### Field Grid
- Display: Grid
- Grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))
- Gap: 20px

## Responsive Breakpoints

```
Mobile (max-width: 768px):
- App shell padding: 20px 16px 48px
- Section title: Column layout
- Stepper: Single column
- Full-width buttons
```

## Status Indicators

### Success State
- Border-color: var(--success) or rgba(22, 163, 74, 0.2)
- Background: rgba(22, 163, 74, 0.05)
- Icon: ✓
- Text-color: var(--success)

### Error State
- Border-color: var(--error) or rgba(220, 38, 38, 0.2)
- Background: rgba(220, 38, 38, 0.05)
- Icon: ⚠️
- Text-color: var(--error)

### Warning State
- Border-color: var(--warning) or rgba(234, 88, 12, 0.2)
- Background: rgba(234, 88, 12, 0.05)
- Icon: ⚠️
- Text-color: var(--warning)

## Animation & Transitions

- Default duration: 0.2s
- Default easing: ease
- Button hover: translateY(-2px)
- Focus transitions: 0.2s ease
- Card transitions: all 0.2s ease

## Accessibility Features

- Focus rings: 3px box-shadow at 0.1 opacity
- Color contrast: WCAG AA compliant
- Semantic HTML: Proper heading hierarchy
- Labels: Properly associated with inputs
- Error messages: Color + text redundancy
- Keyboard navigation: Tab order preserved

## Dark Mode Considerations

The current design uses a light theme. For future dark mode support:
- Primary colors remain the same
- Backgrounds: Invert to dark variants
- Text: Invert to light variants
- Borders: Adjust opacity/lightness
- Shadows: Adjust blur and spread
