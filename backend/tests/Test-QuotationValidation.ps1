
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
