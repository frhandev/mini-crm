[CmdletBinding()]
param(
    [switch]$FunctionsOnly
)

$ErrorActionPreference = "Stop"

$root = "https://localhost:7080/api"
$script:passed = 0

function Invoke-QuotationCheck {
    param(
        $Session,
        [string]$Method,
        [string]$Path,
        [int]$Expected,
        $Body = $null,
        $Headers = @{}
    )

    # Prevent headers from leaking between requests.

    $Session.Headers.Remove("X-CSRF-TOKEN") | Out-Null
    $Session.Headers.Remove("If-Match") | Out-Null

    $options = @{
        Uri                = "$root$Path"
        Method             = $Method
        WebSession         = $Session
        Headers            = $Headers
        UseBasicParsing    = $true
        MaximumRedirection = 0
        TimeoutSec         = 30
    }

    if ($null -ne $Body) {
        $options.ContentType = "application/json; charset=utf-8"

        $json = $Body | ConvertTo-Json -Depth 6 -Compress
        $options.Body = [Text.Encoding]::UTF8.GetBytes($json)
    }

    $response = $null

    try {
        $response = Invoke-WebRequest @options
        $actual = [int]$response.StatusCode
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        $actual = [int]$_.Exception.Response.StatusCode
    }

    if ($actual -ne $Expected) {
        throw "$Method $Path expected $Expected, got $actual"
    }

    $script:passed++

    Write-Host "PASS: $Method $Path [$actual]" `
        -ForegroundColor Green

    return $response
}

function Assert-QuotationResult {
    param(
        [string]$Name,
        [bool]$Condition
    )

    if (-not $Condition) {
        throw "FAIL: $Name"
    }

    $script:passed++

    Write-Host "PASS: $Name" -ForegroundColor Green
}

function Connect-QuotationTest {
    param(
        $Session,
        [string]$Email
    )

    $csrf = Invoke-QuotationCheck `
        $Session GET "/auth/csrf" 200

    $token = ($csrf.Content | ConvertFrom-Json).token

    $secret = Read-Host `
        "Password for $Email" `
        -AsSecureString

    $login = @{
        email    = $Email
        password = [Net.NetworkCredential]::new(
            "",
            $secret
        ).Password
    }

    $null = Invoke-QuotationCheck `
        $Session POST "/auth/login" 200 `
        $login @{ "X-CSRF-TOKEN" = $token }
}

if ($FunctionsOnly) {
    return
}

$sales = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession

$admin = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession

$path = "/quotations"

$missingId = [guid]::NewGuid().ToString()
$emptyId = [guid]::Empty.ToString()

# Anonymous access.

$null = Invoke-QuotationCheck `
    $sales GET $path 401

$null = Invoke-QuotationCheck `
    $sales GET "$path/$missingId" 401

# Development accounts.

Connect-QuotationTest $sales "mert@example.com"
Connect-QuotationTest $admin "selin@example.com"

# Default listing.

$response = Invoke-QuotationCheck `
    $sales GET $path 200

$data = $response.Content | ConvertFrom-Json

Assert-QuotationResult "Default page" `
($data.page -eq 1)

Assert-QuotationResult "Default page size" `
($data.pageSize -eq 20)

Assert-QuotationResult "Items collection" `
($data.items -is [array])

Assert-QuotationResult "Valid total count" `
($null -ne $data.totalCount -and $data.totalCount -ge 0)

Assert-QuotationResult "Correct page count" `
($data.totalPages -eq [Math]::Ceiling(
        $data.totalCount / 20.0
    ))

# Admin access.

$null = Invoke-QuotationCheck `
    $admin GET $path 200

# Valid status filters.

foreach ($status in @(
        "Draft",
        "Sent",
        "Accepted",
        "Rejected"
    )) {
    $r = Invoke-QuotationCheck `
        $sales GET "${path}?status=$status" 200

    $result = $r.Content | ConvertFrom-Json

    $wrong = @(
        $result.items |
        Where-Object { $_.status -cne $status }
    )

    Assert-QuotationResult `
        "Status filter $status" `
    ($wrong.Count -eq 0)
}

# Valid ordering.

foreach ($order in @("newest", "oldest")) {
    $r = Invoke-QuotationCheck `
        $sales GET "${path}?sortOrder=$order&pageSize=6" 200

    $result = $r.Content | ConvertFrom-Json

    Assert-QuotationResult `
        "Page size for $order" `
    ($result.pageSize -eq 6 -and
        $result.items.Count -le 6)

    for ($i = 1; $i -lt $result.items.Count; $i++) {
        $previous = [DateTimeOffset]::Parse(
            $result.items[$i - 1].createdAt
        )

        $current = [DateTimeOffset]::Parse(
            $result.items[$i].createdAt
        )

        if ($previous -eq $current) {
            $validOrder = [string]::CompareOrdinal(
                [string]$result.items[$i - 1].id,
                [string]$result.items[$i].id
            ) -lt 0
        }
        elseif ($order -eq "newest") {
            $validOrder = $previous -gt $current
        }
        else {
            $validOrder = $previous -lt $current
        }

        Assert-QuotationResult `
            "Ordering $order at index $i" `
            $validOrder
    }
}

# Unknown customer must produce an empty page.

$r = Invoke-QuotationCheck `
    $sales GET "${path}?customerId=$missingId" 200

$empty = $r.Content | ConvertFrom-Json

Assert-QuotationResult "Empty customer result" `
($empty.items.Count -eq 0 -and
    $empty.totalCount -eq 0 -and
    $empty.totalPages -eq 0)

# Large page number must not overflow.

$r = Invoke-QuotationCheck `
    $sales GET "${path}?page=2147483647&pageSize=100" 200

$largePage = $r.Content | ConvertFrom-Json

Assert-QuotationResult "Large page is empty" `
($largePage.items.Count -eq 0)

# Invalid query parameters.

$invalidQueries = @(
    "page=0",
    "page=-1",
    "page=abc",
    "pageSize=0",
    "pageSize=101",
    "sortOrder=random",
    "status=Pending",
    "status=0",
    "customerId=invalid",
    "customerId=$emptyId",
    "search=$('x' * 51)"
)

foreach ($query in $invalidQueries) {
    $null = Invoke-QuotationCheck `
        $sales GET "${path}?$query" 400
}

# Invalid and missing quotation IDs.

$null = Invoke-QuotationCheck `
    $sales GET "$path/not-a-guid" 400

$null = Invoke-QuotationCheck `
    $sales GET "$path/$emptyId" 400

$null = Invoke-QuotationCheck `
    $sales GET "$path/$missingId" 404

# Non-empty data checks.

if ($data.items.Count -gt 0) {
    $first = $data.items[0]

    $detail = Invoke-QuotationCheck `
        $sales GET "$path/$($first.id)" 200

    $record = $detail.Content | ConvertFrom-Json

    Assert-QuotationResult "Detail ID" `
    ($record.id -eq $first.id)

    Assert-QuotationResult "Reference consistency" `
    ($record.reference -ceq $first.reference)

    Assert-QuotationResult "Customer consistency" `
    ($record.customerId -eq $first.customerId)

    Assert-QuotationResult "Items returned" `
    ($record.items -is [array])

    Assert-QuotationResult "ETag format" `
    ($detail.Headers["ETag"] -match `
            '^"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"$')

    Assert-QuotationResult "Version hidden from JSON" `
    ($record.PSObject.Properties.Name -notcontains "version")

    $expectedTotal = [decimal]0

    foreach ($item in $record.items) {
        $amount = [decimal]$item.quantity *
        [decimal]$item.unitPrice

        $expectedTotal += [decimal]::Round(
            $amount,
            2,
            [MidpointRounding]::AwayFromZero
        )
    }

    Assert-QuotationResult "Calculated total" `
    ($null -ne $record.totalAmount -and
        [decimal]$record.totalAmount -eq $expectedTotal)

    Assert-QuotationResult "List and detail total consistency" `
    ($null -ne $first.totalAmount -and
        [decimal]$first.totalAmount -eq $expectedTotal)

    $term = [Uri]::EscapeDataString(
        $first.reference.ToLowerInvariant()
    )

    $search = Invoke-QuotationCheck `
        $sales GET "${path}?search=$term" 200

    $matches = $search.Content | ConvertFrom-Json

    Assert-QuotationResult "Case-insensitive search" `
    ($matches.items.id -contains $first.id)

    $filtered = Invoke-QuotationCheck `
        $sales GET "${path}?customerId=$($first.customerId)" 200

    $customerRows = $filtered.Content | ConvertFrom-Json

    $wrongCustomer = @(
        $customerRows.items |
        Where-Object {
            $_.customerId -ne $first.customerId
        }
    )

    Assert-QuotationResult "Customer filter" `
    ($customerRows.items.Count -gt 0 -and
        $wrongCustomer.Count -eq 0)

    $adminDetail = Invoke-QuotationCheck `
        $admin GET "$path/$($first.id)" 200

    Assert-QuotationResult "Stable ETag across readers" `
    ($adminDetail.Headers["ETag"] -eq
        $detail.Headers["ETag"])
}
else {
    Write-Warning (
        "No quotations found. Detail, ETag, monetary, " +
        "positive search and data-dependent checks skipped."
    )
}

Write-Host ""
Write-Host "Passed checks: $script:passed" `
    -ForegroundColor Green

Write-Host "Quotation read checks completed." `
    -ForegroundColor Green