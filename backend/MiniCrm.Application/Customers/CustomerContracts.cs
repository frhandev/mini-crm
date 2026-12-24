namespace MiniCrm.Application.Customers;

public sealed record CustomerResponse(
    Guid Id,
    string Name,
    string CompanyName,
    string Email,
    string Phone,
    DateTime CreatedAt,
    bool IsArchived
);

public sealed record CustomerListResponse(
    IReadOnlyList<CustomerResponse> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages
);
