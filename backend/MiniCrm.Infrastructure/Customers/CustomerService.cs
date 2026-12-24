using System.Globalization;
using Microsoft.EntityFrameworkCore;
using MiniCrm.Application.Customers;
using MiniCrm.Domain.Entities;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Infrastructure.Customers;

public sealed class CustomerService(ApplicationDbContext db)
{
    private static CustomerResponse Map(Customer c) =>
        new(c.Id, c.Name, c.CompanyName, c.Email, c.Phone, c.CreatedAt, c.IsArchived);

    public async Task<CustomerListResponse> ListAsync(CustomerListQuery q, CancellationToken ct)
    {
        var rows = db.Customers.AsNoTracking();

        if (q.IsArchived is bool archived)
        {
            rows = rows.Where(c => c.IsArchived == archived);
        }

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var term = q.Search.Trim().ToLower(CultureInfo.GetCultureInfo("tr-TR"));

            rows = rows.Where(c =>
                EF.Functions.Collate(c.Name, "tr-x-icu").ToLower().Contains(term)
                || EF.Functions.Collate(c.CompanyName, "tr-x-icu").ToLower().Contains(term)
                || EF.Functions.Collate(c.Email, "tr-x-icu").ToLower().Contains(term)
            );
        }

        var count = await rows.CountAsync(ct);

        var pages = (int)Math.Ceiling((double)count / q.PageSize);

        var offset = (long)(q.Page - 1) * q.PageSize;

        if (offset >= count)
        {
            return new CustomerListResponse([], q.Page, q.PageSize, count, pages);
        }

        var sorted =
            q.SortOrder == "oldest"
                ? rows.OrderBy(c => c.CreatedAt)
                : rows.OrderByDescending(c => c.CreatedAt);

        var items = await sorted
            .ThenBy(c => c.Id)
            .Skip((int)offset)
            .Take(q.PageSize)
            .ToListAsync(ct);

        return new CustomerListResponse(
            items.Select(Map).ToList(),
            q.Page,
            q.PageSize,
            count,
            pages
        );
    }

    public async Task<CustomerResponse?> GetAsync(Guid id, CancellationToken ct)
    {
        var row = await db.Customers.AsNoTracking().SingleOrDefaultAsync(c => c.Id == id, ct);

        return row is null ? null : Map(row);
    }

    public async Task<CustomerResponse> CreateAsync(SaveCustomerRequest input, CancellationToken ct)
    {
        var row = new Customer
        {
            Name = input.Name,
            CompanyName = input.CompanyName,
            Email = input.Email,
            Phone = input.Phone,
        };

        // Match PostgreSQL timestamp precision.
        row.CreatedAt = row.CreatedAt.AddTicks(-(row.CreatedAt.Ticks % 10));

        db.Customers.Add(row);

        await db.SaveChangesAsync(ct);

        return Map(row);
    }

    public async Task<CustomerResponse?> UpdateAsync(
        CustomerResponse before,
        SaveCustomerRequest input,
        CancellationToken ct
    )
    {
        var changed = await db
            .Customers.Where(c =>
                c.Id == before.Id
                && c.IsArchived == before.IsArchived
                && c.Name == before.Name
                && c.CompanyName == before.CompanyName
                && c.Email == before.Email
                && c.Phone == before.Phone
            )
            .ExecuteUpdateAsync(
                s =>
                    s.SetProperty(c => c.Name, input.Name)
                        .SetProperty(c => c.CompanyName, input.CompanyName)
                        .SetProperty(c => c.Email, input.Email)
                        .SetProperty(c => c.Phone, input.Phone),
                ct
            );

        return changed == 0
            ? null
            : before with
            {
                Name = input.Name,
                CompanyName = input.CompanyName,
                Email = input.Email,
                Phone = input.Phone,
            };
    }

    public async Task<bool> ArchiveAsync(Guid id, CancellationToken ct)
    {
        var changed = await db
            .Customers.Where(c => c.Id == id && !c.IsArchived)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.IsArchived, true), ct);

        return changed > 0 || await db.Customers.AnyAsync(c => c.Id == id, ct);
    }
}
