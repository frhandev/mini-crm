using System.ComponentModel.DataAnnotations;

namespace MiniCrm.Application.Customers;

public sealed record SaveCustomerRequest
{
    [Required, StringLength(100), RegularExpression(@"[^\x00]+")]
    public string Name
    {
        get;
        init => field = value?.Trim() ?? "";
    } = "";

    [Required, StringLength(150), RegularExpression(@"[^\x00]+")]
    public string CompanyName
    {
        get;
        init => field = value?.Trim() ?? "";
    } = "";

    [Required, StringLength(254), EmailAddress]
    [RegularExpression(@"[^\s@\x00]+@[^\s@\x00]+\.[^\s@\x00]+")]
    public string Email
    {
        get;
        init => field = value?.Trim() ?? "";
    } = "";

    [Required, StringLength(30), RegularExpression(@"[^\x00]+")]
    public string Phone
    {
        get;
        init => field = value?.Trim() ?? "";
    } = "";
}

public sealed class CustomerListQuery
{
    [StringLength(254), RegularExpression(@"[^\x00]*")]
    public string? Search { get; set; }

    public bool? IsArchived { get; set; }

    [Range(1, int.MaxValue)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 20;

    [Required, RegularExpression("newest|oldest")]
    public string SortOrder { get; set; } = "newest";
}
