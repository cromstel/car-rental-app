$ErrorActionPreference = 'Stop'
$root = 'K:\car-rental-app'

function Replace-InFile {
  param([string]$RelPath, [string]$Old, [string]$New)
  $path = Join-Path $root $RelPath
  if (-not (Test-Path $path)) { Write-Output "MISSING: $RelPath"; return }
  $content = Get-Content -Raw -LiteralPath $path
  if (-not $content.Contains($Old)) { Write-Output "NO-MATCH in ${RelPath}: $($Old.Substring(0,[Math]::Min(60,$Old.Length)))"; return }
  $content = $content.Replace($Old, $New)
  Set-Content -LiteralPath $path -Value $content -NoNewline -Encoding utf8
  Write-Output "OK: $RelPath"
}

# --- Tabs: square edges, wrap instead of clip, roomier height ---
Replace-InFile 'src\components\ui\tabs.tsx' `
  "'inline-flex h-9 w-fit items-center justify-center rounded-lg bg-muted p-1'" `
  "'inline-flex min-h-9 h-auto w-fit items-center justify-center bg-muted p-1'"

Replace-InFile 'src\components\ui\tabs.tsx' `
  "'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] outline-none'" `
  "'inline-flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-center text-sm font-medium leading-tight transition-[color,box-shadow] outline-none'"

# --- Button: square edges (CTA buttons) ---
Replace-InFile 'src\components\ui\button.tsx' `
  "'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'" `
  "'inline-flex items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'"

Replace-InFile 'src\components\ui\button.tsx' `
  "sm: 'h-9 rounded-md px-3'," `
  "sm: 'h-9 px-3',"

Replace-InFile 'src\components\ui\button.tsx' `
  "lg: 'h-11 rounded-md px-8'," `
  "lg: 'h-11 px-8',"

# --- Badge ---
Replace-InFile 'src\components\ui\badge.tsx' `
  "'inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 gap-1 [&>svg]:size-3 transition-colors'" `
  "'inline-flex items-center justify-center border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 gap-1 [&>svg]:size-3 transition-colors'"

# --- Dialog ---
Replace-InFile 'src\components\ui\dialog.tsx' `
  "'fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border border-border bg-background p-6 shadow-lg sm:max-w-lg'" `
  "'fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 border border-border bg-background p-6 shadow-lg sm:max-w-lg'"

# --- Textarea ---
Replace-InFile 'src\components\ui\textarea.tsx' `
  "'flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none transition-colors'" `
  "'flex min-h-16 w-full border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none transition-colors'"

# --- Select: full-width trigger, square dropdown ---
Replace-InFile 'src\components\ui\select.tsx' `
  "'flex w-fit items-center justify-between gap-2 rounded-none border border-input bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs outline-none transition-colors'" `
  "'flex w-full items-center justify-between gap-2 border border-input bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs outline-none transition-colors'"

Replace-InFile 'src\components\ui\select.tsx' `
  "'data-[size=default]:h-14 data-[size=sm]:h-8'" `
  "'data-[size=default]:h-10 data-[size=sm]:h-8'"

Replace-InFile 'src\components\ui\select.tsx' `
  "'relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md" `
  "'relative z-50 max-h-96 min-w-[8rem] overflow-hidden border bg-popover text-popover-foreground shadow-md"

Replace-InFile 'src\components\ui\select.tsx' `
  "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm" `
  "relative flex w-full cursor-default items-center gap-2 py-1.5 pr-8 pl-2 text-sm"

# --- Dropdown menu ---
Replace-InFile 'src\components\ui\dropdown-menu.tsx' `
  "'z-50 min-w-[8rem] overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md'" `
  "'z-50 min-w-[8rem] overflow-hidden border border-border bg-popover p-1 text-popover-foreground shadow-md'"

Replace-InFile 'src\components\ui\dropdown-menu.tsx' `
  "'z-50 min-w-[8rem] overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg'" `
  "'z-50 min-w-[8rem] overflow-hidden border border-border bg-popover p-1 text-popover-foreground shadow-lg'"

Replace-InFile 'src\components\ui\dropdown-menu.tsx' `
  "rounded-sm px-2 py-1.5 text-sm" `
  "px-2 py-1.5 text-sm"

Replace-InFile 'src\components\ui\dropdown-menu.tsx' `
  "rounded-sm py-1.5 pr-2 pl-8 text-sm" `
  "py-1.5 pr-2 pl-8 text-sm"

# --- Checkbox ---
Replace-InFile 'src\components\ui\checkbox.tsx' `
  "'peer size-4 shrink-0 rounded-[4px] border border-input shadow-xs outline-none transition-shadow'" `
  "'peer size-4 shrink-0 border border-input shadow-xs outline-none transition-shadow'"

# --- Card ---
Replace-InFile 'src\components\ui\card.tsx' `
  "'rounded-xl border border-border bg-card text-card-foreground shadow-sm'" `
  "'border border-border bg-card text-card-foreground shadow-sm'"

# --- Pricing page panels: square notice boxes ---
Replace-InFile 'src\components\dashboard\PricingFeesPanel.tsx' `
  'className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm"' `
  'className="border border-warning/40 bg-warning/10 p-3 text-sm"'

Replace-InFile 'src\components\dashboard\DiscountTiersPanel.tsx' `
  'className="rounded-md border border-border bg-muted/40 p-3 text-sm"' `
  'className="border border-border bg-muted/40 p-3 text-sm"'

# --- Pricing page: let tabs use full width so labels are never clipped ---
Replace-InFile 'src\app\admin\(dashboard)\pricing\page.tsx' `
  '<TabsList className="grid w-full grid-cols-3 lg:w-[450px]">' `
  '<TabsList className="grid w-full grid-cols-1 sm:grid-cols-3">'

# --- Users page: RBAC Role -> User Role ---
Replace-InFile 'src\app\admin\(dashboard)\users\page.tsx' `
  '<FormLabel>RBAC Role</FormLabel>' `
  '<FormLabel>User Role</FormLabel>'

Write-Output '--- DONE ---'
