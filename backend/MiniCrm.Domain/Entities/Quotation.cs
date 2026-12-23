using MiniCrm.Domain.Enums;

namespace MiniCrm.Domain.Entities;

public sealed class Quotation
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid CustomerId { get; set; }

    public Customer Customer { get; set; } = null!;

    public string Reference { get; set; } = string.Empty;

    public QuotationStatus Status { get; set; } = QuotationStatus.Draft;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Guid Version { get; set; } = Guid.NewGuid();

    public ICollection<QuotationItem> Items { get; set; } = new List<QuotationItem>();
}
