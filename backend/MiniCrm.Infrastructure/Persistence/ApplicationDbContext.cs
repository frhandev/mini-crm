using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using MiniCrm.Domain.Entities;
using MiniCrm.Domain.Enums;
using MiniCrm.Infrastructure.Identity;

namespace MiniCrm.Infrastructure.Persistence;

public sealed class ApplicationDbContext
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options) { }

    public DbSet<Customer> Customers => Set<Customer>();

    public DbSet<Quotation> Quotations => Set<Quotation>();

    public DbSet<QuotationItem> QuotationItems => Set<QuotationItem>();

    public DbSet<CompanySettings> CompanySettings => Set<CompanySettings>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        ConfigureCustomers(modelBuilder);
        ConfigureQuotations(modelBuilder);
        ConfigureQuotationItems(modelBuilder);
        ConfigureCompanySettings(modelBuilder);
        ConfigureIdentity(modelBuilder);
    }

    private static void ConfigureCustomers(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Customer>(entity =>
        {
            entity.ToTable("Customers");

            entity.HasKey(x => x.Id);

            entity.Property(x => x.Name).HasMaxLength(100).IsRequired();

            entity.Property(x => x.CompanyName).HasMaxLength(150).IsRequired();

            entity.Property(x => x.Email).HasMaxLength(254).IsRequired();

            entity.Property(x => x.Phone).HasMaxLength(30).IsRequired();

            entity
                .Property(x => x.CreatedAt)
                .HasColumnType("timestamp with time zone")
                .IsRequired();

            entity.Property(x => x.IsArchived).HasDefaultValue(false);

            entity.HasIndex(x => new { x.CreatedAt, x.Id }).IsDescending(true, false);

            entity
                .HasIndex(x => new
                {
                    x.IsArchived,
                    x.CreatedAt,
                    x.Id,
                })
                .IsDescending(false, true, false);
        });
    }

    private static void ConfigureQuotations(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Quotation>(entity =>
        {
            entity.ToTable("Quotations", table =>
            {
                table.HasCheckConstraint(
                    "CK_Quotations_Status",
                    "\"Status\" IN ('Draft', 'Sent', 'Accepted', 'Rejected')"
                );
            });

            entity.HasKey(x => x.Id);

            entity.Property(x => x.Reference).HasMaxLength(50).IsRequired();

            entity.HasIndex(x => x.Reference).IsUnique();

            entity
                .Property(x => x.Status)
                .HasConversion<string>()
                .HasMaxLength(20)
                .HasDefaultValue(QuotationStatus.Draft)
                .IsRequired();

            entity
                .Property(x => x.CreatedAt)
                .HasColumnType("timestamp with time zone")
                .IsRequired();

            entity.Property(x => x.Version).IsRequired().IsConcurrencyToken();

            entity
                .HasOne(x => x.Customer)
                .WithMany(x => x.Quotations)
                .HasForeignKey(x => x.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity
                .HasIndex(x => new
                {
                    x.CustomerId,
                    x.CreatedAt,
                    x.Id,
                })
                .IsDescending(false, true, false);

            entity
                .HasIndex(x => new
                {
                    x.Status,
                    x.CreatedAt,
                    x.Id,
                })
                .IsDescending(false, true, false);

            entity.HasIndex(x => new { x.CreatedAt, x.Id }).IsDescending(true, false);
        });
    }

    private static void ConfigureQuotationItems(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<QuotationItem>(entity =>
        {
            entity.ToTable("QuotationItems", table =>
            {
                table.HasCheckConstraint(
                    "CK_QuotationItems_Quantity",
                    "\"Quantity\" >= 0.001 AND \"Quantity\" <= 999999.999"
                );

                table.HasCheckConstraint(
                    "CK_QuotationItems_UnitPrice",
                    "\"UnitPrice\" >= 0 AND \"UnitPrice\" <= 999999999.99"
                );

                table.HasCheckConstraint("CK_QuotationItems_Position", "\"Position\" >= 0");
            });

            entity.HasKey(x => x.Id);

            entity.Property(x => x.Description).HasMaxLength(500).IsRequired();

            entity.Property(x => x.Quantity).HasPrecision(9, 3).IsRequired();

            entity.Property(x => x.UnitPrice).HasPrecision(11, 2).IsRequired();

            entity.Property(x => x.Position).IsRequired();

            entity
                .HasOne(x => x.Quotation)
                .WithMany(x => x.Items)
                .HasForeignKey(x => x.QuotationId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => new { x.QuotationId, x.Position }).IsUnique();
        });
    }

    private static void ConfigureCompanySettings(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CompanySettings>(entity =>
        {
            entity.ToTable("CompanySettings", table =>
            {
                table.HasCheckConstraint("CK_CompanySettings_Singleton", "\"Id\" = 1");
            });

            entity.HasKey(x => x.Id);

            entity.Property(x => x.Id).ValueGeneratedNever();

            entity.Property(x => x.CompanyName).HasMaxLength(150).IsRequired();

            entity.Property(x => x.ContactEmail).HasMaxLength(254).IsRequired();
        });
    }

    private static void ConfigureIdentity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(x => x.Name).HasMaxLength(100).IsRequired();

            entity.Property(x => x.IsActive).HasDefaultValue(true);

            entity.HasIndex(x => x.NormalizedEmail).IsUnique().HasDatabaseName("EmailIndex");
        });
    }
}
