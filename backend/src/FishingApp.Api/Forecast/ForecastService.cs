using System.Text.Json;
using FishingApp.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FishingApp.Api.Forecast;

public record CellResult(string CellId, DateTimeOffset FetchedAt, bool Stale, CellForecast Forecast);

/// <summary>
/// Reads forecasts from the per-cell cache and refreshes a cell when it is older than the max age.
/// This is the only place that calls the weather provider, so calls grow with spots, not users.
/// </summary>
public class ForecastService(AppDbContext db, IForecastProvider provider, IConfiguration config, ILogger<ForecastService> log)
{
    static readonly SemaphoreSlim FetchLock = new(1, 1);
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    TimeSpan MaxAge => TimeSpan.FromMinutes(config.GetValue("Forecast:MaxAgeMinutes", 150));

    public async Task<CellResult?> GetAsync(double lat, double lon, CancellationToken ct, bool forceRefresh = false)
    {
        var (id, clat, clon) = Cells.For(lat, lon);
        var cell = await db.ForecastCells.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cell is not null && !forceRefresh && DateTimeOffset.UtcNow - cell.FetchedAt < MaxAge)
            return ToResult(cell, stale: false);

        await FetchLock.WaitAsync(ct);
        try
        {
            // Another request may have refreshed it while we waited.
            var tracked = await db.ForecastCells.FirstOrDefaultAsync(c => c.Id == id, ct);
            if (tracked is not null && !forceRefresh && DateTimeOffset.UtcNow - tracked.FetchedAt < MaxAge)
                return ToResult(tracked, stale: false);

            CellForecast fresh;
            try
            {
                fresh = await provider.FetchAsync(clat, clon, ct);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
            {
                log.LogWarning(ex, "Forecast fetch failed for cell {Cell}", id);
                return tracked is null ? null : ToResult(tracked, stale: true);
            }

            tracked ??= db.ForecastCells.Add(new ForecastCell { Id = id }).Entity;
            tracked.FetchedAt = DateTimeOffset.UtcNow;
            tracked.Provider = "open-meteo";
            tracked.DataJson = JsonSerializer.Serialize(fresh, Json);
            await db.SaveChangesAsync(ct);
            return new CellResult(id, tracked.FetchedAt, false, fresh);
        }
        finally
        {
            FetchLock.Release();
        }
    }

    static CellResult ToResult(ForecastCell c, bool stale) =>
        new(c.Id, c.FetchedAt, stale, JsonSerializer.Deserialize<CellForecast>(c.DataJson, Json)!);
}

/// <summary>Refreshes every cell that has a spot in it, every couple of hours.</summary>
public class ForecastRefreshService(IServiceScopeFactory scopes, IConfiguration config, ILogger<ForecastRefreshService> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!config.GetValue("Forecast:BackgroundRefresh", true)) return;
        var every = TimeSpan.FromMinutes(config.GetValue("Forecast:RefreshEveryMinutes", 120));
        using var timer = new PeriodicTimer(every);
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                var count = await RefreshAllAsync(
                    scope.ServiceProvider.GetRequiredService<AppDbContext>(),
                    scope.ServiceProvider.GetRequiredService<ForecastService>(),
                    TimeSpan.FromSeconds(1), // be gentle with the free API
                    stoppingToken);
                log.LogInformation("Forecast refresh checked {Count} cells", count);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Forecast refresh failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    /// <summary>Makes sure every cell that holds a spot is fresh. Returns the number of cells checked.</summary>
    public static async Task<int> RefreshAllAsync(AppDbContext db, ForecastService forecasts, TimeSpan pause, CancellationToken ct)
    {
        // Load the points themselves: ST_X/ST_Y do not exist for geography columns.
        var points = await db.Spots.AsNoTracking().Select(s => s.Location).ToListAsync(ct);
        var cells = points.Select(p => Cells.For(p.Y, p.X)).DistinctBy(c => c.Id).ToList();
        foreach (var c in cells)
        {
            await forecasts.GetAsync(c.Lat, c.Lon, ct);
            if (pause > TimeSpan.Zero) await Task.Delay(pause, ct);
        }
        return cells.Count;
    }
}
