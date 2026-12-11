param(
  [string]$CsvPath = (Join-Path $PSScriptRoot '..\.local\imports\ExportsOrdersJob_export20261203-2-yxyk81.csv')
)
$ErrorActionPreference = 'Stop'
$allowedStatuses = @('Order Ready for Pickup', 'Waiting for Garments', 'In Production', 'EMB - In Production')
$cutoff = [datetime]::new(2026, 12, 3)
$pickupCutoff = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([datetime]::UtcNow, 'Pacific Standard Time').Date.AddDays(-7)
$rows = @(Import-Csv -LiteralPath $CsvPath -WarningAction SilentlyContinue)
foreach ($column in @('Invoice #', 'Production Due Date', 'Invoice Status', 'Customer Full Name')) {
  if ($rows.Count -eq 0 -or $column -notin $rows[0].PSObject.Properties.Name) { throw "Missing CSV column: $column" }
}
$orders = @(foreach ($row in $rows) {
  $dueDate = [datetime]::MinValue
  $validDate = [datetime]::TryParseExact($row.'Production Due Date', 'yyyy-MM-dd', [cultureinfo]::InvariantCulture, [Globalization.DateTimeStyles]::None, [ref]$dueDate)
  $rowCutoff = if ($row.'Invoice Status' -ceq 'Order Ready for Pickup') { $pickupCutoff } else { $cutoff }
  if ($validDate -and $dueDate -ge $rowCutoff -and $row.'Invoice Status' -cin $allowedStatuses) {
    if ($row.'Invoice #' -notmatch '^\d+$') { throw 'Invalid invoice number in selected order' }
    [pscustomobject]@{ invoice = $row.'Invoice #'; status = $row.'Invoice Status'; productionDueDate = $dueDate.ToString('yyyy-MM-dd'); customerName = $row.'Customer Full Name' }
  }
})
if (@($orders | Group-Object invoice | Where-Object Count -gt 1).Count) { throw 'Duplicate invoice numbers in selected orders' }
$orders = @($orders | Sort-Object @{ Expression = { [array]::IndexOf($allowedStatuses, $_.status) } }, @{ Expression = { [long]$_.invoice } })
$outputPath = Join-Path $PSScriptRoot '..\content\order-status.json'
ConvertTo-Json -InputObject $orders -Depth 3 | Set-Content -LiteralPath $outputPath -Encoding utf8NoBOM
Write-Output "Imported $($orders.Count) customer-safe order statuses."
