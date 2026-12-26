using Microsoft.EntityFrameworkCore;
using MiniCrm.Application.Quotations;
using MiniCrm.Domain.Entities;
using MiniCrm.Domain.Enums;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Infrastructure.Quotations;

public enum QuotationWriteError
{
    None,
    NotFound,
    ArchivedCustomer,
    NotDraft,
    InvalidAmount,
    VersionConflict,
    ReferenceConflict,
    InvalidTransition,
}

public sealed record QuotationWriteResult(
    QuotationWriteError Error,
    QuotationResponse? Data = null,
    Guid? Version = null
);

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
            QuotationMoney.CalculateLineAmount(item.Quantity, item.UnitPrice)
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

    private static List<QuotationItem>? BuildItems(QuotationWriteRequest request, Guid quotationId)
    {
        if (request.Items is null)
        {
            return null;
        }

        var items = new List<QuotationItem>(request.Items.Count);

        decimal total = 0m;

        for (var index = 0; index < request.Items.Count; index++)
        {
            var input = request.Items[index];

            if (input is null || input.UnitPrice is not decimal price)
            {
                return null;
            }

            if (
                !QuotationMoney.IsValidQuantity(input.Quantity)
                || !QuotationMoney.IsValidUnitPrice(price)
            )
            {
                return null;
            }

            var amount = QuotationMoney.CalculateLineAmount(input.Quantity, price);

            if (!QuotationMoney.IsValidAmount(amount))
            {
                return null;
            }

            total += amount;

            if (!QuotationMoney.IsValidAmount(total))
            {
                return null;
            }

            items.Add(
                new QuotationItem
                {
                    QuotationId = quotationId,
                    Description = input.Description,
                    Quantity = input.Quantity,
                    UnitPrice = price,
                    Position = index,
                }
            );
        }

        return items;
    }

    private async Task<QuotationWriteError> CheckCustomerAsync(
        Guid customerId,
        CancellationToken ct
    )
    {
        var customers = await db
            .Customers.FromSqlInterpolated(
                $"""
                SELECT *
                FROM "Customers"
                WHERE "Id" = {customerId}
                FOR SHARE
                """
            )
            .AsNoTracking()
            .ToListAsync(ct);

        var customer = customers.SingleOrDefault();

        if (customer is null)
        {
            return QuotationWriteError.NotFound;
        }

        return customer.IsArchived
            ? QuotationWriteError.ArchivedCustomer
            : QuotationWriteError.None;
    }

    private async Task<string> NextReferenceAsync(int year, CancellationToken ct)
    {
        const int quotationLockKey = 51003;

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock({quotationLockKey}, {year})",
            ct
        );

        var prefix = FormattableString.Invariant($"QUO-{year:D4}-");

        var pattern = $"^{prefix}[0-9]{{1,18}}$";

        var maximum = await db
            .Database.SqlQuery<long>(
                $"""
                SELECT COALESCE(
                    MAX(
                        CASE
                            WHEN "Reference" ~ {pattern}
                            THEN split_part("Reference", '-', 3)::bigint
                        END
                    ),
                    0
                )::bigint AS "Value"
                FROM "Quotations"
                WHERE "Reference" LIKE {prefix + "%"}
                """
            )
            .SingleAsync(ct);

        if (maximum >= 999999999999999999L)
        {
            throw new InvalidOperationException("The quotation reference sequence is exhausted.");
        }

        return FormattableString.Invariant($"{prefix}{maximum + 1:D4}");
    }

    public async Task<QuotationWriteResult> CreateAsync(
        QuotationWriteRequest request,
        CancellationToken ct
    )
    {
        var quotation = new Quotation
        {
            CustomerId = request.CustomerId,
            Status = QuotationStatus.Draft,
            CreatedAt = DateTime.UtcNow,
            Version = Guid.NewGuid(),
        };

        var items = BuildItems(request, quotation.Id);

        if (items is null)
        {
            return new(QuotationWriteError.InvalidAmount);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var customerError = await CheckCustomerAsync(request.CustomerId, ct);

        if (customerError != QuotationWriteError.None)
        {
            return new(customerError);
        }

        quotation.Reference = await NextReferenceAsync(quotation.CreatedAt.Year, ct);

        quotation.Items = items;

        db.Quotations.Add(quotation);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception)
            when (exception.InnerException
                    is Npgsql.PostgresException
                    {
                        SqlState: Npgsql.PostgresErrorCodes.UniqueViolation,
                        ConstraintName: "IX_Quotations_Reference"
                    }
            )
        {
            return new(QuotationWriteError.ReferenceConflict);
        }

        var result = await GetAsync(quotation.Id, ct)
            ?? throw new InvalidOperationException("The saved quotation could not be loaded.");

        await transaction.CommitAsync(ct);

        return new(QuotationWriteError.None, result.Data, result.Version);
    }

    public async Task<QuotationWriteResult> ChangeStatusAsync(
        Guid id,
        QuotationStatus target,
        Guid expectedVersion,
        CancellationToken ct
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var quotation = await db.Quotations
            .AsTracking()
            .Include(q => q.Items)
            .AsSingleQuery()
            .SingleOrDefaultAsync(q => q.Id == id, ct);

        if (quotation is null)
        {
            return new(QuotationWriteError.NotFound);
        }

        if (quotation.Version != expectedVersion)
        {
            return new(QuotationWriteError.VersionConflict);
        }

        var customer = target == QuotationStatus.Sent && quotation.Status == QuotationStatus.Draft
            ? await CheckCustomerAsync(quotation.CustomerId, ct)
            : QuotationWriteError.None;

        if (customer == QuotationWriteError.NotFound)
        {
            return new(customer);
        }

        var transition = QuotationLifecycle.ValidateTransition(
            quotation.Status,
            target,
            customer == QuotationWriteError.ArchivedCustomer,
            quotation.Items.ToList()
        );

        if (transition == QuotationTransitionError.ArchivedCustomer)
        {
            return new(QuotationWriteError.ArchivedCustomer);
        }

        if (transition != QuotationTransitionError.None)
        {
            return new(QuotationWriteError.InvalidTransition);
        }

        quotation.Status = target;
        quotation.Version = Guid.NewGuid();

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return new(QuotationWriteError.VersionConflict);
        }

        var data = Map(quotation);
        await transaction.CommitAsync(ct);
        return new(QuotationWriteError.None, data, quotation.Version);
    }

    public async Task<QuotationWriteResult> UpdateAsync(
        Guid id,
        QuotationWriteRequest request,
        Guid expectedVersion,
        CancellationToken ct
    )
    {
        var items = BuildItems(request, id);

        if (items is null)
        {
            return new(QuotationWriteError.InvalidAmount);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var quotation = await db.Quotations.SingleOrDefaultAsync(q => q.Id == id, ct);

        if (quotation is null)
        {
            return new(QuotationWriteError.NotFound);
        }

        if (quotation.Version != expectedVersion)
        {
            return new(QuotationWriteError.VersionConflict);
        }

        if (quotation.Status != QuotationStatus.Draft)
        {
            return new(QuotationWriteError.NotDraft);
        }

        var customerError = await CheckCustomerAsync(request.CustomerId, ct);

        if (customerError != QuotationWriteError.None)
        {
            return new(customerError);
        }

        quotation.CustomerId = request.CustomerId;
        quotation.Version = Guid.NewGuid();

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return new(QuotationWriteError.VersionConflict);
        }

        await db.QuotationItems.Where(item => item.QuotationId == id).ExecuteDeleteAsync(ct);

        if (items.Count > 0)
        {
            db.QuotationItems.AddRange(items);

            await db.SaveChangesAsync(ct);
        }

        var result = await GetAsync(id, ct)
            ?? throw new InvalidOperationException("The updated quotation could not be loaded.");

        await transaction.CommitAsync(ct);

        return new(QuotationWriteError.None, result.Data, result.Version);
    }
}
