using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace FishingApp.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<AppUser>(options)
{
    public DbSet<Spot> Spots => Set<Spot>();
    public DbSet<ForecastCell> ForecastCells => Set<ForecastCell>();
    public DbSet<Species> Species => Set<Species>();
    public DbSet<Catch> Catches => Set<Catch>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.HasPostgresExtension("postgis");

        b.Entity<AppUser>(e =>
        {
            e.Property(u => u.DisplayName).HasMaxLength(80);
            e.Property(u => u.Language).HasMaxLength(2);
            e.Property(u => u.Units).HasMaxLength(5);
        });

        b.Entity<Spot>(e =>
        {
            e.Property(s => s.Name).HasMaxLength(100).IsRequired();
            e.Property(s => s.Location).HasColumnType("geography (point, 4326)");
            e.Property(s => s.Type).HasConversion<string>().HasMaxLength(10);
            e.Property(s => s.Notes).HasMaxLength(2000);
            e.HasIndex(s => s.Location).HasMethod("gist");
            e.HasIndex(s => s.UserId);
            e.HasOne(s => s.User).WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<ForecastCell>(e =>
        {
            e.Property(c => c.Id).HasMaxLength(32);
            e.Property(c => c.Provider).HasMaxLength(32);
            e.Property(c => c.DataJson).HasColumnType("jsonb");
        });

        b.Entity<Species>(e =>
        {
            e.Property(s => s.NameEn).HasMaxLength(100);
            e.Property(s => s.NameAr).HasMaxLength(100);
            e.Property(s => s.ScientificName).HasMaxLength(100);
            e.HasData(SpeciesSeed.All);
        });

        b.Entity<Catch>(e =>
        {
            e.Property(c => c.Location).HasColumnType("geography (point, 4326)");
            e.Property(c => c.BaitOrMethod).HasMaxLength(200);
            e.Property(c => c.Notes).HasMaxLength(2000);
            e.Property(c => c.PhotoFile).HasMaxLength(100);
            e.Property(c => c.ConditionsJson).HasColumnType("jsonb");
            e.HasIndex(c => new { c.UserId, c.CaughtAt });
            e.HasOne(c => c.User).WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(c => c.Spot).WithMany().HasForeignKey(c => c.SpotId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(c => c.Species).WithMany().HasForeignKey(c => c.SpeciesId).OnDelete(DeleteBehavior.SetNull);
        });
    }
}
