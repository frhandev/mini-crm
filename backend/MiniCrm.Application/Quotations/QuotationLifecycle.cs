using MiniCrm.Domain.Entities;
using MiniCrm.Domain.Enums;

namespace MiniCrm.Application.Quotations;

public enum QuotationTransitionError
{
    None,
    InvalidTransition,
    ArchivedCustomer,
    EmptyQuotation,
    InvalidItem,
    InvalidAmount,
}

public static class QuotationLifecycle
{
    public static bool IsAllowed(QuotationStatus current, QuotationStatus target)
    {
        return (current, target) switch
        {
            (QuotationStatus.Draft, QuotationStatus.Sent) => true,

            (QuotationStatus.Sent, QuotationStatus.Accepted) => true,

            (QuotationStatus.Sent, QuotationStatus.Rejected) => true,

            _ => false,
        };
    }

    public static QuotationTransitionError ValidateTransition(
        QuotationStatus current,
        QuotationStatus target,
        bool isCustomerArchived,
        IReadOnlyCollection<QuotationItem> items
    )
    {
        if (!IsAllowed(current, target))
        {
            return QuotationTransitionError.InvalidTransition;
        }

        if (target != QuotationStatus.Sent)
        {
            return QuotationTransitionError.None;
        }

        if (isCustomerArchived)
        {
            return QuotationTransitionError.ArchivedCustomer;
        }

        if (items.Count == 0)
        {
            return QuotationTransitionError.EmptyQuotation;
        }

        decimal total = 0m;

        foreach (var item in items)
        {
            if (
                item is null
                || string.IsNullOrWhiteSpace(item.Description)
                || item.Description.Length > 500
                || item.Description.Contains('\0')
                || !QuotationMoney.IsValidQuantity(item.Quantity)
                || !QuotationMoney.IsValidUnitPrice(item.UnitPrice)
            )
            {
                return QuotationTransitionError.InvalidItem;
            }

            var amount = QuotationMoney.CalculateLineAmount(item.Quantity, item.UnitPrice);

            if (!QuotationMoney.IsValidAmount(amount))
            {
                return QuotationTransitionError.InvalidAmount;
            }

            total += amount;

            if (!QuotationMoney.IsValidAmount(total))
            {
                return QuotationTransitionError.InvalidAmount;
            }
        }

        return QuotationTransitionError.None;
    }
}
