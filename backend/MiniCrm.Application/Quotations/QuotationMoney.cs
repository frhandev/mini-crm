namespace MiniCrm.Application.Quotations;

public static class QuotationMoney
{
    public const decimal MinimumQuantity = 0.001m;
    public const decimal MaximumQuantity = 999999.999m;

    public const decimal MinimumUnitPrice = 0m;
    public const decimal MaximumUnitPrice = 999999999.99m;

    public const decimal MaximumAmount = 999999999.99m;

    public const int QuantityPrecision = 3;
    public const int MoneyPrecision = 2;

    public static bool IsValidQuantity(decimal quantity)
    {
        return quantity >= MinimumQuantity
            && quantity <= MaximumQuantity
            && decimal.Round(quantity, QuantityPrecision) == quantity;
    }

    public static bool IsValidUnitPrice(decimal price)
    {
        return price >= MinimumUnitPrice
            && price <= MaximumUnitPrice
            && decimal.Round(price, MoneyPrecision) == price;
    }

    public static decimal CalculateLineAmount(decimal quantity, decimal unitPrice)
    {
        return decimal.Round(quantity * unitPrice, MoneyPrecision, MidpointRounding.AwayFromZero);
    }

    public static bool IsValidAmount(decimal amount)
    {
        return amount >= 0m && amount <= MaximumAmount;
    }
}
