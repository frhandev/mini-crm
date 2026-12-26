using Microsoft.EntityFrameworkCore;
using MiniCrm.Application.Quotations;
using MiniCrm.Domain.Entities;
using MiniCrm.Domain.Enums;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Infrastructure.Quotations;

public sealed class QuotationService(ApplicationDbContext db)
{
    private static QuotationResponse Map(Quotation quotation)
    {
        var items = quotation
            .Items.OrderBy(item => item.Position)
            .Select(item => new QuotationItemResponse(
                item.Description,
                item.Quantity,
                item.UnitPrice
            ))
            .ToList();

        var total = items.Sum(item =>
            decimal.Round(item.Quantity * item.UnitPrice, 2, MidpointRounding.AwayFromZero)
        );

        return new QuotationResponse(
            quotation.Id,
            quotation.Reference,
            quotation.CustomerId,
            quotation.CreatedAt,
            quotation.Status.ToString(),
            items,
            total
        );
    }

    public async Task<QuotationListResponse> ListAsync(
        QuotationListQuery query,
        CancellationToken ct
    )
    {
        var rows = db.Quotations.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToUpperInvariant();

            rows = rows.Where(q => EF.Functions.Collate(q.Reference, "C").ToUpper().Contains(term));
        }

        if (query.Status is not null)
        {
            var status = Enum.Parse<QuotationStatus>(query.Status);

            rows = rows.Where(q => q.Status == status);
        }

        if (query.CustomerId is Guid customerId)
        {
            rows = rows.Where(q => q.CustomerId == customerId);
        }

        var count = await rows.CountAsync(ct);

        var pages = (int)Math.Ceiling(count / (decimal)query.PageSize);

        var offset = ((long)query.Page - 1) * query.PageSize;

        if (offset >= count)
        {
            return new QuotationListResponse([], query.Page, query.PageSize, count, pages);
        }

        var ordered =
            query.SortOrder == "oldest"
                ? rows.OrderBy(q => q.CreatedAt)
                : rows.OrderByDescending(q => q.CreatedAt);

        var quotations = await ordered
            .ThenBy(q => q.Id)
            .Skip((int)offset)
            .Take(query.PageSize)
            .Include(q => q.Items)
            .ToListAsync(ct);

        return new QuotationListResponse(
            quotations.Select(Map).ToList(),
            query.Page,
            query.PageSize,
            count,
            pages
        );
    }

    public async Task<(QuotationResponse Data, Guid Version)?> GetAsync(
        Guid id,
        CancellationToken ct
    )
    {
        var quotation = await db
            .Quotations.AsNoTracking()
            .Include(q => q.Items)
            .SingleOrDefaultAsync(q => q.Id == id, ct);

        if (quotation is null)
        {
            return null;
        }

        return (Map(quotation), quotation.Version);
    }
}
