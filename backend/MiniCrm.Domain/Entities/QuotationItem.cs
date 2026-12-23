namespace MiniCrm.Domain.Entities;

public sealed class QuotationItem
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid QuotationId { get; set; }

    public Quotation Quotation { get; set; } = null!;

    public string Description { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public int Position { get; set; }
}
