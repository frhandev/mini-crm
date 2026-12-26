namespace MiniCrm.Application.Quotations;

public sealed record QuotationItemResponse(string Description, decimal Quantity, decimal UnitPrice);

public sealed record QuotationResponse(
    Guid Id,
    string Reference,
    Guid CustomerId,
    DateTime CreatedAt,
    string Status,
    IReadOnlyList<QuotationItemResponse> Items,
    decimal TotalAmount
);

public sealed record QuotationListResponse(
    IReadOnlyList<QuotationResponse> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages
);
