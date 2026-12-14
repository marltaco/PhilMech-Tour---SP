using Microsoft.EntityFrameworkCore;
using PhilMechTour.Models;

namespace PhilMechTour.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Building> Buildings => Set<Building>();
    public DbSet<Scene> Scenes => Set<Scene>();
    public DbSet<Destination> Destinations => Set<Destination>();
    public DbSet<RouteStep> RouteSteps => Set<RouteStep>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Building>()
            .HasIndex(b => b.Code)
            .IsUnique();

        modelBuilder.Entity<Scene>()
            .HasIndex(s => s.SceneKey)
            .IsUnique();
    }
}