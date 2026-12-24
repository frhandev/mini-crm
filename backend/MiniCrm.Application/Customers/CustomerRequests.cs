using System.ComponentModel.DataAnnotations;

namespace MiniCrm.Application.Customers;

public sealed record SaveCustomerRequest
{
    [Required]
    [StringLength(100, MinimumLength = 1)]
    public string Name { get; init; } = string.Empty;

    [Required]
    [StringLength(150, MinimumLength = 1)]
    public string CompanyName { get; init; } = string.Empty;

    [Required]
    [StringLength(254, MinimumLength = 1)]
    [EmailAddress]
    public string Email { get; init; } = string.Empty;

    [Required]
    [StringLength(30, MinimumLength = 1)]
    public string Phone { get; init; } = string.Empty;
}
