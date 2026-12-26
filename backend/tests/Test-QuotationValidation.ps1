
[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

$backend = Split-Path -Parent $PSScriptRoot

$application = Join-Path $backend `
    "MiniCrm.Application\MiniCrm.Application.csproj"

if (-not (Test-Path -LiteralPath $application)) {
    throw "Application project not found."
}

$temp = Join-Path ([System.IO.Path]::GetTempPath()) `
    ("mini-crm-validation-" + [Guid]::NewGuid().ToString("N"))

New-Item -ItemType Directory -Path $temp | Out-Null

$utf8 = New-Object System.Text.UTF8Encoding($false)

$projectReference = [System.Security.SecurityElement]::Escape(
    $application
)

$project = @"
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net10.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
  <ItemGroup>
    <ProjectReference Include="$projectReference" />
  </ItemGroup>
</Project>
"@

$source = @'
using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using MiniCrm.Application.Quotations;
using MiniCrm.Domain.Entities;
using MiniCrm.Domain.Enums;

var passed = 0;
var failed = 0;

bool Valid(object value)
{
    var results = new List<ValidationResult>();

    return Validator.TryValidateObject(
        value,
        new ValidationContext(value),
        results,
        validateAllProperties: true);
}

bool ValidWrite(QuotationWriteRequest request)
{
    return Valid(request) &&
        request.Items is not null &&
        request.Items.All(item =>
            item is not null && Valid(item));
}

void Check(string name, bool condition)
{
    if (condition)
    {
        passed++;
        Console.WriteLine($"PASS: {name}");
    }
    else
    {
        failed++;
        Console.WriteLine($"FAIL: {name}");
    }
}

QuotationItemRequest Item(
    string description = "Laptop",
    decimal quantity = 1m,
    decimal? price = 100m)
{
    return new QuotationItemRequest
    {
        Description = description,
        Quantity = quantity,
        UnitPrice = price
    };
}

var customerId = Guid.NewGuid();

QuotationWriteRequest Write(
    List<QuotationItemRequest?>? items)
{
    return new QuotationWriteRequest
    {
        CustomerId = customerId,
        Items = items
    };
}

Check("QV-01 Valid request",
    ValidWrite(Write(new() { Item() })));

Check("QV-02 Empty customer ID",
    !ValidWrite(new QuotationWriteRequest
    {
        CustomerId = Guid.Empty,
        Items = new()
    }));

Check("QV-03 Empty draft",
    ValidWrite(Write(new())));

Check("QV-04 Null items",
    !ValidWrite(Write(null)));

Check("QV-05 Null item",
    !ValidWrite(Write(new() { null })));

Check("QV-06 Empty description",
    !Valid(Item(description: "")));

Check("QV-07 Whitespace description",
    !Valid(Item(description: "   ")));

Check("QV-08 Description normalization",
    Item(description: " Laptop ").Description == "Laptop");

Check("QV-09 Description length",
    !Valid(Item(description: new string('x', 501))));

Check("QV-10 Null character",
    !Valid(Item(description: "Laptop\0")));

Check("QV-11 Zero quantity",
    !Valid(Item(quantity: 0m)));

Check("QV-12 Negative quantity",
    !Valid(Item(quantity: -1m)));

Check("QV-13 Quantity lower boundary",
    Valid(Item(quantity: 0.001m)));

Check("QV-14 Quantity upper boundary",
    Valid(Item(quantity: 999999.999m)));

Check("QV-15 Quantity overflow",
    !Valid(Item(quantity: 1000000m)));

Check("QV-16 Quantity precision",
    !Valid(Item(quantity: 1.0001m)));

Check("QV-17 Zero price",
    Valid(Item(price: 0m)));

Check("QV-18 Null price",
    !Valid(Item(price: null)));

Check("QV-19 Negative price",
    !Valid(Item(price: -1m)));

Check("QV-20 Price upper boundary",
    Valid(Item(price: 999999999.99m)));

Check("QV-21 Price overflow",
    !Valid(Item(price: 1000000000m)));

Check("QV-22 Price precision",
    !Valid(Item(price: 1.001m)));

Check("QV-23 Nested invalid item",
    !ValidWrite(Write(new()
    {
        Item(),
        Item(quantity: 0m)
    })));

var missingPrice =
    JsonSerializer.Deserialize<QuotationItemRequest>(
        """{"Description":"Laptop","Quantity":1}""");

Check("QV-24 Missing JSON price",
    missingPrice is not null && !Valid(missingPrice));

var missingItems =
    JsonSerializer.Deserialize<QuotationWriteRequest>(
        $$"""{"CustomerId":"{{customerId}}"}""");

Check("QV-25 Missing JSON items",
    missingItems is not null && !ValidWrite(missingItems));

Check("QV-26 Default list query",
    Valid(new QuotationListQuery()));

Check("QV-27 Valid status",
    Valid(new QuotationListQuery { Status = "Draft" }));

Check("QV-28 Invalid status",
    !Valid(new QuotationListQuery { Status = "Pending" }));

Check("QV-29 Numeric status",
    !Valid(new QuotationListQuery { Status = "0" }));

Check("QV-30 Invalid page",
    !Valid(new QuotationListQuery { Page = 0 }));

Check("QV-31 Invalid page size",
    !Valid(new QuotationListQuery { PageSize = 101 }));

Check("QV-32 Invalid sort order",
    !Valid(new QuotationListQuery { SortOrder = "random" }));

Check("QV-33 Empty customer filter",
    !Valid(new QuotationListQuery
    {
        CustomerId = Guid.Empty
    }));

Check("QV-34 Search length",
    !Valid(new QuotationListQuery
    {
        Search = new string('x', 51)
    }));

Check("QV-35 Search null character",
    !Valid(new QuotationListQuery
    {
        Search = "QUO\0"
    }));

// Financial policy tests.

Check("QM-01 Minimum quantity",
    QuotationMoney.IsValidQuantity(0.001m));

Check("QM-02 Maximum quantity",
    QuotationMoney.IsValidQuantity(999999.999m));

Check("QM-03 Quantity below minimum",
    !QuotationMoney.IsValidQuantity(0.000m));

Check("QM-04 Quantity above maximum",
    !QuotationMoney.IsValidQuantity(1000000m));

Check("QM-05 Invalid quantity precision",
    !QuotationMoney.IsValidQuantity(1.0001m));

Check("QM-06 Zero unit price",
    QuotationMoney.IsValidUnitPrice(0m));

Check("QM-07 Maximum unit price",
    QuotationMoney.IsValidUnitPrice(999999999.99m));

Check("QM-08 Negative unit price",
    !QuotationMoney.IsValidUnitPrice(-0.01m));

Check("QM-09 Invalid price precision",
    !QuotationMoney.IsValidUnitPrice(1.001m));

Check("QM-10 Price above maximum",
    !QuotationMoney.IsValidUnitPrice(1000000000m));

Check("QM-11 Basic line calculation",
    QuotationMoney.CalculateLineAmount(2m, 15000m)
        == 30000m);

Check("QM-12 Fractional quantity",
    QuotationMoney.CalculateLineAmount(1.5m, 100m)
        == 150m);

Check("QM-13 Half-up rounding",
    QuotationMoney.CalculateLineAmount(1.005m, 1m)
        == 1.01m);

Check("QM-14 Round down below midpoint",
    QuotationMoney.CalculateLineAmount(1.004m, 1m)
        == 1.00m);

Check("QM-15 Zero amount",
    QuotationMoney.CalculateLineAmount(100m, 0m)
        == 0m);

Check("QM-16 Maximum valid amount",
    QuotationMoney.IsValidAmount(999999999.99m));

Check("QM-17 Amount above maximum",
    !QuotationMoney.IsValidAmount(1000000000m));

Check("QM-18 Negative amount",
    !QuotationMoney.IsValidAmount(-0.01m));

Check("QM-19 Round each line before summation",
    QuotationMoney.CalculateLineAmount(1.005m, 1m)
    + QuotationMoney.CalculateLineAmount(1.005m, 1m)
        == 2.02m);

Check("QM-20 Aggregate amount overflow",
    !QuotationMoney.IsValidAmount(
        QuotationMoney.CalculateLineAmount(1m, 600000000m)
        + QuotationMoney.CalculateLineAmount(1m, 600000000m)
    ));

Check("QM-21 Line amount overflow",
    !QuotationMoney.IsValidAmount(
        QuotationMoney.CalculateLineAmount(2m, 999999999.99m)
    ));

Check("QM-22 Empty quotation total",
    QuotationMoney.IsValidAmount(0m));

Check("QM-23 Exact aggregate boundary",
    QuotationMoney.IsValidAmount(
        999999999.98m + 0.01m
    ));

Check("QM-24 Aggregate boundary exceeded",
    !QuotationMoney.IsValidAmount(
        999999999.99m + 0.01m
    ));

// Quotation lifecycle tests.

QuotationItem LifecycleItem(
    string description = "Laptop",
    decimal quantity = 1m,
    decimal price = 100m)
{
    return new QuotationItem
    {
        Description = description,
        Quantity = quantity,
        UnitPrice = price,
        Position = 0
    };
}

QuotationTransitionError Transition(
    QuotationStatus current,
    QuotationStatus target,
    bool archived = false,
    QuotationItem[]? items = null)
{
    return QuotationLifecycle.ValidateTransition(
        current,
        target,
        archived,
        items ?? new[] { LifecycleItem() }
    );
}

var draft = QuotationStatus.Draft;
var sent = QuotationStatus.Sent;
var accepted = QuotationStatus.Accepted;
var rejected = QuotationStatus.Rejected;

var allowed = QuotationTransitionError.None;
var invalid = QuotationTransitionError.InvalidTransition;

// Complete state transition matrix.

Check("QL-01 Draft to Draft",
    Transition(draft, draft) == invalid);

Check("QL-02 Draft to Sent",
    Transition(draft, sent) == allowed);

Check("QL-03 Draft to Accepted",
    Transition(draft, accepted) == invalid);

Check("QL-04 Draft to Rejected",
    Transition(draft, rejected) == invalid);

Check("QL-05 Sent to Draft",
    Transition(sent, draft) == invalid);

Check("QL-06 Sent to Sent",
    Transition(sent, sent) == invalid);

Check("QL-07 Sent to Accepted",
    Transition(sent, accepted) == allowed);

Check("QL-08 Sent to Rejected",
    Transition(sent, rejected) == allowed);

Check("QL-09 Accepted to Draft",
    Transition(accepted, draft) == invalid);

Check("QL-10 Accepted to Sent",
    Transition(accepted, sent) == invalid);

Check("QL-11 Accepted to Accepted",
    Transition(accepted, accepted) == invalid);

Check("QL-12 Accepted to Rejected",
    Transition(accepted, rejected) == invalid);

Check("QL-13 Rejected to Draft",
    Transition(rejected, draft) == invalid);

Check("QL-14 Rejected to Sent",
    Transition(rejected, sent) == invalid);

Check("QL-15 Rejected to Accepted",
    Transition(rejected, accepted) == invalid);

Check("QL-16 Rejected to Rejected",
    Transition(rejected, rejected) == invalid);

// Customer eligibility.

Check("QL-17 Archived customer blocks sending",
    Transition(draft, sent, archived: true)
        == QuotationTransitionError.ArchivedCustomer);

Check("QL-18 Archived customer allows acceptance",
    Transition(sent, accepted, archived: true)
        == allowed);

Check("QL-19 Archived customer allows rejection",
    Transition(sent, rejected, archived: true)
        == allowed);

// Sending requirements.

Check("QL-20 Empty draft cannot be sent",
    Transition(
        draft,
        sent,
        items: Array.Empty<QuotationItem>()
    ) == QuotationTransitionError.EmptyQuotation);

Check("QL-21 Empty description",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(description: "") }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-22 Whitespace description",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(description: "   ") }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-23 Invalid quantity",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(quantity: 0m) }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-24 Invalid price",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(price: -1m) }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-25 Zero-price item allowed",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(price: 0m) }
    ) == allowed);

Check("QL-26 Invalid quantity precision",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(quantity: 1.0001m) }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-27 Invalid price precision",
    Transition(
        draft,
        sent,
        items: new[] { LifecycleItem(price: 1.001m) }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-28 Line amount overflow",
    Transition(
        draft,
        sent,
        items: new[]
        {
            LifecycleItem(quantity: 2m, price: 999999999.99m)
        }
    ) == QuotationTransitionError.InvalidAmount);

Check("QL-29 Aggregate overflow",
    Transition(
        draft,
        sent,
        items: new[]
        {
            LifecycleItem(price: 600000000m),
            LifecycleItem(price: 600000000m)
        }
    ) == QuotationTransitionError.InvalidAmount);

Check("QL-30 Invalid second item",
    Transition(
        draft,
        sent,
        items: new[]
        {
            LifecycleItem(),
            LifecycleItem(quantity: -1m)
        }
    ) == QuotationTransitionError.InvalidItem);

Check("QL-31 Unknown current status",
    Transition((QuotationStatus)999, sent)
        == invalid);

Check("QL-32 Unknown target status",
    Transition(draft, (QuotationStatus)999)
        == invalid);

Check("QL-33 Null item",
    Transition(draft, sent, items: new QuotationItem[] { null! })
        == QuotationTransitionError.InvalidItem);

Check("QL-34 Description exceeds 500 characters",
    Transition(draft, sent, items: new[] { LifecycleItem(new string('x', 501)) })
        == QuotationTransitionError.InvalidItem);

Check("QL-35 Embedded null character",
    Transition(draft, sent, items: new[] { LifecycleItem("A\0B") })
        == QuotationTransitionError.InvalidItem);

Console.WriteLine();
Console.WriteLine($"Passed: {passed}");
Console.WriteLine($"Failed: {failed}");

return failed == 0 ? 0 : 1;
'@

$projectPath = Join-Path $temp "ValidationTests.csproj"
$sourcePath = Join-Path $temp "Program.cs"

[System.IO.File]::WriteAllText(
    $projectPath, $project, $utf8
)

[System.IO.File]::WriteAllText(
    $sourcePath, $source, $utf8
)

& dotnet run --project $projectPath --configuration Release

$result = $LASTEXITCODE

Write-Host "`nTemporary test directory: $temp"

if ($result -ne 0) {
    throw "Quotation validation tests failed."
}

Write-Host "All validation tests passed." -ForegroundColor Green
