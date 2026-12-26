using System.ComponentModel.DataAnnotations;

namespace MiniCrm.Application.Quotations;

public sealed class QuotationItemRequest : IValidatableObject
{
    [Required]
    public string Description { get; init; } = string.Empty;

    public decimal Quantity { get; init; }

    public decimal? UnitPrice { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Description is not null && Description.Trim().Length > 500)
        {
            yield return new ValidationResult(
                "Description cannot exceed 500 characters.",
                new[] { nameof(Description) }
            );
        }

        if (Quantity < 0.001m || Quantity > 999999.999m || decimal.Round(Quantity, 3) != Quantity)
        {
            yield return new ValidationResult(
                "Quantity must be between 0.001 and "
                    + "999999.999 with at most three decimal places.",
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
                "Unit price is required and must be between "
                    + "0 and 999999999.99 with at most two decimal places.",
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
