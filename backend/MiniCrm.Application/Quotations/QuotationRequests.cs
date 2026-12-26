using System.ComponentModel.DataAnnotations;
using MiniCrm.Domain.Enums;

namespace MiniCrm.Application.Quotations;

public sealed class QuotationItemRequest : IValidatableObject
{
    [Required, StringLength(500)]
    [RegularExpression(@"[^\x00]+")]
    public string Description
    {
        get;
        init => field = value?.Trim() ?? "";
    } = "";

    public decimal Quantity { get; init; }

    public decimal? UnitPrice { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Quantity < 0.001m || Quantity > 999999.999m || decimal.Round(Quantity, 3) != Quantity)
        {
            yield return new ValidationResult(
                "Invalid quantity or decimal precision.",
                new[] { nameof(Quantity) }
            );
        }

        if (
            UnitPrice is not decimal price
            || price < 0m
            || price > 999999999.99m
            || decimal.Round(price, 2) != price
        )
        {
            yield return new ValidationResult(
                "Invalid unit price or decimal precision.",
                new[] { nameof(UnitPrice) }
            );
        }
    }
}

public sealed class QuotationWriteRequest : IValidatableObject
{
    public Guid CustomerId { get; init; }

    [Required]
    public List<QuotationItemRequest?>? Items { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (CustomerId == Guid.Empty)
        {
            yield return new ValidationResult(
                "A valid customer ID is required.",
                new[] { nameof(CustomerId) }
            );
        }

        if (Items is null)
        {
            yield break;
        }

        for (var index = 0; index < Items.Count; index++)
        {
            if (Items[index] is null)
            {
                yield return new ValidationResult(
                    "Quotation items cannot be null.",
                    new[] { $"Items[{index}]" }
                );
            }
        }
    }
}

public sealed class QuotationListQuery : IValidatableObject
{
    [StringLength(50)]
    [RegularExpression(@"[^\x00]*")]
    public string? Search { get; set; }

    public string? Status { get; set; }

    public Guid? CustomerId { get; set; }

    [Range(1, int.MaxValue)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 20;

    [Required, RegularExpression("newest|oldest")]
    public string SortOrder { get; set; } = "newest";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (
            Status is not null
            && !Enum.GetNames<QuotationStatus>().Contains(Status, StringComparer.Ordinal)
        )
        {
            yield return new ValidationResult(
                "Invalid quotation status.",
                new[] { nameof(Status) }
            );
        }

        if (CustomerId == Guid.Empty)
        {
            yield return new ValidationResult("Invalid customer ID.", new[] { nameof(CustomerId) });
        }
    }
}
