# DESIGN_SYSTEM.md — test-me

## Colour Tokens

### Dark Mode (Primary Academy & Stage)
| Role | Token | HEX |
|---|---|---|
| Main background | `--tm-bg` | `#080A10` |
| Sidebar | `--tm-sidebar` | `#10131D` |
| Card surface | `--tm-surface` | `#171B27` |
| Elevated surface | `--tm-elevated` | `#202536` |
| Primary | `--tm-primary` | `#7957FF` |
| Secondary | `--tm-secondary` | `#B59BFF` |
| AI intelligence | `--tm-cyan` | `#52D6FF` |
| Positive performance | `--tm-mint` | `#56E6AD` |
| Highlights | `--tm-gold` | `#F5C879` |
| Warning | `--tm-amber` | `#FFAF45` |
| Error / Coral | `--tm-coral` | `#FF647C` |
| Primary text | `--tm-text` | `#F8F9FC` |
| Secondary text | `--tm-muted` | `#A6AABD` |

### Light Mode (High-readability Review / Print)
| Role | HEX |
|---|---|
| Background | `#F6F7FB` |
| Surface | `#FFFFFF` |
| Primary | `#592CE5` |
| Secondary | `#EADFFF` |
| Accent | `#FF867F` |
| Text | `#24182D` |
| Border | `#E5E7EF` |

## Typography
- **Interface:** `Geist Sans` (`--font-sans`)
- **Headlines:** `Manrope` (`--font-display`)
- **Editorial accents:** `Instrument Serif` (`--font-serif`)
- **Timers & metrics:** `Geist Mono` (`--font-mono`, `font-variant-numeric: tabular-nums`)

## Spacing & Radii
- Base grid: `8px` spacing scale
- Cards: `16px–24px` radius (`rounded-2xl` / `rounded-3xl`)
- Inputs: `12px` radius (`rounded-xl`)
- Buttons: `12px–16px` radius (`rounded-xl` / `rounded-2xl`)
- Borders: `1px solid rgba(248, 249, 252, 0.09)`

## Motion Durations
- Page transition: `280ms` fade + translateY
- Sidebar expansion: `320ms` spring
- Button / Card hover: `150ms–180ms`
- Charts: `800ms` path reveal (disabled when `prefers-reduced-motion: reduce` or user Reduced Motion toggle is enabled)
